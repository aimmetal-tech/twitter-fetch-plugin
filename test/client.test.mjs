import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FxTwitterApiError,
  FxTwitterClient,
  normalizeHandle,
  normalizeStatusId,
} from "../dist/client.js";

describe("normalizeStatusId", () => {
  it("accepts raw numeric snowflake IDs", () => {
    assert.equal(normalizeStatusId("1880000000000000000"), "1880000000000000000");
    assert.equal(normalizeStatusId("  42  "), "42");
  });

  it("extracts status ID from x.com, twitter.com, and fxtwitter.com URLs", () => {
    assert.equal(
      normalizeStatusId("https://x.com/jack/status/20?s=20"),
      "20"
    );
    assert.equal(
      normalizeStatusId("https://twitter.com/jack/status/1234567890"),
      "1234567890"
    );
    assert.equal(
      normalizeStatusId("https://fxtwitter.com/jack/statuses/987654321"),
      "987654321"
    );
  });

  it("rejects invalid inputs", () => {
    assert.throws(() => normalizeStatusId("not-a-status"), /Invalid status ID or URL/);
    assert.throws(() => normalizeStatusId("https://x.com/jack"), /Invalid status ID or URL/);
  });
});

describe("normalizeHandle", () => {
  it("normalizes handles, @handles, id: prefix, and profile URLs", () => {
    assert.equal(normalizeHandle("jack"), "jack");
    assert.equal(normalizeHandle("@jack"), "jack");
    assert.equal(normalizeHandle("id:783214"), "id:783214");
    assert.equal(normalizeHandle("https://x.com/OpenAI"), "OpenAI");
  });

  it("rejects empty or malformed handles", () => {
    assert.throws(() => normalizeHandle("   "), /cannot be empty/);
    assert.throws(() => normalizeHandle("https://x.com/"), /Invalid profile URL/);
  });
});

describe("FxTwitterClient", () => {
  it("builds URL, query params, and User-Agent correctly", async () => {
    let seenUrl = "";
    let seenUa = "";

    const client = new FxTwitterClient({
      baseUrl: "https://api.example.test/",
      userAgent: "my-agent/2.0",
      fetchImpl: async (url, init) => {
        seenUrl = String(url);
        seenUa = new Headers(init?.headers).get("user-agent") ?? "";
        return new Response(JSON.stringify({ code: 200, tweet: { id: "20" } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    });

    const res = await client.getStatus("https://x.com/jack/status/20", {
      lang: "zh-cn",
      about_account: true,
      captions: false,
    });

    assert.equal(res.code, 200);
    assert.equal(
      seenUrl,
      "https://api.example.test/2/status/20?lang=zh-cn&about_account=1"
    );
    assert.equal(seenUa, "my-agent/2.0");
  });

  it("normalizes 204 No Content for profile statuses since polling", async () => {
    const client = new FxTwitterClient({
      fetchImpl: async () => new Response(null, { status: 204 }),
    });

    const res = await client.listProfileStatuses("@jack", { since: 1700000000 });
    assert.deepEqual(res, {
      code: 204,
      message: "No newer posts since the specified timestamp.",
      results: [],
    });
  });

  it("formats 503 ApiFeatureUnavailable errors clearly", async () => {
    const client = new FxTwitterClient({
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ message: "X search is disabled on this deployment" }),
          { status: 503, headers: { "content-type": "application/json" } }
        ),
    });

    await assert.rejects(
      () => client.searchPosts({ q: "openai" }),
      (error) => {
        assert.ok(error instanceof FxTwitterApiError);
        assert.equal(error.status, 503);
        assert.match(error.message, /disabled on the public api\.fxtwitter\.com deployment/);
        return true;
      }
    );
  });

  it("aborts requests that exceed timeoutMs", async () => {
    const client = new FxTwitterClient({
      timeoutMs: 25,
      fetchImpl: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("aborted");
            err.name = "AbortError";
            reject(err);
          });
        }),
    });

    await assert.rejects(
      () => client.getTrends(),
      /timed out after 25ms/
    );
  });
});
