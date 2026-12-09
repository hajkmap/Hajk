import { type IncomingMessage, type Server, STATUS_CODES } from "http";
import crypto from "crypto";
import type { Request } from "express";
import { type WebSocket, WebSocketServer } from "ws";
import log4js from "../utils/hajk-logger.ts";
import WebSocketMessageHandler from "./web-socket-message-handler.ts";
import ad from "../../apis/v3/services/activedirectory.service.ts";
import { checkAdminAccess } from "../../apis/v3/middlewares/restrict.admin.ts";

const logger = log4js.getLogger("websockets");

/**
 * Runs the admin access check for a websocket upgrade request. The AD
 * service reads the user from an Express request, so we give it the little
 * of one that it uses: get() for headers and the connection.
 */
async function getAdminAccessStatus(request: IncomingMessage) {
  const expressLikeRequest = {
    connection: request.socket,
    get: (name: string) => {
      const value = request.headers[name.toLowerCase()];
      return Array.isArray(value) ? value.join(",") : value;
    },
  } as unknown as Request;

  try {
    const user = ad.getUserFromRequestHeader(expressLikeRequest);
    return await checkAdminAccess(user, request.url ?? "");
  } catch (error) {
    // E.g. the request comes from an IP that isn't in AD_TRUSTED_PROXY_IPS
    logger.warn(
      `Admin access check for websocket failed: ${(error as Error).message}`
    );
    return 403;
  }
}

export interface CustomWebSocket extends WebSocket {
  uuid: string;
}

export interface HajkSocketMessage {
  type: string;
}

// Just a small example of how we can handle sending synchronized
// messages to all connected clients.
function broadcastToClients(clients: Set<WebSocket>) {
  let broadcastId = 0;
  setInterval(() => {
    for (const c of clients.values()) {
      c.send(`Broadcast message number ${++broadcastId}`);
    }
  }, 3000);
}

export default async (expressServer: Server) => {
  logger.debug("Initiating WebSockets");

  const wss = new WebSocketServer({
    noServer: true, // we don't want the WebSocket constructor to create an additional HTTP - we're already in Express!
    path: "/api/v3/websockets", // Path that we'll listen on for upgrade requests
  });

  // Upgrade request event handler
  expressServer.on("upgrade", (request, socket, head) => {
    logger.trace(`Upgrade to WebSockets initiated by call to "${request.url}"`);

    // Only handle upgrade requests for the WebSocket path
    if (request.url === "/api/v3/websockets") {
      // Websockets are only used by Admin, so the same check as for the
      // admin-only API endpoints applies. Express middleware doesn't run for
      // upgrade requests, so we must do it here.
      void getAdminAccessStatus(request).then((status) => {
        if (status !== 200) {
          logger.warn(
            `Rejecting upgrade request for "${request.url}" with status ${status}`
          );
          socket.end(
            `HTTP/1.1 ${status} ${STATUS_CODES[status]}\r\nConnection: close\r\n\r\n`
          );
          return;
        }
        wss.handleUpgrade(request, socket, head, (websocket) => {
          wss.emit("connection", websocket, request);
        });
      });
    } else {
      logger.trace(
        `Rejecting upgrade request for path "${request.url}" - not a WebSocket endpoint`
      );
      socket.destroy();
    }
  });

  // Let's setup a broadcast channel, just for fun. Any and all
  // connected clients will get the same message at the same time.
  broadcastToClients(wss.clients);

  // Handler for established socket connection
  wss.on(
    "connection",
    function connection(
      websocketConnection: CustomWebSocket,
      connectionRequest
    ) {
      // When the connection is successfully upgraded we end up here.
      // This is our chance to setup listeners (e.g. "what should we do
      // when a message is received?") and optionally send messages back
      // to the client.

      // 'websocketConnection' is the active, opened connection.
      // 'connectionRequest' is the original HTTP request that was
      // used to upgrade the request to WebSocket.

      // First, let's set a unique ID on this specific connection:
      websocketConnection.uuid = crypto.randomUUID();

      // We can use 'connectionRequest' to read additional options, such
      // as query parameters and request path:
      const [path, params] = connectionRequest?.url?.split("?") || [];
      const connectionParams = Object.fromEntries(new URLSearchParams(params));

      logger.debug(
        `Upgrade successful. Opening connection ${
          websocketConnection.uuid
        }. Path: "${path}". Query params: "${JSON.stringify(
          connectionParams
        )}".`
      );

      // Let's be polite:
      websocketConnection.send(`Hello ${websocketConnection.uuid}!`);

      // We can also setup a health check:
      let healthCheckId = 0;
      setInterval(() => {
        websocketConnection.send(
          `Health check ${++healthCheckId} for connection ${
            websocketConnection.uuid
          }. ${new Date().toISOString()}`
        );
      }, 1000);

      // In addition to sending, we can also receive messages from the client.
      // To handle them, we need this listener:
      websocketConnection.on("message", (message) => {
        try {
          const parsedMessage: HajkSocketMessage = JSON.parse(
            message.toString()
          );
          logger.trace(`Incoming message from ${websocketConnection.uuid}. `);

          // First let's see if there's a 'type' property on the message…
          if (!parsedMessage.type) {
            // … and abort if there isn't.
            const msg = `Message lacks the "type" property. Will not process further. `;
            logger.trace(msg);
            websocketConnection.send(msg);
            return;
          }

          // If we got here, it looks like we have a "type" property.
          // Let's dispatch an event, providing our webSocketConnection, so
          // that the handler can send a response.
          // The WebSocketMessageHandler will take care of the details!
          WebSocketMessageHandler.handleMessage(
            websocketConnection,
            parsedMessage
          );
        } catch (error) {
          websocketConnection.send(
            `Couldn't parse message. Error: ${(error as Error).message}`
          );

          return;
        }
      });

      // This will be called when connection is closed. Can be used for
      // various cleanups.
      websocketConnection.on("close", () => {
        // Clean up presence tracking
        WebSocketMessageHandler.handleDisconnect(websocketConnection.uuid);
        // Can't send a message at this time, but we can at least log
        logger.debug(`Goodbye ${websocketConnection.uuid}!`);
      });
    }
  );

  return wss;
};
