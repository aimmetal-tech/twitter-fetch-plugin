export interface FxTwitterClientOptions {
  baseUrl?: string;
  userAgent?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class FxTwitterApiError extends Error {
  readonly status: number;
  readonly url: string;
  readonly body: unknown;

  constructor(message: string, status: number, url: string, body?: unknown) {
    super(message);
    this.name = "FxTwitterApiError";
    this.status = status;
    this.url = url;
    this.body = body;
  }
}

export interface QueryValueMap {
  [key: string]: string | number | boolean | undefined;
}

const DEFAULT_BASE_URL = "https://api.fxtwitter.com";
const DEFAULT_USER_AGENT = "twitter-fetch-plugin/0.1.0";
const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Extract a numeric X/Twitter snowflake status ID from either a raw ID or a post URL.
 */
export function normalizeStatusId(input: string): string {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const match = parsed.pathname.match(/\/status(?:es)?\/(\d+)/i);
    if (match?.[1]) {
      return match[1];
    }
  } catch {
    // Fall through to validation error below.
  }

  throw new Error(
    `Invalid status ID or URL: "${input}". Expected a numeric snowflake ID or a URL containing /status/{id}.`
  );
}

/**
 * Normalize an X/Twitter handle, accepting @handle, bare handle, id:<rest_id>, or a profile URL.
 */
export function normalizeHandle(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Handle cannot be empty.");
  }

  if (/^id:\d+$/i.test(trimmed)) {
    return trimmed;
  }

  let candidate = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    const parsed = new URL(trimmed);
    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length === 0) {
      throw new Error(`Invalid profile URL: "${input}".`);
    }
    candidate = segments[0];
  }

  candidate = candidate.replace(/^@+/, "");
  if (!candidate || candidate.includes("/") || candidate.includes("?")) {
    throw new Error(
      `Invalid handle: "${input}". Expected a username (with or without @), id:<numeric_id>, or a profile URL.`
    );
  }
  return candidate;
}

export class FxTwitterClient {
  readonly baseUrl: string;
  readonly userAgent: string;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: FxTwitterClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private buildUrl(path: string, query?: QueryValueMap): string {
    const url = new URL(`${this.baseUrl}${path}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) continue;
        if (typeof value === "boolean") {
          if (value) {
            url.searchParams.set(key, "1");
          }
        } else {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  async requestJson<T = unknown>(
    path: string,
    query?: QueryValueMap
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": this.userAgent,
        },
        signal: controller.signal,
      });

      if (response.status === 204) {
        return {
          code: 204,
          message: "No newer posts since the specified timestamp.",
          results: [],
        } as T;
      }

      const rawText = await response.text();
      let parsed: unknown = undefined;
      if (rawText) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          parsed = rawText;
        }
      }

      if (!response.ok) {
        const message = this.formatHttpError(response.status, path, parsed);
        throw new FxTwitterApiError(message, response.status, url, parsed);
      }

      return parsed as T;
    } catch (error) {
      if (error instanceof FxTwitterApiError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(
          `Request to FxTwitter API timed out after ${this.timeoutMs}ms (${url}).`
        );
      }
      throw new Error(
        `Network error while requesting FxTwitter API (${url}): ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private formatHttpError(
    status: number,
    path: string,
    body: unknown
  ): string {
    const apiMessage =
      body && typeof body === "object" && "message" in body
        ? String((body as { message: unknown }).message)
        : undefined;

    if (status === 503) {
      return `FxTwitter API returned 503 Service Unavailable for ${path}${apiMessage ? `: ${apiMessage}` : ""}. Note: X/Twitter search endpoints (/2/search, /2/search/users, /2/typeahead, /2/status/{id}/quotes) are currently disabled on the public api.fxtwitter.com deployment due to upstream X API limitations.`;
    }
    if (status === 404) {
      return `FxTwitter API returned 404 Not Found for ${path}${apiMessage ? `: ${apiMessage}` : ""}.`;
    }
    if (status === 429) {
      return `FxTwitter API returned 429 Too Many Requests for ${path}. Please retry later.`;
    }
    return `FxTwitter API returned HTTP ${status} for ${path}${apiMessage ? `: ${apiMessage}` : ""}.`;
  }

  // --- Available endpoints (12) ---

  getStatus(
    idOrUrl: string,
    options?: {
      lang?: string;
      about_account?: boolean;
      captions?: boolean;
    }
  ) {
    const id = normalizeStatusId(idOrUrl);
    return this.requestJson(`/2/status/${encodeURIComponent(id)}`, {
      lang: options?.lang,
      about_account: options?.about_account,
      captions: options?.captions,
    });
  }

  getStatusReposts(
    idOrUrl: string,
    options?: { count?: number; cursor?: string }
  ) {
    const id = normalizeStatusId(idOrUrl);
    return this.requestJson(`/2/status/${encodeURIComponent(id)}/reposts`, {
      count: options?.count,
      cursor: options?.cursor,
    });
  }

  getThread(
    idOrUrl: string,
    options?: {
      lang?: string;
      about_account?: boolean;
      captions?: boolean;
    }
  ) {
    const id = normalizeStatusId(idOrUrl);
    return this.requestJson(`/2/thread/${encodeURIComponent(id)}`, {
      lang: options?.lang,
      about_account: options?.about_account,
      captions: options?.captions,
    });
  }

  getConversation(
    idOrUrl: string,
    options?: {
      ranking_mode?: "likes" | "recency";
      cursor?: string;
      lang?: string;
      about_account?: boolean;
      captions?: boolean;
    }
  ) {
    const id = normalizeStatusId(idOrUrl);
    return this.requestJson(`/2/conversation/${encodeURIComponent(id)}`, {
      ranking_mode: options?.ranking_mode,
      cursor: options?.cursor,
      lang: options?.lang,
      about_account: options?.about_account,
      captions: options?.captions,
    });
  }

  getProfile(
    handleOrUrl: string,
    options?: { about_account?: boolean }
  ) {
    const handle = normalizeHandle(handleOrUrl);
    return this.requestJson(`/2/profile/${encodeURIComponent(handle)}`, {
      about_account: options?.about_account,
    });
  }

  getProfileAbout(handleOrUrl: string) {
    const handle = normalizeHandle(handleOrUrl);
    return this.requestJson(`/2/profile/${encodeURIComponent(handle)}/about`);
  }

  listProfileStatuses(
    handleOrUrl: string,
    options?: {
      count?: number;
      cursor?: string;
      since?: number;
      with_replies?: boolean;
      groupthreads?: boolean;
      lang?: string;
    }
  ) {
    const handle = normalizeHandle(handleOrUrl);
    return this.requestJson(
      `/2/profile/${encodeURIComponent(handle)}/statuses`,
      {
        count: options?.count,
        cursor: options?.cursor,
        since: options?.since,
        with_replies: options?.with_replies,
        groupthreads: options?.groupthreads,
        lang: options?.lang,
      }
    );
  }

  listProfileArticles(
    handleOrUrl: string,
    options?: { count?: number; cursor?: string; lang?: string }
  ) {
    const handle = normalizeHandle(handleOrUrl);
    return this.requestJson(
      `/2/profile/${encodeURIComponent(handle)}/articles`,
      {
        count: options?.count,
        cursor: options?.cursor,
        lang: options?.lang,
      }
    );
  }

  listProfileMedia(
    handleOrUrl: string,
    options?: { count?: number; cursor?: string; lang?: string }
  ) {
    const handle = normalizeHandle(handleOrUrl);
    return this.requestJson(
      `/2/profile/${encodeURIComponent(handle)}/media`,
      {
        count: options?.count,
        cursor: options?.cursor,
        lang: options?.lang,
      }
    );
  }

  listProfileFollowers(
    handleOrUrl: string,
    options?: { count?: number; cursor?: string }
  ) {
    const handle = normalizeHandle(handleOrUrl);
    return this.requestJson(
      `/2/profile/${encodeURIComponent(handle)}/followers`,
      {
        count: options?.count,
        cursor: options?.cursor,
      }
    );
  }

  listProfileFollowing(
    handleOrUrl: string,
    options?: { count?: number; cursor?: string }
  ) {
    const handle = normalizeHandle(handleOrUrl);
    return this.requestJson(
      `/2/profile/${encodeURIComponent(handle)}/following`,
      {
        count: options?.count,
        cursor: options?.cursor,
      }
    );
  }

  getTrends(options?: { type?: "trending"; count?: number }) {
    return this.requestJson("/2/trends", {
      type: options?.type,
      count: options?.count,
    });
  }

  // --- Search-dependent endpoints (4; disabled with 503 on public api.fxtwitter.com) ---

  getStatusQuotes(
    idOrUrl: string,
    options?: { count?: number; cursor?: string; lang?: string }
  ) {
    const id = normalizeStatusId(idOrUrl);
    return this.requestJson(`/2/status/${encodeURIComponent(id)}/quotes`, {
      count: options?.count,
      cursor: options?.cursor,
      lang: options?.lang,
    });
  }

  searchPosts(options: {
    q: string;
    feed?: "latest" | "top" | "media";
    count?: number;
    cursor?: string;
    lang?: string;
  }) {
    return this.requestJson("/2/search", {
      q: options.q,
      feed: options.feed,
      count: options.count,
      cursor: options.cursor,
      lang: options.lang,
    });
  }

  searchUsers(options: {
    q: string;
    count?: number;
    cursor?: string;
    lang?: string;
  }) {
    return this.requestJson("/2/search/users", {
      q: options.q,
      count: options.count,
      cursor: options.cursor,
      lang: options.lang,
    });
  }

  getTypeahead(options: {
    q: string;
    result_type?: string;
    src?: string;
  }) {
    return this.requestJson("/2/typeahead", {
      q: options.q,
      result_type: options.result_type,
      src: options.src,
    });
  }
}
