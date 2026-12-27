# Context Bridge

> **Bridge the context gap between your codebase and AI coding tools.**

Context Bridge is a lightweight MCP (Model Context Protocol) server that builds a persistent index of your codebase. It enables AI assistants to query complex codebases with sub-millisecond latency, eliminating the need to re-read files every session.

## Why?

AI coding tools are powerful but suffer from a **context gap**:
- They re-read the same files in every session
- They lack deep understanding of your architecture
- They can't learn from your coding conventions
- 23 minutes of developer focus are lost per context switch

Context Bridge solves this by indexing your codebase into a local store that persists across sessions.

## Features

- **Fast Code Search** — Full-text keyword search over every indexed file
- **Persistent Index** — SQLite-based, survives restarts
- **Sub-millisecond Queries** — SQLite FTS5
- **MCP Protocol** — Works with Claude Code, Cursor, and any MCP client
- **Auto-indexing** — Watches files and updates the index automatically
- **Zero Cloud** — Everything runs locally

## Quick Start

```bash
# Clone and install locally
git clone https://github.com/hussain-alsaibai/context-bridge.git
cd context-bridge && npm install

# Initialize in your project
cd your-project
node /path/to/context-bridge/src/server.js init

# Start the MCP server
node /path/to/context-bridge/src/server.js serve

# Or use with Claude Code
claude mcp add context-bridge -- node /path/to/context-bridge/src/server.js serve
```

> **Note:** the unscoped npm name `context-bridge` is owned by an unrelated
> third-party package, so `npm install -g context-bridge` installs that package
> instead of this one. The scoped name `@hussain-alsaibai/context-bridge` is
> reserved but **not yet published** — the npm registry returns 404 for it, so
> the `npm install -g` command below does not work today. Use the clone steps
> above, or the MCPB bundle, instead.

## Install from the MCPB bundle (recommended)

The published MCPB bundle contains the server and its production dependencies:

```bash
curl -LO https://github.com/hussain-alsaibai/context-bridge/releases/download/v0.2.3/context-bridge.mcpb
unzip context-bridge.mcpb -d context-bridge

# Initialize in your project
cd your-project
node /path/to/context-bridge/src/server.js init

# Start the MCP server
node /path/to/context-bridge/src/server.js serve

# Or use with Claude Code
claude mcp add context-bridge -- node /path/to/context-bridge/src/server.js serve
```

Verify the download before running it:

```bash
sha256sum context-bridge.mcpb
# 3a1f8d2dc1166b87fffb33db52943edb8b3de6382b63d6dd26ba7808d6a34deb
```

## Install from npm (not published yet)

```bash
npm install -g @hussain-alsaibai/context-bridge
```

> **Not published yet.** The scope is reserved and the package name is free,
> but no release has been pushed to npm, so this command currently fails with
> `404 Not Found`. It is kept here so the intended path is recorded; the
> clone steps and the MCPB bundle above are what work today.

## Run in Docker

```bash
docker build -t context-bridge .
docker run -i --rm \
  -v "$PWD:/workspace:ro" \
  -v context-bridge-data:/data \
  context-bridge
```

The server reads `.context-bridge.json` from the working directory and writes
its index to the `dbPath` configured there (point it at `/data` to persist the
index across container restarts). Run `context-bridge init` once in the
mounted project to create that config file.

## Configuration

Create `.context-bridge.json` in your project root:

```json
{
  "include": ["src/**/*.{js,ts,jsx,tsx}", "lib/**/*.py"],
  "exclude": ["node_modules/**", "dist/**", "*.test.js"],
  "dbPath": ".context-bridge/db.sqlite",
  "watch": true,
  "maxFileSizeKB": 500
}
```

## MCP Tools

| Tool | Description |
|------|-------------|
| `search_code` | Search code with an FTS5 keyword query |
| `get_symbol` | Get full context of a function/class/variable |
| `get_dependencies` | Show what a file depends on |
| `summarize_module` | Get a high-level summary of a module |

> **Search syntax:** `search_code` is a keyword engine, not a semantic one. It
> takes an FTS5 query string, so `slugify` or `index*` match, and a natural
> sentence like `how do we index files` does not. Combine terms with `OR`, or
> use a prefix `*`.

## Architecture

```
┌─────────────────┐     ┌──────────────┐     ┌────────────────┐
│  Claude Code    │────▶│ Context      │────▶│ SQLite + FTS5  │
│  Cursor         │     │ Bridge MCP   │     │ Knowledge Graph│
│  Other MCP      │◀────│ Server       │◀────│ (persistent)   │
│  Clients        │     │              │     │                │
└─────────────────┘     └──────────────┘     └────────────────┘
                               │
                               ▼
                        ┌──────────────┐
                        │ File Watcher │
                        │ (auto-index) │
                        └──────────────┘
```

## Status

**v0.2.3** — the README now matches the server, every tool it names is
reachable, and every install path it documents actually works.

- `v0.1.0` shipped on 2026-06-20 and was broken: it threw on startup, matched
  no files, and lost the index on every re-index. It was fixed on 2026-10-25 in
  commit `2cc4ee9`.
- The standalone indexer (`src/indexer.js`) never indexed anything — it
  started the MCP server instead. Fixed in v0.2.0.
- `v0.2.0` shipped a handler that read `{tool, params}`. No MCP client sends
  that shape — clients speak JSON-RPC `{jsonrpc, id, method, params}` — so
  every real request arrived with `tool === undefined` and fell through to
  "Unknown tool: undefined". The four existing tests stayed green because they
  asserted the same wrong shape. Fixed in v0.2.1 (commit `688f79c`), which
  adds a contract test that drives a real handshake over stdio.
- CI now runs on every push and pull request: install, test, lint.
- `v0.2.1` shipped a README that advertised five MCP tools. The server
  implemented four and advertised one, so `get_symbol`, `get_dependencies` and
  `summarize_module` were unreachable for any client that discovers tools by
  listing them. `get_callers` was advertised in the README but implemented
  nowhere, and the `relationships` table it would have queried was created and
  never populated -- the README described a graph feature that did not exist.
  The README also claimed "FTS5 + precomputed embeddings" and natural-language
  search; there are no embeddings, and `search_code` is a keyword engine.
  Fixed in v0.2.2, which advertises all four real tools and drops the claims.
- `get_dependencies` returned `imports: []` for ordinary ES modules. The
  pattern only matched a bare specifier directly after the keyword, so
  `import { a } from "./x"` -- the most common form -- was missed, as was
  `export { a } from "./x"`. Fixed in v0.2.2.
- `v0.2.2` shipped a README whose *Install from npm* section was fiction. The
  scope `@hussain-alsaibai` was reserved and the package name was free, but
  nothing was ever published: the npm registry returns 404 for
  `@hussain-alsaibai/context-bridge`, and `npm install -g` fails with
  `404 Not Found`. The README also documented no install path for the MCPB
  bundle that `v0.2.3` actually ships. Fixed in v0.2.3, which documents the
  bundle (with its sha256) as the working path and marks the npm path as
  not yet published.

Run the test suite with `npm test` (14 tests). Three of them read this README:
one fails if it documents a tool the server does not implement or advertise,
one fails if it advertises an install path that does not work, and one checks
that the test count quoted here is the real count. That drift cannot come
back.

## License

MIT
