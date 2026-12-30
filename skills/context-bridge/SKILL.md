---
name: context-bridge
description: Search code, symbols, and dependency edges across a repo. Index a codebase into a persistent local store and query it fast. Use when locating where a symbol is defined or referenced, mapping dependency direction between modules, or getting a structural overview of an unfamiliar codebase.
version: 0.2.3
author: hussain-alsaibai
license: MIT
tags: [code-search, symbols, dependencies, mcp, indexing]
triggers: ["search this repo", "where is this defined", "who calls this function", "show the dependency graph", "find all references", "overview of this codebase"]
---

# Context Bridge

Persistent local code index so AI coding tools can query code, symbols, and dependencies fast.
One index per project, stored on disk, reused across sessions.

## When to Use

- "Search this repo for X" / "where is X defined?"
- "Who calls this function?" / "find all references to X"
- "Show the dependency graph" / "what does this module import?"
- "Give me an overview of this codebase"
- Any repeated code-search across a large repository where grep is too slow

## Steps

1. **Index the project.** The first call on a project builds the index. Point it at the
   project root:

   ```json
   { "method": "tools/call", "params": {
       "name": "index_project",
       "arguments": { "path": "/abs/path/to/project" }
   } }
   ```

   Subsequent calls are incremental — only changed files are re-read.

2. **Query the index** with the tool that matches the question:

   | Tool | Use it for |
   |---|---|
   | `index_project` | Build or refresh the index for a project root |
   | `search_code` | Full-text or regex search across indexed source |
   | `find_symbol` | Locate a definition by name |
   | `find_references` | Every call site of a symbol |
   | `get_dependencies` | Inbound/outbound dependency edges of a file or module |
   | `get_file_symbols` | Functions, classes, and exports in one file |

3. **Verify the result** before trusting it. Check that the hit count is non-zero and
   that the returned path lies inside the project root. If a known symbol returns
   nothing, re-run `index_project` — an unindexed project returns empty results
   rather than an error.

4. **Read the hits.** Results come back as structured symbol records: `file`, `line`,
   `kind`, `name`, and a short excerpt. For `get_dependencies`, edges carry
   `from` / `to` / `type` (`import`, `require`, `dynamic`) so you can tell a hard edge
   from a soft one.

## Running the Server

The server speaks MCP over stdio. It indexes on demand and caches to disk.

```bash
npx @hussain-alsaibai/context-bridge
```

Or run it as an OpenClaw plugin — OpenClaw starts it for you from
`openclaw.plugin.json`.

## Notes

- The index is stored under `.context-bridge/` in the project root. It is disposable:
  delete the directory to force a clean rebuild.
- Indexing is local-only. No source leaves the machine.
- The MCP server requires Node 18+ and a native `better-sqlite3` build.

## Troubleshooting

- **Empty results on a known symbol** — the project was never indexed, or the file
  extension is not covered. Run `index_project` first and confirm the path.
- **`better-sqlite3` build error on install** — prebuilt binaries do not match this
  platform/Node ABI. Rebuild from source (`npm rebuild better-sqlite3 --build-from-source`).
- **Stale results** — the incremental watcher only sees files changed after the last
  index. Re-run `index_project` to force a full refresh.
