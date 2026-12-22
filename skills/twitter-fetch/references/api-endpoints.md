# FxTwitter API v2 Endpoints Reference

Source: [FxEmbed Twitter API Docs](https://docs.fxembed.com/api/twitter/) / OpenAPI `https://api.fxtwitter.com/2/openapi.json` (v2.0.0)

## Available Endpoints (Enabled by Default)

| MCP Tool | HTTP Route | Parameters |
| --- | --- | --- |
| `twitter_get_status` | `GET /2/status/{id}` | `id*`, `lang`, `about_account`, `captions` |
| `twitter_get_status_reposts` | `GET /2/status/{id}/reposts` | `id*`, `count` (20), `cursor` |
| `twitter_get_thread` | `GET /2/thread/{id}` | `id*`, `lang`, `about_account`, `captions` |
| `twitter_get_conversation` | `GET /2/conversation/{id}` | `id*`, `ranking_mode` (`likes` \| `recency`), `cursor`, `lang`, `about_account`, `captions` |
| `twitter_get_profile` | `GET /2/profile/{handle}` | `handle*`, `about_account` |
| `twitter_get_profile_about` | `GET /2/profile/{handle}/about` | `handle*` |
| `twitter_list_profile_statuses` | `GET /2/profile/{handle}/statuses` | `handle*`, `count` (20), `cursor`, `since`, `with_replies`, `groupthreads`, `lang` |
| `twitter_list_profile_articles` | `GET /2/profile/{handle}/articles` | `handle*`, `count` (20), `cursor`, `lang` |
| `twitter_list_profile_media` | `GET /2/profile/{handle}/media` | `handle*`, `count` (20), `cursor`, `lang` |
| `twitter_list_profile_followers` | `GET /2/profile/{handle}/followers` | `handle*`, `count` (20), `cursor` |
| `twitter_list_profile_following` | `GET /2/profile/{handle}/following` | `handle*`, `count` (20), `cursor` |
| `twitter_get_trends` | `GET /2/trends` | `type` (`trending`), `count` (20, max 50) |

## Search-Dependent Endpoints (Opt-in via `FXTWITTER_ENABLE_SEARCH_TOOLS=1`)

All four routes below currently return **`503 ApiFeatureUnavailable`** on the public `api.fxtwitter.com` deployment with the message: `X search is disabled on this deployment`. They remain in the FxTwitter OpenAPI schema and may work if upstream re-enables search or if you point `FXTWITTER_API_BASE` at a self-hosted FxEmbed instance.

| MCP Tool | HTTP Route | Parameters |
| --- | --- | --- |
| `twitter_get_status_quotes` | `GET /2/status/{id}/quotes` | `id*`, `count` (20), `cursor`, `lang` |
| `twitter_search_posts` | `GET /2/search` | `q*`, `feed` (`latest` \| `top` \| `media`), `count` (30), `cursor`, `lang` |
| `twitter_search_users` | `GET /2/search/users` | `q*`, `count` (30), `cursor`, `lang` |
| `twitter_typeahead` | `GET /2/typeahead` | `q*`, `result_type`, `src` |

## Notes

- `handle` accepts usernames without `@`, with `@`, numeric IDs prefixed with `id:` (e.g. `id:783214`), or profile URLs.
- `id` accepts numeric snowflake IDs or post URLs containing `/status/{id}`.
- `GET /2/profile/{handle}/statuses` returns HTTP `204 No Content` when `since` is supplied without `cursor` and no posts are newer; the MCP client normalizes this to `{ "code": 204, "message": "...", "results": [] }`.
- FxTwitter API requires no authentication; callers should send a descriptive `User-Agent` header (configurable via `FXTWITTER_USER_AGENT`).
