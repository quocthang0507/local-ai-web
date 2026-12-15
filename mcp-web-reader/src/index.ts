#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTools } from "./tools.js";
import { closeGlobalBrowser } from "./browser.js";
import { USING_DEFAULT_SEARXNG_ENGINES, SEARXNG_ENGINES } from "./config.js";
import { debugLog } from "./log.js";

// Initialize server
const server = new McpServer({
  name: "local-web-reader",
  version: "1.0.0"
});

// Graceful shutdown
let shuttingDown = false;
async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  await closeGlobalBrowser().catch(() => {});
  await server.close().catch(() => {});
  process.exit(exitCode);
}

process.on("SIGINT", () => {
  void shutdown(0);
});
process.on("SIGTERM", () => {
  void shutdown(0);
});
process.stdin.on("close", () => {
  void shutdown(0);
});

// Register all MCP tools
registerTools(server);

if (USING_DEFAULT_SEARXNG_ENGINES) {
  debugLog(
    `SEARXNG_ENGINES is not set. Using default engine allowlist: ${SEARXNG_ENGINES.join(",")}`
  );
} else {
  debugLog(`Using restricted SearXNG engines: ${SEARXNG_ENGINES.join(",")}`);
}

// Start server via stdio transport
const transport = new StdioServerTransport();
await server.connect(transport);