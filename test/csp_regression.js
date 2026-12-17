const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const repoRoot = path.resolve(__dirname, "..");
const siteDir = path.join(repoRoot, "_site");

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

function walkNonLegacyHtml(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (fullPath === path.join(siteDir, "legacy")) continue;
      results.push(...walkNonLegacyHtml(fullPath));
    } else if (entry.name.endsWith(".html")) {
      results.push(fullPath);
    }
  }
  return results;
}

function parseCsp(cspContent) {
  const directives = new Map();
  for (const part of cspContent.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const tokens = trimmed.split(/\s+/);
    const name = tokens.shift().toLowerCase();
    directives.set(name, tokens);
  }
  return directives;
}

function findRawTextCloseTagEnd(html, startIndex, tagName) {
  let pos = startIndex;
  while (pos < html.length) {
    const closeStart = html.indexOf("</", pos);
    if (closeStart === -1) return html.length;

    const nameEnd = closeStart + 2 + tagName.length;
    if (html.slice(closeStart + 2, nameEnd).toLowerCase() === tagName) {
      const boundary = html[nameEnd];
      if (boundary === ">" || boundary === "/" || (boundary !== undefined && /\s/.test(boundary))) {
        const gtIndex = html.indexOf(">", nameEnd);
        return gtIndex === -1 ? html.length : gtIndex + 1;
      }
    }
    pos = closeStart + 2;
  }
  return html.length;
}

function findInlineEventHandlers(html) {
  const handlers = [];
  let i = 0;

  while (i < html.length) {
    const ltIndex = html.indexOf("<", i);
    if (ltIndex === -1) break;

    if (html.startsWith("<!--", ltIndex)) {
      const commentEnd = html.indexOf("-->", ltIndex + 4);
      if (commentEnd === -1) break;
      i = commentEnd + 3;
      continue;
    }

    const nextChar = html[ltIndex + 1];
    if (nextChar === "!" || nextChar === "?" || nextChar === "/") {
      const gtIndex = html.indexOf(">", ltIndex + 2);
      if (gtIndex === -1) break;
      i = gtIndex + 1;
      continue;
    }

    if (!nextChar || !/[a-zA-Z]/.test(nextChar)) {
      i = ltIndex + 1;
      continue;
    }

    let pos = ltIndex + 1;
    while (pos < html.length && !/[\s/>]/.test(html[pos])) {
      pos += 1;
    }
    const tagName = html.slice(ltIndex + 1, pos).toLowerCase();

    while (pos < html.length) {
      while (pos < html.length && /\s/.test(html[pos])) {
        pos += 1;
      }
      if (pos >= html.length) break;

      if (html[pos] === ">") {
        pos += 1;
        break;
      }
      if (html[pos] === "/") {
        pos += 1;
        continue;
      }

      const attrStart = pos;
      while (pos < html.length && !/[\s=/>]/.test(html[pos])) {
        pos += 1;
      }
      const attrName = html.slice(attrStart, pos);

      while (pos < html.length && /\s/.test(html[pos])) {
        pos += 1;
      }

      if (html[pos] === "=") {
        pos += 1;
        while (pos < html.length && /\s/.test(html[pos])) {
          pos += 1;
        }
        if (html[pos] === '"' || html[pos] === "'") {
          const quote = html[pos];
          pos += 1;
          const quoteEnd = html.indexOf(quote, pos);
          pos = quoteEnd === -1 ? html.length : quoteEnd + 1;
        } else {
          while (pos < html.length && !/[\s>]/.test(html[pos])) {
            pos += 1;
          }
        }

        if (/^on[a-z]+$/i.test(attrName)) {
          handlers.push(`<${tagName} ${attrName}=...>`);
        }
      }
    }

    i = pos;
    if (tagName === "script" || tagName === "style") {
      i = findRawTextCloseTagEnd(html, i, tagName);
    }
  }

  return handlers;
}

function auditBuiltHtml() {
  assert.ok(fs.existsSync(siteDir), `_site directory not found at ${siteDir}. Run jekyll build first.`);
  const htmlFiles = walkNonLegacyHtml(siteDir);
  assert.ok(htmlFiles.length > 0, "Expected at least one built HTML file in _site/");

  const blogPostRoutes = [];

  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, "utf8");
    const rel = path.relative(siteDir, file).split(path.sep).join("/");
    const metaMatch = html.match(/<meta\b[^>]*\bhttp-equiv=["']?Content-Security-Policy["']?[^>]*\bcontent=(?:"([^"]*)"|'([^']*)')/i);
    assert.ok(metaMatch, `Missing CSP meta tag in ${rel}`);

    const directives = parseCsp(metaMatch[1] ?? metaMatch[2]);

    const scriptSrc = directives.get("script-src") || [];
    assert.ok(!scriptSrc.includes("'unsafe-inline'"), `script-src must not contain 'unsafe-inline' in ${rel}`);
    assert.ok(!scriptSrc.includes("'unsafe-eval'"), `script-src must not contain 'unsafe-eval' in ${rel}`);
    assert.ok(!scriptSrc.includes("'unsafe-hashes'"), `script-src must not contain 'unsafe-hashes' in ${rel}`);
    assert.ok(!scriptSrc.includes("https:"), `script-src must not contain wildcard https: in ${rel}`);
    for (const origin of ["'self'", "https://cdn.jsdelivr.net", "https://giscus.app"]) {
      assert.ok(scriptSrc.includes(origin), `script-src missing ${origin} in ${rel}`);
    }
    const disallowedBadgeOrigins = ["https://badge.dimensions.ai", "https://d1bxh8uas1mnw7.cloudfront.net", "https://embed.altmetric.com"];
    for (const origin of disallowedBadgeOrigins) {
      assert.ok(!scriptSrc.includes(origin), `script-src must not contain removed badge origin ${origin} in ${rel}`);
    }
    assert.ok(
      scriptSrc.some((token) => /^'sha256-[A-Za-z0-9+/=]+'$/.test(token)),
      `script-src must include SHA-256 hash tokens for inline scripts in ${rel}`
    );

    const styleSrc = directives.get("style-src") || [];
    for (const origin of disallowedBadgeOrigins) {
      assert.ok(!styleSrc.includes(origin), `style-src must not contain removed badge origin ${origin} in ${rel}`);
    }

    for (const directiveName of ["style-src", "font-src"]) {
      const tokenSet = new Set(directives.get(directiveName) || []);
      assert.ok(!tokenSet.has("https:"), `${directiveName} must not contain wildcard https: in ${rel}`);
      const requiredOrigins = [
        "https://cdn.jsdelivr.net",
        "https://fonts.googleapis.com",
        "https://fonts.gstatic.com",
        ...(directiveName === "style-src" ? ["https://giscus.app"] : []),
      ];
      for (const origin of requiredOrigins) {
        assert.ok(tokenSet.has(origin), `${directiveName} missing ${origin} in ${rel}`);
      }
    }

    assert.deepEqual(directives.get("object-src"), ["'none'"], `object-src must be 'none' in ${rel}`);
    assert.deepEqual(directives.get("base-uri"), ["'self'"], `base-uri must be 'self' in ${rel}`);
    assert.deepEqual(directives.get("form-action"), ["'self'"], `form-action must be 'self' in ${rel}`);

    const inlineHandlers = findInlineEventHandlers(html);
    assert.deepEqual(inlineHandlers, [], `Inline event handler attribute(s) still present in ${rel}: ${inlineHandlers.join(", ")}`);

    assert.ok(!/<img\b[^>]*\bonerror=/i.test(html), `Inline <img onerror=...> attribute still present in ${rel}`);
    assert.ok(!/<link\b[^>]*\bonload=/i.test(html), `Inline <link onload=...> attribute still present in ${rel}`);
    assert.ok(!/<link\b[^>]*\bhref=["']?[^"'\s>]*fonts\.googleapis\.com/i.test(html), `Unintended Google Fonts <link> tag still present in ${rel}`);

    if (/^blog\/\d{4}\/[^/]+\/index\.html$/.test(rel)) {
      blogPostRoutes.push(`/${rel}`);
      assert.ok(!/\bid=(?:"giscus_thread"|'giscus_thread'|giscus_thread\b)/i.test(html), `Unexpected #giscus_thread container in blog post ${rel}`);
      assert.ok(!html.includes("https://giscus.app/client.js"), `Unexpected Giscus script tag in blog post ${rel}`);
    }
  }

  blogPostRoutes.sort();
  assert.ok(blogPostRoutes.length > 0, "Expected at least one built blog post HTML file under _site/blog/<year>/<slug>/index.html");

  console.log(`Static CSP HTML audit passed across ${htmlFiles.length} non-legacy pages (${blogPostRoutes.length} blog posts).`);
  return { htmlFiles, blogPostRoutes };
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(siteDir, urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!filePath.startsWith(siteDir) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function createMonitoredPage(context, baseUrl, giscusRequests, googleFontsRequests) {
  const page = await context.newPage();

  // Stub third-party network requests so the test is deterministic and works offline.
  await page.route("**/*", (route) => {
    const reqUrl = route.request().url();
    if (reqUrl.startsWith(baseUrl) || reqUrl.startsWith("data:")) {
      return route.continue();
    }
    if (reqUrl.includes("fonts.googleapis.com") || reqUrl.includes("fonts.gstatic.com")) {
      googleFontsRequests.push(reqUrl);
    }
    if (reqUrl.includes("giscus.app")) {
      giscusRequests.push(reqUrl);
    }
    return route.abort();
  });

  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push({
        violatedDirective: event.violatedDirective,
        effectiveDirective: event.effectiveDirective,
        blockedURI: event.blockedURI,
      });
    });
  });

  return page;
}

async function assertNoGoogleFontsLink(page, routeLabel) {
  const fontLinkCount = await page.evaluate(() => {
    return document.querySelectorAll('link[href*="fonts.googleapis.com"]').length;
  });
  assert.equal(fontLinkCount, 0, `Unexpected Google Fonts stylesheet link on ${routeLabel}`);
  const onloadCount = await page.evaluate(() => {
    return document.querySelectorAll("link[onload]").length;
  });
  assert.equal(onloadCount, 0, `Unexpected link[onload] on ${routeLabel}`);
}

async function verifyLiveBrowserEnforcement(blogPostRoutes) {
  const { server, baseUrl } = await startStaticServer();
  const launchOptions = { headless: true, args: ["--no-sandbox"] };
  if (fs.existsSync("/usr/bin/google-chrome")) {
    launchOptions.executablePath = "/usr/bin/google-chrome";
  }

  const browser = await chromium.launch(launchOptions);
  try {
    const context = await browser.newContext();
    const giscusRequests = [];
    const googleFontsRequests = [];

    // --- Home page (/index.html) ---
    const homePage = await createMonitoredPage(context, baseUrl, giscusRequests, googleFontsRequests);
    await homePage.goto(`${baseUrl}/index.html`, { waitUntil: "networkidle" });

    // 1. No CSP violations on normal page load.
    const initialViolations = await homePage.evaluate(() => window.__cspViolations);
    assert.deepEqual(initialViolations, [], `Unexpected CSP violations on /index.html load: ${JSON.stringify(initialViolations)}`);

    // 2. Disabled Google Fonts emits no stylesheet link or inline onload handler.
    await assertNoGoogleFontsLink(homePage, "/index.html");

    // 3. Inline hashed scripts executed properly: theme and alFolio runtime config initialized.
    const themeAttr = await homePage.evaluate(() => document.documentElement.getAttribute("data-theme"));
    assert.ok(themeAttr === "light" || themeAttr === "dark", `Expected data-theme to be initialized, got: ${themeAttr}`);

    const hasAlFolioConfig = await homePage.evaluate(() => Boolean(window.alFolio && typeof window.alFolio.compatBootstrap === "boolean"));
    assert.ok(hasAlFolioConfig, "Expected inline hashed script to initialize window.alFolio");

    // 4. Pagefind search modal integration works via assets/js/pagefind-modal.js with zero CSP violations.
    const hasPagefindScript = await homePage.evaluate(() => Boolean(document.querySelector('script[src*="pagefind-modal.js"]')));
    assert.ok(hasPagefindScript, "Expected assets/js/pagefind-modal.js script tag on /index.html");
    const searchToggle = homePage.locator("#search-toggle");
    assert.equal(await searchToggle.count(), 1, "Expected #search-toggle button on /index.html");
    await searchToggle.click();
    await homePage.waitForSelector("#pagefind-modal.is-open", { timeout: 5000 });
    await homePage.waitForSelector("#pagefind-modal-search .pagefind-ui__search-input, #pagefind-modal-search .pagefind-modal-status", {
      timeout: 5000,
    });
    const postSearchViolations = await homePage.evaluate(() => window.__cspViolations);
    assert.deepEqual(postSearchViolations, [], `Unexpected CSP violations when opening Pagefind modal: ${JSON.stringify(postSearchViolations)}`);
    await homePage.keyboard.press("Escape");
    const modalStillOpen = await homePage.evaluate(() => Boolean(document.querySelector("#pagefind-modal.is-open")));
    assert.equal(modalStillOpen, false, "Expected Escape to close #pagefind-modal");

    // 5. Responsive image fallback works without inline onerror.
    const imgFallbackOk = await homePage.evaluate(() => {
      const img = document.querySelector("img[data-responsive-fallback]");
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    assert.ok(imgFallbackOk, "Expected img[data-responsive-fallback] to load cleanly via external fallback listener");

    // 6. Injecting <base> must trigger a base-uri CSP violation and leave document.baseURI unchanged.
    const baseCheck = await homePage.evaluate(async () => {
      const beforeBase = document.baseURI;
      const baseEl = document.createElement("base");
      baseEl.setAttribute("href", "https://canary.invalid/alt-base/");
      document.head.appendChild(baseEl);
      await new Promise((r) => setTimeout(r, 100));
      return {
        beforeBase,
        afterBase: document.baseURI,
        violations: window.__cspViolations.slice(),
      };
    });
    assert.equal(baseCheck.afterBase, baseCheck.beforeBase, `document.baseURI was rewritten to ${baseCheck.afterBase}`);
    assert.ok(
      baseCheck.violations.some((v) => v.effectiveDirective === "base-uri" || v.violatedDirective.startsWith("base-uri")),
      `Expected base-uri securitypolicyviolation, got: ${JSON.stringify(baseCheck.violations)}`
    );

    // 7. Injecting an unhashed inline script must be blocked by script-src.
    const inlineScriptCheck = await homePage.evaluate(async () => {
      const beforeCount = window.__cspViolations.length;
      const scriptEl = document.createElement("script");
      scriptEl.textContent = "window.__cspCanary = true;";
      document.head.appendChild(scriptEl);
      await new Promise((r) => setTimeout(r, 100));
      return {
        canary: window.__cspCanary,
        newViolations: window.__cspViolations.slice(beforeCount),
      };
    });
    assert.equal(inlineScriptCheck.canary, undefined, "Unauthorized inline script executed despite hardened CSP");
    assert.ok(
      inlineScriptCheck.newViolations.some((v) => v.effectiveDirective.startsWith("script-src") || v.violatedDirective.startsWith("script-src")),
      `Expected script-src securitypolicyviolation, got: ${JSON.stringify(inlineScriptCheck.newViolations)}`
    );
    await homePage.close();

    // --- Blog post route ---
    const blogPostRoute = blogPostRoutes[0];
    const postPage = await createMonitoredPage(context, baseUrl, giscusRequests, googleFontsRequests);
    await postPage.goto(`${baseUrl}${blogPostRoute}`, { waitUntil: "networkidle" });

    const postViolations = await postPage.evaluate(() => window.__cspViolations);
    assert.deepEqual(postViolations, [], `Unexpected CSP violations on ${blogPostRoute}: ${JSON.stringify(postViolations)}`);

    await assertNoGoogleFontsLink(postPage, blogPostRoute);
    assert.deepEqual(googleFontsRequests, [], `Unexpected network request(s) to Google Fonts: ${JSON.stringify(googleFontsRequests)}`);

    const postThemeAttr = await postPage.evaluate(() => document.documentElement.getAttribute("data-theme"));
    assert.ok(postThemeAttr === "light" || postThemeAttr === "dark", `Expected data-theme on ${blogPostRoute}, got: ${postThemeAttr}`);

    const giscusDomState = await postPage.evaluate(() => ({
      hasThread: Boolean(document.getElementById("giscus_thread")),
      hasScript: Boolean(document.querySelector('script[src*="giscus.app"]')),
    }));
    assert.equal(giscusDomState.hasThread, false, `Unexpected #giscus_thread element on ${blogPostRoute}`);
    assert.equal(giscusDomState.hasScript, false, `Unexpected giscus.app script element on ${blogPostRoute}`);
    assert.deepEqual(giscusRequests, [], `Unexpected network request(s) to giscus.app: ${JSON.stringify(giscusRequests)}`);
    await postPage.close();

    console.log(`Live headless Chromium CSP enforcement checks passed on /index.html and ${blogPostRoute}.`);
  } finally {
    await browser.close();
    server.close();
  }
}

(async () => {
  const { blogPostRoutes } = auditBuiltHtml();
  await verifyLiveBrowserEnforcement(blogPostRoutes);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
