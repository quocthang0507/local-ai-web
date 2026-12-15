export const SEARXNG_URL = process.env.SEARXNG_URL || "http://127.0.0.1:8080";
const RAW_SEARXNG_ENGINES = (process.env.SEARXNG_ENGINES || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const DEFAULT_SEARXNG_ENGINES = ["bing", "duckduckgo", "wikipedia"];
export const USING_DEFAULT_SEARXNG_ENGINES = RAW_SEARXNG_ENGINES.length === 0;
export const SEARXNG_ENGINES = USING_DEFAULT_SEARXNG_ENGINES
  ? DEFAULT_SEARXNG_ENGINES
  : RAW_SEARXNG_ENGINES;

export const SEARXNG_REQUEST_HEADERS: Record<string, string> = {
  Accept: "application/json",
  "X-Forwarded-For": "127.0.0.1",
  "X-Real-IP": "127.0.0.1"
};

function envNumber(name: string, fallback: number, min = 0): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= min ? parsed : fallback;
}

export const REQUEST_TIMEOUT_MS = envNumber("REQUEST_TIMEOUT_MS", 15000, 1);
export const MAX_FETCH_BYTES = envNumber("MAX_FETCH_BYTES", 512 * 1024, 1024);
export const MAX_PDF_BYTES = envNumber("MAX_PDF_BYTES", 10 * 1024 * 1024, 1024);
export const DEFAULT_MAX_CHARS = envNumber("DEFAULT_MAX_CHARS", 12000, 100);

export const RENDER_NAV_TIMEOUT_MS = envNumber("RENDER_NAV_TIMEOUT_MS", 30000, 1);
export const RENDER_NETWORK_IDLE_TIMEOUT_MS = envNumber("RENDER_NETWORK_IDLE_TIMEOUT_MS", 10000, 0);
export const RENDER_EXTRA_WAIT_MS = envNumber("RENDER_EXTRA_WAIT_MS", 1500, 0);
export const RENDER_SCROLL_STEPS = envNumber("RENDER_SCROLL_STEPS", 3, 0);
export const RENDER_SCROLL_DELAY_MS = envNumber("RENDER_SCROLL_DELAY_MS", 800, 0);

export const ENABLE_CACHE = process.env.ENABLE_CACHE !== "0";
export const SEARCH_CACHE_TTL_MS = envNumber("SEARCH_CACHE_TTL_MS", 300000, 0);
export const FETCH_CACHE_TTL_MS = envNumber("FETCH_CACHE_TTL_MS", 600000, 0);
export const RENDER_CACHE_TTL_MS = envNumber("RENDER_CACHE_TTL_MS", 600000, 0);
export const CACHE_MAX_ENTRIES = envNumber("CACHE_MAX_ENTRIES", 200, 1);

export const DEBUG = process.env.DEBUG_LOCAL_WEB_READER === "1";
export const HEALTH_CHECK_BROWSER = process.env.HEALTH_CHECK_BROWSER === "1";

export const MCP_ENABLED_TOOLS = (process.env.MCP_ENABLED_TOOLS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const CODE_WEB_CACHE_TTL_MS = envNumber("CODE_WEB_CACHE_TTL_MS", 300000, 0);
export const CODE_WEB_MAX_URLS = envNumber("CODE_WEB_MAX_URLS", 5, 1);
export const CODE_WEB_MAX_SNIPPETS = envNumber("CODE_WEB_MAX_SNIPPETS", 20, 1);
export const CODE_WEB_MAX_CHARS_PER_SNIPPET = envNumber("CODE_WEB_MAX_CHARS_PER_SNIPPET", 3000, 100);

export const RENDER_BLOCK_RESOURCE_TYPES = new Set(
  (process.env.RENDER_BLOCK_RESOURCE_TYPES || "image,media,font")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

export const ALLOW_DOMAINS = (process.env.ALLOW_DOMAINS || "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const CODE_WEB_PREFERRED_DOMAINS = (process.env.CODE_WEB_PREFERRED_DOMAINS || "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const LEGAL_VN_CACHE_TTL_MS = envNumber("LEGAL_VN_CACHE_TTL_MS", 600000, 0);
export const LEGAL_VN_MAX_URLS = envNumber("LEGAL_VN_MAX_URLS", 8, 1);
export const LEGAL_VN_MAX_DOC_CHARS = envNumber("LEGAL_VN_MAX_DOC_CHARS", 30000, 500);

export const LEGAL_VN_OFFICIAL_DOMAINS = (
  process.env.LEGAL_VN_OFFICIAL_DOMAINS ||
  "vbpl.vn,vanban.chinhphu.vn,congbao.chinhphu.vn,chinhphu.vn,quochoi.vn,gov.vn,dichvucong.gov.vn"
)
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const LEGAL_VN_REFERENCE_DOMAINS = (
  process.env.LEGAL_VN_REFERENCE_DOMAINS ||
  "thuvienphapluat.vn,luatvietnam.vn"
)
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const TRANSLATE_TIMEOUT_MS = envNumber("TRANSLATE_TIMEOUT_MS", 15000, 1);
export const TRANSLATE_MAX_CHARS = envNumber("TRANSLATE_MAX_CHARS", 8000, 100);

export const TRANSLATE_PROVIDERS = (
  process.env.TRANSLATE_PROVIDERS || "google,mymemory,duckduckgo,lingva"
)
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

