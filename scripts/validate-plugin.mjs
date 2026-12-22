import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readJson(relPath) {
  const full = path.join(rootDir, relPath);
  assert.ok(existsSync(full), `Missing required file: ${relPath}`);
  return JSON.parse(readFileSync(full, "utf8"));
}

// 1. Validate plugin.json against Agent Plugins 1.0.0 rules
const plugin = readJson("plugin.json");
const allowedPluginKeys = new Set([
  "$schema",
  "name",
  "version",
  "description",
  "author",
  "homepage",
  "repository",
  "license",
  "keywords",
  "extensions",
]);
for (const key of Object.keys(plugin)) {
  assert.ok(allowedPluginKeys.has(key), `Unexpected top-level key in plugin.json: ${key}`);
}
assert.equal(
  plugin.$schema,
  "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  "plugin.json $schema must be 1.0.0"
);
assert.match(
  plugin.name,
  /^(?!.*(?:--|\.\.))[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/,
  "plugin.json name must follow Agent Plugins naming rules"
);
assert.ok(plugin.name.length >= 1 && plugin.name.length <= 64, "plugin.json name length must be 1..64");

// 2. Validate mcp.json against Agent Plugins 1.0.0 rules
const mcp = readJson("mcp.json");
const allowedMcpKeys = new Set(["$schema", "mcpServers"]);
for (const key of Object.keys(mcp)) {
  assert.ok(allowedMcpKeys.has(key), `Unexpected top-level key in mcp.json: ${key}`);
}
assert.equal(
  mcp.$schema,
  "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcp.json $schema must be 1.0.0"
);
assert.ok(mcp.mcpServers && typeof mcp.mcpServers === "object", "mcp.json mcpServers must be an object");

const allowedStdioKeys = new Set(["type", "command", "args", "env", "cwd"]);
for (const [serverName, cfg] of Object.entries(mcp.mcpServers)) {
  assert.equal(cfg.type, "stdio", `Server ${serverName} expected stdio transport`);
  for (const key of Object.keys(cfg)) {
    assert.ok(allowedStdioKeys.has(key), `Unexpected key ${key} in mcpServers.${serverName}`);
  }
  assert.ok(typeof cfg.command === "string" && cfg.command.length > 0, `Invalid command for ${serverName}`);
  assert.ok(!cfg.command.includes("${PLUGIN_ROOT}"), "Placeholder expansion must not be used in command");
  if (cfg.cwd !== undefined) {
    assert.match(
      cfg.cwd,
      /^(?:\.\/|\$\{PLUGIN_ROOT\}(?:\/|$)|\$\{PLUGIN_DATA\}(?:\/|$))/,
      `Invalid cwd for ${serverName}: ${cfg.cwd}`
    );
  }
  if (cfg.env && typeof cfg.env === "object") {
    assert.ok(!("PLUGIN_ROOT" in cfg.env), "Must not override reserved PLUGIN_ROOT");
    assert.ok(!("PLUGIN_DATA" in cfg.env), "Must not override reserved PLUGIN_DATA");
  }
}

// 3. Validate skills/ discovery layout
const skillsDir = path.join(rootDir, "skills");
assert.ok(existsSync(skillsDir) && statSync(skillsDir).isDirectory(), "skills/ must be a directory");
const skillFolders = readdirSync(skillsDir).filter((entry) =>
  statSync(path.join(skillsDir, entry)).isDirectory()
);
assert.ok(skillFolders.length > 0, "Expected at least one skill directory under skills/");
for (const folder of skillFolders) {
  const skillMd = path.join(skillsDir, folder, "SKILL.md");
  assert.ok(existsSync(skillMd) && statSync(skillMd).isFile(), `Missing SKILL.md in skills/${folder}`);
  const content = readFileSync(skillMd, "utf8");
  assert.match(content, /^---\r?\nname:\s*\S+[\s\S]*?\r?\ndescription:\s*\S+/m, `SKILL.md in skills/${folder} missing required YAML frontmatter`);
}

console.log("Agent Plugins 1.0.0 validation passed:", {
  plugin: plugin.name,
  mcpServers: Object.keys(mcp.mcpServers),
  skills: skillFolders,
});
