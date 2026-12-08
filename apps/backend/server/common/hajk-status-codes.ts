/**
 * Hajk status codes.
 * A list of common Hajk-specific error codes and their description.
 *
 * The convention for error codes is:
 *   - DBxxx: Database errors (i.e. requested entities do not exist in the database)
 *   - CFxxx: Configuration errors (i.e. the system is somehow misconfigured, in broad terms)
 *   - (feel free to extend this list and conventions)
 */
enum HajkStatusCodes {
  /**
   * The requested tool type does not exist in the database.
   */
  UNKNOWN_TOOL_TYPE = "DB001",

  /**
   * The requested layer ID does not exist in the database.
   */
  UNKNOWN_LAYER_ID = "DB002",

  /**
   * The requested map name does not exist in the database.
   */
  UNKNOWN_MAP_NAME = "DB003",

  /**
   * The requested service ID does not exist in the database.
   */
  UNKNOWN_SERVICE_ID = "DB004",

  /**
   * The requested group ID does not exist in the database.
   */
  UNKNOWN_GROUP_ID = "DB005",

  /**
   * A service with this URL and type already exists.
   */
  SERVICE_ALREADY_EXISTS = "DB006",

  /**
   * A map with this name already exists.
   */
  MAP_ALREADY_EXISTS = "DB013",
  /**
   * Service deletion is blocked because the service is still referenced.
   */
  SERVICE_DELETE_BLOCKED_BY_REFERENCES = "DB007",

  /**
   * Group deletion is blocked because the group is still used on one or more maps.
   */
  GROUP_DELETE_BLOCKED_BY_REFERENCES = "DB008",
  /**
   * The requested layer type is not one of the valid ones. Valid layer
   * types are defined by the enum LayerType.
   */
  UNKNOWN_LAYER_TYPE = "CF001",

  SEARCH_SERVICE_NOT_AVAILABLE = "CF002",

  /**
   * Selected layer names must exist on the remote service's GetCapabilities
   * response, and an editing layer takes one.
   */
  INVALID_SELECTED_LAYERS = "CF003",

  /**
   * Remote GetCapabilities request failed or returned unusable data.
   */
  UPSTREAM_CAPABILITIES_FAILED = "CF004",

  /**
   * A Hajk layer for the same service + selectedLayers + layerKind already
   * exists. The client can override by retrying with `force: true`.
   */
  LAYER_ALREADY_PUBLISHED = "CF005",

  /**
   * The editing layer's url is empty, not http(s), or on a host that WFS_ALLOWED_HOSTS leaves out.
   */
  LAYER_URL_NOT_ALLOWED = "CF006",

  /**
   * The map's documenthandler does not have consolidateDocumentLoading enabled,
   * so its documents can't be loaded in one request.
   */
  CONSOLIDATED_DOCUMENT_LOADING_DISABLED = "CF007",

  /**
   * The requested document name does not exist in the given map + folder.
   */
  UNKNOWN_DOCUMENT = "DB012",

  /**
   * A document with this name already exists in the given map + folder.
   */
  DOCUMENT_ALREADY_EXISTS = "DB009",

  /**
   * The requested folder name does not exist in the given map.
   */
  UNKNOWN_FOLDER = "DB010",

  /**
   * The requested theme does not exist in the given map.
   */
  UNKNOWN_THEME = "DB014",

  /**
   * The requested map has no active documenthandler tool, or it is hidden from the user.
   */
  UNKNOWN_DOCUMENT_HANDLER = "DB015",

  /**
   * The folder cannot be deleted because it still contains documents.
   */
  FOLDER_NOT_EMPTY = "DB011",

  /**
   * The requested projection does not exist.
   */
  UNKNOWN_PROJECTION = "DB016",

  /**
   * A projection with the given code already exists.
   */
  PROJECTION_ALREADY_EXISTS = "DB017",

  /**
   * The projection is locked, or still used by maps or services, and cannot
   * be changed or deleted.
   */
  PROJECTION_CHANGE_BLOCKED = "DB018",

  /**
   * The tool type has one instance, made by the seed, which can be neither
   * created again nor deleted.
   */
  SINGLE_INSTANCE_TOOL_TYPE = "DB019",

  /**
   * The map exists but is hidden from its users: its `visible` option is
   * "false", or the time is outside its `visibleFrom` to `visibleUntil` period,
   * or, while the backend looks users up in AD, the user is in none of its
   * `visibleForGroups`.
   */
  MAP_NOT_VISIBLE = "DB020",

  /**
   * The layer exists but is not available to the client's user now: its or its
   * service's `visible` option is "false", or the time is outside its or its
   * service's `visibleFrom` to `visibleUntil` period, or, while the backend
   * looks users up in AD, the user is in none of the layer's
   * `visibleForGroups`.
   */
  LAYER_NOT_AVAILABLE = "DB021",

  /**
   * The requested feedback ID does not exist in the database.
   */
  UNKNOWN_FEEDBACK_ID = "DB022",

  /**
   * The map has no active Feedback tool, or it is hidden from the user.
   */
  NO_FEEDBACK_TOOL = "DB023",

  /**
   * Feedback (and the captcha it needs) is switched off, see FEEDBACK_ACTIVE in .env.
   */
  FEEDBACK_NOT_ACTIVE = "CF008",

  /**
   * The captcha is missing, invalid, expired or has already been used.
   */
  INVALID_CAPTCHA = "RQ004",

  /**
   * The request body is invalid, e.g. lacks some required fields.
   */
  INVALID_REQUEST_BODY = "RQ001",

  /**
   * The user is not authenticated.
   */
  USER_NOT_AUTHENTICATED = "RQ002",

  /**
   * The user is not authorized for this resource.
   */
  USER_NOT_AUTHORIZED = "RQ003",
}

export default HajkStatusCodes;
