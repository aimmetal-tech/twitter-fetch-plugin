#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { FxTwitterClient } from "./client.js";
import { registerTwitterTools } from "./tools.js";

function parseBooleanEnv(value: string | undefined): boolean {
  if (!value) return false;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function parseTimeoutEnv(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return undefined;
  }
  return parsed;
}

const server = new McpServer({
  name: "twitter-fetch-plugin",
  version: "0.1.0",
});

const client = new FxTwitterClient({
  baseUrl: process.env.FXTWITTER_API_BASE,
  userAgent: process.env.FXTWITTER_USER_AGENT,
  timeoutMs: parseTimeoutEnv(process.env.FXTWITTER_TIMEOUT_MS),
});

registerTwitterTools(server, client, {
  enableSearchTools: parseBooleanEnv(process.env.FXTWITTER_ENABLE_SEARCH_TOOLS),
});

const transport = new StdioServerTransport();
await server.connect(transport);
