# Context Bridge - MCP server
#
# A stdio MCP server: it indexes a codebase into a local SQLite store so AI
# coding tools can query code, symbols, dependencies, and module summaries
# without re-reading files every session.
#
# The index path is NOT an environment variable - it comes from the
# `dbPath` key in .context-bridge.json, which is created by `init`.
FROM node:22-bookworm-slim

# better-sqlite3 ships prebuilt binaries for node 22 on linux-x64/arm64.
# python3/make/g++ are only a fallback if no prebuild matches.
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY server.json README.md LICENSE ./

# Run unprivileged. /data is the only writable path and holds the index.
RUN mkdir -p /data && chown -R node:node /data /app
USER node

VOLUME ["/data"]

# The MCP server speaks JSON-RPC over stdio. It reads ./.context-bridge.json
# from the working directory; mount that file and the project to index.
WORKDIR /workspace
ENTRYPOINT ["node", "/app/src/server.js"]
CMD ["serve"]
