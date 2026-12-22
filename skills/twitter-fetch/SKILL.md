---
name: twitter-fetch
description: Fetch X/Twitter posts, unrolled threads, conversations with replies, user profiles, timelines, articles, media, followers, following, reposters, and trending topics using the bundled twitter-fetch MCP server (FxTwitter API v2). Use when the user shares an x.com / twitter.com / fxtwitter.com link, mentions a Twitter handle, or wants to inspect public X/Twitter data without API keys.
---

# Twitter Fetch (FxTwitter API v2)

Use the `twitter-fetch` MCP tools to retrieve public X/Twitter data via FxTwitter API v2 (`https://api.fxtwitter.com`). No API key or login is required.

## Tool Selection

| Goal | Tool | Notes |
| --- | --- | --- |
| Read a single post / tweet | `twitter_get_status` | Accepts snowflake ID or full post URL (`x.com`, `twitter.com`, `fxtwitter.com`). |
| Read an author's connected thread | `twitter_get_thread` | Includes the focal post and the author's thread chain. |
| Read a thread **and** replies | `twitter_get_conversation` | Supports `ranking_mode`: `likes` (default) or `recency`, plus `cursor`. |
| List who reposted a post | `twitter_get_status_reposts` | Supports `count` and `cursor`. |
| Inspect a user profile | `twitter_get_profile` | Accepts `handle`, `@handle`, `id:<numeric_id>`, or profile URL. |
| Get lightweight About Account stats | `twitter_get_profile_about` | Fetches `about_account` metadata without the full profile. |
| Fetch a user's timeline | `twitter_list_profile_statuses` | Supports `count`, `cursor`, `since`, `with_replies`, `groupthreads`, `lang`. |
| Fetch a user's long-form articles | `twitter_list_profile_articles` | Supports `count`, `cursor`, `lang`. |
| Fetch a user's media posts | `twitter_list_profile_media` | Supports `count`, `cursor`, `lang`. |
| List followers / following | `twitter_list_profile_followers` / `twitter_list_profile_following` | Supports `count`, `cursor`. |
| Check current trending topics | `twitter_get_trends` | `count` up to 50. |

## Usage Guidelines

1. **IDs and handles**: You can pass raw IDs/handles or full X/Twitter URLs directly; the MCP server normalizes them automatically.
2. **Inline translation & captions**: Pass `lang` (ISO 639-1/639-5, e.g. `zh-cn`, `en`) when the user asks for translated post text. Only set `captions: true` when video transcripts are needed, as it costs an extra upstream request.
3. **Pagination**: For list endpoints, pass `cursor.bottom` from the previous response as `cursor` to retrieve the next page.
4. **Incremental polling**: On `twitter_list_profile_statuses`, passing `since` (Unix timestamp in seconds, or milliseconds `>= 1e12`) without `cursor` returns `{ "code": 204, "results": [] }` when no newer posts exist.
5. **Search limitations**: On the public `api.fxtwitter.com` deployment, X/Twitter search endpoints (`/2/search`, `/2/search/users`, `/2/typeahead`, and `/2/status/{id}/quotes`) are currently disabled and return HTTP `503`. Those 4 tools are hidden by default and only registered when `FXTWITTER_ENABLE_SEARCH_TOOLS=1` is set (for self-hosted FxEmbed instances or when upstream re-enables search). See [references/api-endpoints.md](references/api-endpoints.md) for full details.
