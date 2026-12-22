import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverEntry = path.join(rootDir, "dist", "server.js");

async function listToolsWithEnv(extraEnv = {}) {
  const client = new Client({ name: "smoke-test", version: "0.0.1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverEntry],
    env: {
      ...process.env,
      ...extraEnv,
    },
  });

  await client.connect(transport);
  try {
    const result = await client.listTools();
    return result.tools.map((t) => t.name).sort();
  } finally {
    await client.close();
  }
}

describe("MCP stdio server smoke test", () => {
  it("registers the 12 available tools by default", async () => {
    const names = await listToolsWithEnv();
    assert.equal(names.length, 12);
    assert.deepEqual(names, [
      "twitter_get_conversation",
      "twitter_get_profile",
      "twitter_get_profile_about",
      "twitter_get_status",
      "twitter_get_status_reposts",
      "twitter_get_thread",
      "twitter_get_trends",
      "twitter_list_profile_articles",
      "twitter_list_profile_followers",
      "twitter_list_profile_following",
      "twitter_list_profile_media",
      "twitter_list_profile_statuses",
    ]);
  });

  it("registers all 16 tools when FXTWITTER_ENABLE_SEARCH_TOOLS=1", async () => {
    const names = await listToolsWithEnv({
      FXTWITTER_ENABLE_SEARCH_TOOLS: "1",
    });
    assert.equal(names.length, 16);
    assert.ok(names.includes("twitter_search_posts"));
    assert.ok(names.includes("twitter_search_users"));
    assert.ok(names.includes("twitter_typeahead"));
    assert.ok(names.includes("twitter_get_status_quotes"));
  });
});
