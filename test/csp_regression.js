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

function auditBuiltHtml() {
  assert.ok(fs.existsSync(siteDir), `_site directory not found at ${siteDir}. Run jekyll build first.`);
  const htmlFiles = walkNonLegacyHtml(siteDir);
  assert.ok(htmlFiles.length > 0, "Expected at least one built HTML file in _site/");

  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, "utf8");
    const rel = path.relative(siteDir, file);
    const metaMatch = html.match(/<meta\b[^>]*\bhttp-equiv=["']?Content-Security-Policy["']?[^>]*\bcontent=(?:"([^"]*)"|'([^']*)')/i);
    assert.ok(metaMatch, `Missing CSP meta tag in ${rel}`);

    const directives = parseCsp(metaMatch[1] ?? metaMatch[2]);

    const scriptSrc = directives.get("script-src") || [];
    assert.ok(!scriptSrc.includes("'unsafe-inline'"), `script-src must not contain 'unsafe-inline' in ${rel}`);
    assert.ok(!scriptSrc.includes("'unsafe-eval'"), `script-src must not contain 'unsafe-eval' in ${rel}`);
    assert.ok(!scriptSrc.includes("'unsafe-hashes'"), `script-src must not contain 'unsafe-hashes' in ${rel}`);
    assert.ok(!scriptSrc.includes("https:"), `script-src must not contain wildcard https: in ${rel}`);
    for (const origin of [
      "'self'",
      "https://cdn.jsdelivr.net",
      "https://badge.dimensions.ai",
      "https://d1bxh8uas1mnw7.cloudfront.net",
      "https://giscus.app",
    ]) {
      assert.ok(scriptSrc.includes(origin), `script-src missing ${origin} in ${rel}`);
    }
    assert.ok(
      scriptSrc.some((token) => /^'sha256-[A-Za-z0-9+/=]+'$/.test(token)),
      `script-src must include SHA-256 hash tokens for inline scripts in ${rel}`
    );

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

    assert.ok(!/<img\b[^>]*\bonerror=/i.test(html), `Inline <img onerror=...> attribute still present in ${rel}`);
  }

  console.log(`Static CSP HTML audit passed across ${htmlFiles.length} non-legacy pages.`);
}

function findBuiltBlogPostPath() {
  const blogDir = path.join(siteDir, "blog");
  assert.ok(fs.existsSync(blogDir), `Expected built blog directory at ${blogDir}`);
  const yearDirs = fs
    .readdirSync(blogDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d{4}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .reverse();

  for (const year of yearDirs) {
    const yearPath = path.join(blogDir, year);
    const postDirs = fs
      .readdirSync(yearPath, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    for (const slug of postDirs) {
      if (fs.existsSync(path.join(yearPath, slug, "index.html"))) {
        return `/blog/${year}/${slug}/`;
      }
    }
  }

  assert.fail(`Could not find any built blog post under ${blogDir}`);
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

async function verifyLiveBrowserEnforcement() {
  const { server, baseUrl } = await startStaticServer();
  const launchOptions = { headless: true, args: ["--no-sandbox"] };
  if (fs.existsSync("/usr/bin/google-chrome")) {
    launchOptions.executablePath = "/usr/bin/google-chrome";
  }

  const browser = await chromium.launch(launchOptions);
  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    // Stub third-party network requests so the test is deterministic and works offline.
    await page.route("**/*", (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith(baseUrl) || reqUrl.startsWith("data:")) {
        return route.continue();
      }
      return route.abort();
    });

    const violations = [];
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

    await page.goto(`${baseUrl}/index.html`, { waitUntil: "networkidle" });

    // 1. No CSP violations on normal page load.
    const initialViolations = await page.evaluate(() => window.__cspViolations);
    assert.deepEqual(initialViolations, [], `Unexpected CSP violations on load: ${JSON.stringify(initialViolations)}`);

    // 2. Inline hashed scripts executed properly: theme initialized (and ninja-keys populated when enabled).
    const themeAttr = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    assert.ok(themeAttr === "light" || themeAttr === "dark", `Expected data-theme to be initialized, got: ${themeAttr}`);

    const hasNinjaKeys = await page.evaluate(() => Boolean(document.querySelector("ninja-keys")));
    if (hasNinjaKeys) {
      const ninjaCount = await page.evaluate(() => {
        const el = document.querySelector("ninja-keys");
        return el && Array.isArray(el.data) ? el.data.length : 0;
      });
      assert.ok(ninjaCount > 0, `Expected ninja-keys data to be populated, got ${ninjaCount}`);
    }

    // 3. Responsive image fallback works without inline onerror.
    const imgFallbackOk = await page.evaluate(() => {
      const img = document.querySelector("img[data-responsive-fallback]");
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    assert.ok(imgFallbackOk, "Expected img[data-responsive-fallback] to load cleanly via external fallback listener");

    // 4. Injecting <base> must trigger a base-uri CSP violation and leave document.baseURI unchanged.
    const baseCheck = await page.evaluate(async () => {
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

    // 5. Injecting an unhashed inline script must be blocked by script-src.
    const inlineScriptCheck = await page.evaluate(async () => {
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

    // 6. Built blog post under /blog/ must load with zero CSP violations.
    const blogPostPath = findBuiltBlogPostPath();
    await page.goto(`${baseUrl}${blogPostPath}`, { waitUntil: "networkidle" });
    const postViolations = await page.evaluate(() => window.__cspViolations);
    assert.deepEqual(postViolations, [], `Unexpected CSP violations on blog post ${blogPostPath}: ${JSON.stringify(postViolations)}`);

    violations.push(...inlineScriptCheck.newViolations);
    console.log(`Live headless Chromium CSP enforcement checks passed (/index.html and ${blogPostPath}).`);
  } finally {
    await browser.close();
    server.close();
  }
}

(async () => {
  auditBuiltHtml();
  await verifyLiveBrowserEnforcement();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
