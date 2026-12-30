/**
 * OpenClaw native plugin entry for Context Bridge.
 *
 * Context Bridge's capability is the MCP server it contributes through
 * `openclaw.plugin.json` -> `mcpServers`, plus the `skills/context-bridge`
 * skill. OpenClaw reads both from the manifest without executing plugin code,
 * so this entry exists to satisfy the plugin runtime contract: a loadable
 * module with a `register` hook.
 *
 * `register` intentionally does nothing. Registering a runtime tool here would
 * duplicate the MCP server's own tool surface (`search_code`, `find_symbol`,
 * `find_references`, `get_dependencies`, `get_file_symbols`, `index_project`)
 * and create two competing owners for the same capabilities.
 */

/**
 * @typedef {Object} ContextBridgePluginEntry
 * @property {string} id Must match `openclaw.plugin.json` -> `id`.
 * @property {string} name Human-readable plugin name.
 * @property {string} description Short summary shown in plugin surfaces.
 * @property {(api: unknown) => void} register Runtime registration hook.
 */

/** @type {ContextBridgePluginEntry} */
export default {
  id: "context-bridge",
  name: "Context Bridge",
  description:
    "Persistent local code index so AI coding tools query code, symbols, and dependency edges fast.",
  register() {
    // No runtime registrations. The MCP server in openclaw.plugin.json owns
    // the tool surface; see the comment above.
  },
};
