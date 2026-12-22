# twitter-fetch-plugin

遵循 [Agent Plugins 1.0.0](https://agent-plugins.org/) 标准的可移植插件，基于 [FxTwitter API v2](https://docs.fxembed.com/api/twitter/)（`https://api.fxtwitter.com`）获取公开的 X/Twitter 数据，**无需 API Key 或登录**。

插件同时包含：
- **`skills/twitter-fetch/`**：Agent Skill（`SKILL.md` + 接口速查表）
- **`mcp.json` + `src/`**：stdio MCP Server（Node.js / TypeScript，使用原生 `fetch`）

---

## 目录结构

```text
twitter-fetch-plugin/
├── plugin.json                        # Agent Plugins 1.0.0 manifest
├── mcp.json                           # stdio MCP Server 配置
├── package.json
├── tsconfig.json
├── README.md
├── scripts/
│   └── validate-plugin.mjs            # plugin.json / mcp.json / SKILL.md 规范校验
├── skills/
│   └── twitter-fetch/
│       ├── SKILL.md                   # Agent Skill 操作指南
│       └── references/
│           └── api-endpoints.md       # 16 个端点速查与 503 说明
├── src/
│   ├── client.ts                      # FxTwitter API v2 HTTP 客户端与参数归一化
│   ├── tools.ts                       # MCP 工具定义与注册
│   └── server.ts                      # stdio MCP Server 入口
└── test/
    ├── client.test.mjs                # 客户端单元测试（mock fetch）
    └── mcp-smoke.test.mjs             # MCP stdio 协议冒烟测试
```

---

## 环境要求

- **Node.js >= 20**（原生支持 `fetch` 与 `node:test`）
- **npm**（或 pnpm / yarn）

---

## 安装与构建

由于构建产物 `dist/` 不纳入版本控制，使用前请先安装依赖并编译：

```bash
npm install
npm run build
```

常用脚本：

| 命令 | 说明 |
| --- | --- |
| `npm run build` | 使用 `tsc` 将 `src/*.ts` 编译到 `dist/` |
| `npm start` | 直接以 stdio 模式启动 MCP Server（`node ./dist/server.js`） |
| `npm test` | 自动构建并运行全部单元测试与 MCP 冒烟测试 |
| `npm run validate` | 校验 `plugin.json`、`mcp.json`、`skills/` 是否符合 Agent Plugins 1.0.0 规范 |

---

## 使用方法

### 方式一：作为 Agent Plugins 1.0.0 插件加载（推荐）

在支持 [Agent Plugins 1.0.0](https://agent-plugins.org/compatible-clients) 的客户端中，先确保本目录已执行 `npm install && npm run build`，然后直接指向插件根目录即可。

客户端会自动发现：
- 清单：`plugin.json`
- 技能：`skills/twitter-fetch/SKILL.md`
- MCP 服务：`mcp.json` 中定义的 `twitter-fetch`（使用 `${PLUGIN_ROOT}/dist/server.js` 启动）

### 方式二：在不支持 Agent Plugins 的 MCP 客户端中手动配置

在客户端的 MCP 配置文件中添加（将路径替换为你的实际目录）：

```json
{
  "mcpServers": {
    "twitter-fetch": {
      "command": "node",
      "args": ["/path/to/twitter-fetch-plugin/dist/server.js"],
      "env": {
        "FXTWITTER_USER_AGENT": "twitter-fetch-plugin/0.1.0"
      }
    }
  }
}
```

Windows 路径示例：

```json
{
  "mcpServers": {
    "twitter-fetch": {
      "command": "node",
      "args": ["C:/path/to/twitter-fetch-plugin/dist/server.js"],
      "env": {
        "FXTWITTER_USER_AGENT": "twitter-fetch-plugin/0.1.0"
      }
    }
  }
}
```

---

## 环境变量配置

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `FXTWITTER_API_BASE` | `https://api.fxtwitter.com` | API 基地址，可替换为自建 FxEmbed 实例 |
| `FXTWITTER_USER_AGENT` | `twitter-fetch-plugin/0.1.0` | 请求头 `User-Agent`（FxEmbed 建议传入可识别的名称） |
| `FXTWITTER_TIMEOUT_MS` | `15000` | 单次 HTTP 请求超时时间（毫秒） |
| `FXTWITTER_ENABLE_SEARCH_TOOLS` | `false` | 设为 `1` / `true` / `yes` / `on` 时，额外注册 4 个依赖 X 搜索的 MCP 工具（见下文说明） |

示例：启用搜索类工具并指向自建实例：

```json
{
  "mcpServers": {
    "twitter-fetch": {
      "command": "node",
      "args": ["/path/to/twitter-fetch-plugin/dist/server.js"],
      "env": {
        "FXTWITTER_API_BASE": "https://your-fxembed-instance.example.com",
        "FXTWITTER_ENABLE_SEARCH_TOOLS": "1"
      }
    }
  }
}
```

---

## 可用工具列表

### 默认注册的 12 个可用工具

| 工具名 | 对应接口 | 说明 |
| --- | --- | --- |
| `twitter_get_status` | `GET /2/status/{id}` | 获取单条推文（支持纯数字 ID 或 `x.com` / `twitter.com` / `fxtwitter.com` URL） |
| `twitter_get_status_reposts` | `GET /2/status/{id}/reposts` | 获取转发用户列表（支持 `count` / `cursor`） |
| `twitter_get_thread` | `GET /2/thread/{id}` | 获取推文所在作者线程（unrolled thread） |
| `twitter_get_conversation` | `GET /2/conversation/{id}` | 获取完整线程及其他用户回复（支持 `ranking_mode`: `likes`/`recency` 和 `cursor`） |
| `twitter_get_profile` | `GET /2/profile/{handle}` | 获取用户资料（支持 `handle`、`@handle`、`id:<rest_id>` 或主页 URL） |
| `twitter_get_profile_about` | `GET /2/profile/{handle}/about` | 获取 About Account 账户元数据 |
| `twitter_list_profile_statuses` | `GET /2/profile/{handle}/statuses` | 获取用户时间线推文（支持 `cursor`、`since` 增量拉取、`with_replies`、`groupthreads`） |
| `twitter_list_profile_articles` | `GET /2/profile/{handle}/articles` | 获取用户发布的文章列表 |
| `twitter_list_profile_media` | `GET /2/profile/{handle}/media` | 获取用户含媒体的推文列表 |
| `twitter_list_profile_followers` | `GET /2/profile/{handle}/followers` | 获取粉丝列表 |
| `twitter_list_profile_following` | `GET /2/profile/{handle}/following` | 获取关注列表 |
| `twitter_get_trends` | `GET /2/trends` | 获取当前热门趋势（`count` 最大 50） |

> 提示：`twitter_list_profile_statuses` 在传入 `since` 且未传 `cursor` 时，若没有更新的推文，上游会返回 HTTP `204 No Content`。客户端会将其归一化为：
> `{ "code": 204, "message": "No newer posts since the specified timestamp.", "results": [] }`。

### 可选的 4 个搜索类工具（默认关闭）

以下 4 个接口在公共 `api.fxtwitter.com` 实例上当前均返回 **`503 Service Unavailable`**（`ApiFeatureUnavailable: X search is disabled on this deployment`），原因是上游 X/Twitter 对搜索接口施加了限制。因此它们**默认不注册**，以避免 Agent 误调浪费轮次。

如果上游日后恢复搜索能力，或你使用自建 FxEmbed 实例，可设置 `FXTWITTER_ENABLE_SEARCH_TOOLS=1` 开启：

| 工具名 | 对应接口 | 说明 |
| --- | --- | --- |
| `twitter_get_status_quotes` | `GET /2/status/{id}/quotes` | 获取引用该推文的帖子（底层依赖 X `quoted_tweet_id` 搜索） |
| `twitter_search_posts` | `GET /2/search` | 按关键词搜索推文（`feed`: `latest` / `top` / `media`） |
| `twitter_search_users` | `GET /2/search/users` | 按关键词搜索用户 |
| `twitter_typeahead` | `GET /2/typeahead` | 搜索联想词（`events` / `users` / `topics`） |

---

## 参数便捷特性

- **`id` 参数**：既支持纯数字 snowflake ID（如 `"1880000000000000000"`），也支持直接传完整推文 URL（如 `"https://x.com/user/status/1880000000000000000"`）。
- **`handle` 参数**：支持 `"jack"`、`"@jack"`、`"id:12"` 或 `"https://x.com/jack"`。
- **`lang` 参数**：传 ISO 639-1 / 639-5 代码（如 `"zh-cn"`、`"en"`）可请求 X 内联翻译。
- **`captions` 参数**：传 `true` 可附加视频 WebVTT 字幕（会产生额外一次上游请求）。
- **分页**：列表类接口可将上次返回的 `cursor.bottom` 传入 `cursor` 继续翻页。

---

## License

MIT
