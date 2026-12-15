import { type Browser, type BrowserContext, type Page } from "playwright";
import { chromium } from "playwright-extra";
import stealth from "puppeteer-extra-plugin-stealth";
import { assertSafeUrl, isSafeRequestUrl, htmlToText } from "./helper.js";
import {
  RENDER_BLOCK_RESOURCE_TYPES,
  RENDER_NAV_TIMEOUT_MS,
  RENDER_NETWORK_IDLE_TIMEOUT_MS,
  RENDER_EXTRA_WAIT_MS,
  RENDER_SCROLL_STEPS,
  RENDER_SCROLL_DELAY_MS,
  REQUEST_TIMEOUT_MS,
  MAX_FETCH_BYTES,
  MAX_PDF_BYTES
} from "./config.js";

chromium.use(stealth());

export type RenderRequestReport = {
  blockedRequestsCount: number;
  blockedPrivateNetworkRequests: number;
  blockedByResourceType: Record<string, number>;
  allowedRequestsCount: number;
};

export async function fetchWithSafety(
  rawUrl: string,
  redirectsLeft = 3
): Promise<{
  finalUrl: string;
  contentType: string;
  body: string;
  buffer: ArrayBuffer;
  truncated: boolean;
}> {
  const url = await assertSafeUrl(rawUrl);

  const response = await fetch(url, {
    method: "GET",
    redirect: "manual",
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; LMStudioLocalWebReader/1.0; +local)",
      "Accept": "text/html,application/xhtml+xml,text/plain,application/pdf;q=0.9,*/*;q=0.5"
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });

  if (
    response.status >= 300 &&
    response.status < 400 &&
    response.headers.get("location")
  ) {
    if (redirectsLeft <= 0) {
      throw new Error("Too many redirects.");
    }

    const next = new URL(response.headers.get("location")!, url).toString();
    return fetchWithSafety(next, redirectsLeft - 1);
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }

  const contentType = response.headers.get("content-type") || "";
  const normalizedContentType = contentType.toLowerCase();

  const supportedTypes = [
    "text/html",
    "text/plain",
    "application/xhtml+xml",
    "application/pdf",
    "application/json",
    "text/markdown",
    "application/xml",
    "text/xml"
  ];

  if (!supportedTypes.some((type) => normalizedContentType.includes(type))) {
    throw new Error(`Unsupported content-type: ${contentType}`);
  }

  const isPdf = normalizedContentType.includes("application/pdf");
  const maxBytes = isPdf ? MAX_PDF_BYTES : MAX_FETCH_BYTES;
  let truncated = false;
  let bytes: Uint8Array;

  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;

        if (totalBytes + value.byteLength > maxBytes) {
          const remaining = maxBytes - totalBytes;
          if (remaining > 0) {
            chunks.push(value.slice(0, remaining));
            totalBytes += remaining;
          }
          truncated = true;
          await reader.cancel().catch(() => {});
          break;
        }

        chunks.push(value);
        totalBytes += value.byteLength;
      }
    } finally {
      reader.releaseLock();
    }

    bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    const raw = new Uint8Array(await response.arrayBuffer());
    if (raw.byteLength > maxBytes) {
      truncated = true;
    }
    bytes = raw.slice(0, maxBytes);
  }

  const body = isPdf ? "" : new TextDecoder("utf-8", { fatal: false }).decode(bytes);

  const outBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(outBuffer).set(bytes);

  return {
    finalUrl: url.toString(),
    contentType,
    body,
    buffer: outBuffer,
    truncated
  };
}

export async function autoScroll(page: Page, steps: number, delayMs: number): Promise<void> {
  for (let i = 0; i < steps; i++) {
    await page.evaluate(() => {
      window.scrollBy(0, Math.floor(window.innerHeight * 0.85));
    });

    await page.waitForTimeout(delayMs);
  }

  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

let globalBrowserPromise: Promise<Browser> | null = null;

export async function getGlobalBrowser(): Promise<Browser> {
  if (globalBrowserPromise) {
    try {
      const existing = await globalBrowserPromise;
      if (existing.isConnected()) {
        return existing;
      }
    } catch {
      // Previous launch failed or browser crashed; relaunch below.
    }
    globalBrowserPromise = null;
  }

  const launchPromise = chromium
    .launch({
      headless: true,
      args: [
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check"
      ]
    })
    .then((browser) => {
      browser.on("disconnected", () => {
        if (globalBrowserPromise === launchPromise) {
          globalBrowserPromise = null;
        }
      });
      return browser;
    })
    .catch((err) => {
      if (globalBrowserPromise === launchPromise) {
        globalBrowserPromise = null;
      }
      throw err;
    });

  globalBrowserPromise = launchPromise;
  return launchPromise;
}

export async function closeGlobalBrowser() {
  const pending = globalBrowserPromise;
  globalBrowserPromise = null;
  if (pending) {
    try {
      const browser = await pending;
      await browser.close().catch(() => {});
    } catch {
      // Ignore launch failure during shutdown.
    }
  }
}

export async function createSafeBrowserPage(): Promise<{
  browser: Browser;
  context: BrowserContext;
  page: Page;
  report: RenderRequestReport;
}> {
  const report: RenderRequestReport = {
    blockedRequestsCount: 0,
    blockedPrivateNetworkRequests: 0,
    blockedByResourceType: {},
    allowedRequestsCount: 0
  };

  const browser = await getGlobalBrowser();

  const context = await browser.newContext({
    javaScriptEnabled: true,
    ignoreHTTPSErrors: false,
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
      "(KHTML, like Gecko) Chrome/120 Safari/537.36 LMStudioLocalWebReader/1.0",
    viewport: {
      width: 1365,
      height: 900
    }
  });

  await context.route("**/*", async (route) => {
    const req = route.request();
    const reqUrl = req.url();
    const resourceType = req.resourceType();

    if (RENDER_BLOCK_RESOURCE_TYPES.has(resourceType)) {
      report.blockedRequestsCount++;
      report.blockedByResourceType[resourceType] =
        (report.blockedByResourceType[resourceType] || 0) + 1;

      return route.abort();
    }

    const safe = await isSafeRequestUrl(reqUrl);

    if (!safe) {
      report.blockedRequestsCount++;
      report.blockedPrivateNetworkRequests++;
      return route.abort();
    }

    report.allowedRequestsCount++;
    return route.continue();
  });

  const page = await context.newPage();

  return {
    browser,
    context,
    page,
    report
  };
}

export async function renderUrlToSource(
  rawUrl: string,
  options: {
    maxTextChars: number;
    maxHtmlChars: number;
    includeText: boolean;
    includeHtml: boolean;
    waitMs?: number;
    scrollSteps?: number;
  }
): Promise<{
  requestedUrl: string;
  finalUrl: string;
  title: string;
  text?: string;
  renderedHtml?: string;
  requestReport: RenderRequestReport;
}> {
  const safeUrl = await assertSafeUrl(rawUrl);

  const { context, page, report } = await createSafeBrowserPage();

  try {
    await page.goto(safeUrl.toString(), {
      waitUntil: "domcontentloaded",
      timeout: RENDER_NAV_TIMEOUT_MS
    });

    try {
      await page.waitForLoadState("networkidle", {
        timeout: RENDER_NETWORK_IDLE_TIMEOUT_MS
      });
    } catch {
      // Some SPAs keep network connections open. Continue with current DOM.
    }

    const extraWait = options.waitMs ?? RENDER_EXTRA_WAIT_MS;

    if (extraWait > 0) {
      await page.waitForTimeout(extraWait);
    }

    const scrollSteps = options.scrollSteps ?? RENDER_SCROLL_STEPS;

    if (scrollSteps > 0) {
      await autoScroll(page, scrollSteps, RENDER_SCROLL_DELAY_MS);
    }

    const title = await page.title().catch(() => "");

    const result: {
      requestedUrl: string;
      finalUrl: string;
      title: string;
      text?: string;
      renderedHtml?: string;
      requestReport: RenderRequestReport;
    } = {
      requestedUrl: rawUrl,
      finalUrl: page.url(),
      title,
      requestReport: report
    };

    if (options.includeText) {
      let text = "";

      try {
        text = await page.locator("body").innerText({ timeout: 5000 });
      } catch {
        const html = await page.content();
        text = htmlToText(html);
      }

      result.text = text
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, options.maxTextChars);
    }

    if (options.includeHtml) {
      const html = await page.content();
      result.renderedHtml = html.slice(0, options.maxHtmlChars);
    }

    return result;
  } finally {
    await context.close().catch(() => { });
  }
}
