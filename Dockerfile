FROM node:26-alpine AS buildimage

# --- BACKEND --- #
# Start with Backend
WORKDIR /tmp/build/backend
COPY /apps/backend ./
RUN npm ci

# Note: Before building Client, we will want to grab the current GIT
# commit hash. So we must copy the .git directory first.
WORKDIR /tmp/build
COPY /.git/ .

# --- BACKEND END --- #

# --- CLIENT --- #
# Next, Client UI
WORKDIR /tmp/build/client
COPY /apps/client .

# Install git, it's needed for the prebuild.js script
RUN apk update
RUN apk add git

# Install packages
RUN npm ci

# Use a special appConfig for Docker
RUN rm ./public/appConfig.json
RUN mv ./public/appConfig.docker.json ./public/appConfig.json

# Now let's build, including running the prebuild.js script. 
# This ensure that some <meta> tags are added to index.html
RUN npm run build
RUN apk del git
# --- CLIENT END --- #

# --- ADMIN --- #
# Next, go on with Admin UI
WORKDIR /tmp/build/admin
COPY /apps/admin .
RUN npm ci
RUN rm ./public/config.json
RUN mv ./public/config.docker.json ./public/config.json 
RUN npm run build
# --- ADMIN --- #

# --- FINAL ASSEMBLY --- #
# Finally, let's assembly it all into another image
FROM node:26-slim
WORKDIR /usr/app

# Copy NPM package files from Backend
COPY /apps/backend/package*.json ./
RUN npm ci --omit=dev --ignore-scripts

# Move the backend source and the already-generated Prisma client into app's root at /usr/app
COPY --from=buildimage /tmp/build/backend/server ./server
COPY --from=buildimage /tmp/build/backend/node_modules/.prisma ./node_modules/.prisma
COPY --from=buildimage /tmp/build/backend/node_modules/@prisma/client ./node_modules/@prisma/client

# Copy some more necessary files. There's a great chance that 
# they'll be mounted when running anyway, but if someone forgets
# that, it's good to have them around so we get running with the defaults. 
COPY /apps/backend/.env.example ./.env
# App_Data is where the Backend writes at runtime (maps, layers, documents,
# uploads, feedback), so it must be owned by the user that runs the app.
COPY --chown=node:node /apps/backend/App_Data ./App_Data
COPY /apps/backend/static ./static

# We have to clean up the layers.json file so that we don't try to access the backend on localhost.
# sed -i replaces the file, so give it back to node afterwards. Also create the
# log directory (the Backend writes to logs/ relative to /usr/app) owned by node.
RUN sed -i 's|http://localhost:3002||g' ./App_Data/layers.json \
  && chown node:node ./App_Data/layers.json \
  && mkdir ./logs \
  && chown node:node ./logs

# Move the built Client and Admin dirs into static
COPY --from=buildimage /tmp/build/client/build ./static/client
COPY --from=buildimage /tmp/build/admin/build ./static/admin
# --- FINAL ASSEMBLY END --- #

# Run as the unprivileged "node" user (uid 1000) that comes with the official
# Node.js image. Everything except App_Data and logs stays owned by root, so
# the app can't modify its own code. Port 3002 needs no extra privileges.
USER node
EXPOSE 3002

# Go!
CMD ["npm", "run", "start"]
