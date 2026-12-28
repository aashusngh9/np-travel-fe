# Tests the website and builds its static files into /app/dist.
# The image that runs on the server is docker/Dockerfile; deploy/release.sh in the API repo
# builds both. They are separate so this one can use the build machine's own architecture.
ARG NODE=node:22-slim
FROM ${NODE}
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm test && npm run build
