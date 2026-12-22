import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FxTwitterClient } from "./client.js";

export interface RegisterToolsOptions {
  enableSearchTools?: boolean;
}

function toJsonResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function toErrorResult(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: message,
      },
    ],
  };
}

async function runTool(fn: () => Promise<unknown>) {
  try {
    return toJsonResult(await fn());
  } catch (error) {
    return toErrorResult(error);
  }
}

export function registerTwitterTools(
  server: McpServer,
  client: FxTwitterClient,
  options: RegisterToolsOptions = {}
): void {
  // 1. GET /2/status/{id}
  server.tool(
    "twitter_get_status",
    "Get a single X/Twitter post (tweet) by numeric snowflake ID or post URL.",
    {
      id: z.string().min(1).describe("Tweet/post snowflake ID or X/Twitter/FxTwitter post URL."),
      lang: z.string().optional().describe("ISO 639-1/639-5 language code for inline translation (e.g. 'en', 'zh-cn')."),
      about_account: z.boolean().optional().describe("Include author account metadata (about_account) when available."),
      captions: z.boolean().optional().describe("Include WebVTT video caption tracks (costs an extra upstream request)."),
    },
    async (args) =>
      runTool(() =>
        client.getStatus(args.id, {
          lang: args.lang,
          about_account: args.about_account,
          captions: args.captions,
        })
      )
  );

  // 2. GET /2/status/{id}/reposts
  server.tool(
    "twitter_get_status_reposts",
    "List users who reposted (retweeted) a given X/Twitter post. Supports cursor pagination.",
    {
      id: z.string().min(1).describe("Tweet/post snowflake ID or post URL."),
      count: z.number().int().positive().max(100).optional().describe("Page size (default 20)."),
      cursor: z.string().optional().describe("Pagination cursor (cursor.bottom from previous response)."),
    },
    async (args) =>
      runTool(() =>
        client.getStatusReposts(args.id, {
          count: args.count,
          cursor: args.cursor,
        })
      )
  );

  // 3. GET /2/thread/{id}
  server.tool(
    "twitter_get_thread",
    "Get an unrolled X/Twitter thread containing the focal post and its author's connected thread chain.",
    {
      id: z.string().min(1).describe("Tweet/post snowflake ID or post URL."),
      lang: z.string().optional().describe("ISO 639-1/639-5 language code for inline translation."),
      about_account: z.boolean().optional().describe("Include author account metadata when available."),
      captions: z.boolean().optional().describe("Include WebVTT video caption tracks."),
    },
    async (args) =>
      runTool(() =>
        client.getThread(args.id, {
          lang: args.lang,
          about_account: args.about_account,
          captions: args.captions,
        })
      )
  );

  // 4. GET /2/conversation/{id}
  server.tool(
    "twitter_get_conversation",
    "Get a post, its full thread chain to the root, and replies from other users. Supports ranking and cursor pagination.",
    {
      id: z.string().min(1).describe("Tweet/post snowflake ID or post URL."),
      ranking_mode: z.enum(["likes", "recency"]).optional().describe("How replies are ranked (default: 'likes')."),
      cursor: z.string().optional().describe("Pagination cursor from previous response."),
      lang: z.string().optional().describe("ISO 639-1/639-5 language code for inline translation."),
      about_account: z.boolean().optional().describe("Include author account metadata when available."),
      captions: z.boolean().optional().describe("Include WebVTT video caption tracks."),
    },
    async (args) =>
      runTool(() =>
        client.getConversation(args.id, {
          ranking_mode: args.ranking_mode,
          cursor: args.cursor,
          lang: args.lang,
          about_account: args.about_account,
          captions: args.captions,
        })
      )
  );

  // 5. GET /2/profile/{handle}
  server.tool(
    "twitter_get_profile",
    "Get an X/Twitter user profile by handle, @handle, id:<numeric_id>, or profile URL.",
    {
      handle: z.string().min(1).describe("Username (with or without @), id:<rest_id>, or profile URL."),
      about_account: z.boolean().optional().describe("Include about_account metadata when available."),
    },
    async (args) =>
      runTool(() =>
        client.getProfile(args.handle, {
          about_account: args.about_account,
        })
      )
  );

  // 6. GET /2/profile/{handle}/about
  server.tool(
    "twitter_get_profile_about",
    "Get About Account metadata for an X/Twitter user without fetching the full profile.",
    {
      handle: z.string().min(1).describe("Username (with or without @), id:<rest_id>, or profile URL."),
    },
    async (args) => runTool(() => client.getProfileAbout(args.handle))
  );

  // 7. GET /2/profile/{handle}/statuses
  server.tool(
    "twitter_list_profile_statuses",
    "List posts (statuses) from an X/Twitter user timeline. Supports cursor pagination and `since` incremental polling (returns code 204 if no newer posts).",
    {
      handle: z.string().min(1).describe("Username (with or without @), id:<rest_id>, or profile URL."),
      count: z.number().int().positive().max(100).optional().describe("Page size (default 20)."),
      cursor: z.string().optional().describe("Pagination cursor from previous response."),
      since: z.number().optional().describe("Unix timestamp (seconds or milliseconds >= 1e12). Without cursor, returns code 204 when no posts are newer."),
      with_replies: z.boolean().optional().describe("Include replies in the timeline."),
      groupthreads: z.boolean().optional().describe("Group self-threads together."),
      lang: z.string().optional().describe("ISO 639-1/639-5 language code for inline translation."),
    },
    async (args) =>
      runTool(() =>
        client.listProfileStatuses(args.handle, {
          count: args.count,
          cursor: args.cursor,
          since: args.since,
          with_replies: args.with_replies,
          groupthreads: args.groupthreads,
          lang: args.lang,
        })
      )
  );

  // 8. GET /2/profile/{handle}/articles
  server.tool(
    "twitter_list_profile_articles",
    "List long-form articles published by an X/Twitter user. Supports cursor pagination.",
    {
      handle: z.string().min(1).describe("Username (with or without @), id:<rest_id>, or profile URL."),
      count: z.number().int().positive().max(100).optional().describe("Page size (default 20)."),
      cursor: z.string().optional().describe("Pagination cursor from previous response."),
      lang: z.string().optional().describe("ISO 639-1/639-5 language code for inline translation."),
    },
    async (args) =>
      runTool(() =>
        client.listProfileArticles(args.handle, {
          count: args.count,
          cursor: args.cursor,
          lang: args.lang,
        })
      )
  );

  // 9. GET /2/profile/{handle}/media
  server.tool(
    "twitter_list_profile_media",
    "List posts with media (images/videos) from an X/Twitter user. Supports cursor pagination.",
    {
      handle: z.string().min(1).describe("Username (with or without @), id:<rest_id>, or profile URL."),
      count: z.number().int().positive().max(100).optional().describe("Page size (default 20)."),
      cursor: z.string().optional().describe("Pagination cursor from previous response."),
      lang: z.string().optional().describe("ISO 639-1/639-5 language code for inline translation."),
    },
    async (args) =>
      runTool(() =>
        client.listProfileMedia(args.handle, {
          count: args.count,
          cursor: args.cursor,
          lang: args.lang,
        })
      )
  );

  // 10. GET /2/profile/{handle}/followers
  server.tool(
    "twitter_list_profile_followers",
    "List followers of an X/Twitter user. Supports cursor pagination.",
    {
      handle: z.string().min(1).describe("Username (with or without @), id:<rest_id>, or profile URL."),
      count: z.number().int().positive().max(100).optional().describe("Page size (default 20)."),
      cursor: z.string().optional().describe("Pagination cursor from previous response."),
    },
    async (args) =>
      runTool(() =>
        client.listProfileFollowers(args.handle, {
          count: args.count,
          cursor: args.cursor,
        })
      )
  );

  // 11. GET /2/profile/{handle}/following
  server.tool(
    "twitter_list_profile_following",
    "List accounts that an X/Twitter user is following. Supports cursor pagination.",
    {
      handle: z.string().min(1).describe("Username (with or without @), id:<rest_id>, or profile URL."),
      count: z.number().int().positive().max(100).optional().describe("Page size (default 20)."),
      cursor: z.string().optional().describe("Pagination cursor from previous response."),
    },
    async (args) =>
      runTool(() =>
        client.listProfileFollowing(args.handle, {
          count: args.count,
          cursor: args.cursor,
        })
      )
  );

  // 12. GET /2/trends
  server.tool(
    "twitter_get_trends",
    "Get current X/Twitter trending topics.",
    {
      type: z.enum(["trending"]).optional().describe("Explore timeline kind (default: 'trending')."),
      count: z.number().int().positive().max(50).optional().describe("Number of trends to return (default 20, max 50)."),
    },
    async (args) =>
      runTool(() =>
        client.getTrends({
          type: args.type,
          count: args.count,
        })
      )
  );

  // Optional 4 search-dependent tools (disabled by default because public api.fxtwitter.com returns 503)
  if (!options.enableSearchTools) {
    return;
  }

  // 13. GET /2/status/{id}/quotes
  server.tool(
    "twitter_get_status_quotes",
    "[Search-dependent] List posts quoting a given post. Currently returns 503 on public api.fxtwitter.com because X search is disabled.",
    {
      id: z.string().min(1).describe("Tweet/post snowflake ID or post URL."),
      count: z.number().int().positive().max(100).optional().describe("Page size (default 20)."),
      cursor: z.string().optional().describe("Pagination cursor from previous response."),
      lang: z.string().optional().describe("ISO 639-1/639-5 language code for inline translation."),
    },
    async (args) =>
      runTool(() =>
        client.getStatusQuotes(args.id, {
          count: args.count,
          cursor: args.cursor,
          lang: args.lang,
        })
      )
  );

  // 14. GET /2/search
  server.tool(
    "twitter_search_posts",
    "[Search-dependent] Search X/Twitter posts. Currently returns 503 on public api.fxtwitter.com because X search is disabled.",
    {
      q: z.string().min(1).max(512).describe("Search query (max 512 chars)."),
      feed: z.enum(["latest", "top", "media"]).optional().describe("Search tab (default: 'latest')."),
      count: z.number().int().positive().max(100).optional().describe("Page size (default 30)."),
      cursor: z.string().optional().describe("Pagination cursor from previous response."),
      lang: z.string().optional().describe("ISO 639-1/639-5 language code for inline translation."),
    },
    async (args) =>
      runTool(() =>
        client.searchPosts({
          q: args.q,
          feed: args.feed,
          count: args.count,
          cursor: args.cursor,
          lang: args.lang,
        })
      )
  );

  // 15. GET /2/search/users
  server.tool(
    "twitter_search_users",
    "[Search-dependent] Search X/Twitter accounts (People tab). Currently returns 503 on public api.fxtwitter.com because X search is disabled.",
    {
      q: z.string().min(1).max(512).describe("Search query (max 512 chars)."),
      count: z.number().int().positive().max(100).optional().describe("Page size (default 30)."),
      cursor: z.string().optional().describe("Pagination cursor from previous response."),
      lang: z.string().optional().describe("ISO 639-1/639-5 language code for inline translation."),
    },
    async (args) =>
      runTool(() =>
        client.searchUsers({
          q: args.q,
          count: args.count,
          cursor: args.cursor,
          lang: args.lang,
        })
      )
  );

  // 16. GET /2/typeahead
  server.tool(
    "twitter_typeahead",
    "[Search-dependent] Get search autocomplete suggestions (events, users, topics). Currently returns 503 on public api.fxtwitter.com because X search is disabled.",
    {
      q: z.string().min(1).describe("Prefix or query string."),
      result_type: z.string().optional().describe("Comma-separated kinds: events,users,topics."),
      src: z.string().optional().describe("Upstream src hint (default: search_box)."),
    },
    async (args) =>
      runTool(() =>
        client.getTypeahead({
          q: args.q,
          result_type: args.result_type,
          src: args.src,
        })
      )
  );
}
