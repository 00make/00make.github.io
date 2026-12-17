const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const repoRoot = path.resolve(__dirname, "..");
const siteDir = path.resolve(repoRoot, "_site");
const siteDirWithSep = siteDir.endsWith(path.sep) ? siteDir : siteDir + path.sep;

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
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let urlPath;
      try {
        urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      } catch {
        res.writeHead(400, { "Content-Type": "text/plain" });
        res.end("Bad request");
        return;
      }
      const relativePath = path
        .normalize(urlPath)
        .replace(/^(\.\.(\/|\\|$))+/, "")
        .replace(/^[/\\]+/, "");
      let filePath = path.resolve(siteDir, relativePath || "index.html");
      if (!filePath.startsWith(siteDirWithSep)) {
        res.writeHead(403, { "Content-Type": "text/plain" });
        res.end("Forbidden");
        return;
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.resolve(filePath, "index.html");
      }
      if (!filePath.startsWith(siteDirWithSep) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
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

async function verifyProjectsResponsiveFallback() {
  assert.ok(fs.existsSync(siteDir), `_site directory not found at ${siteDir}. Run jekyll build first.`);

  // Static check: CSP rewriting left no inline <img onerror=...> on /projects/ or /index.html.
  for (const rel of ["index.html", path.join("projects", "index.html")]) {
    const html = fs.readFileSync(path.join(siteDir, rel), "utf8");
    assert.ok(!/<img\b[^>]*\bonerror=/i.test(html), `Inline <img onerror=...> attribute still present in ${rel}`);
  }

  const { server, baseUrl } = await startStaticServer();
  const launchOptions = { headless: true, args: ["--no-sandbox"] };
  if (fs.existsSync("/usr/bin/google-chrome")) {
    launchOptions.executablePath = "/usr/bin/google-chrome";
  }

  const browser = await chromium.launch(launchOptions);
  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.route("**/*", (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith(baseUrl) || reqUrl.startsWith("data:")) {
        return route.continue();
      }
      return route.abort();
    });

    const notFoundPaths = [];
    page.on("response", (res) => {
      if (res.url().startsWith(baseUrl) && res.status() === 404) {
        notFoundPaths.push(new URL(res.url()).pathname);
      }
    });

    await page.goto(`${baseUrl}/projects/`, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll(".projects .card img"));
      for (const img of imgs) {
        img.loading = "eager";
        img.scrollIntoView();
      }
      window.scrollTo(0, 0);
      await Promise.race([
        Promise.all(
          imgs.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise((resolve) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", resolve, { once: true });
            });
          })
        ),
        new Promise((resolve) => setTimeout(resolve, 10000)),
      ]);
    });

    // 1. Zero HTTP 404 responses on /projects/.
    assert.deepEqual(notFoundPaths, [], `Unexpected HTTP 404 responses on /projects/: ${JSON.stringify(notFoundPaths)}`);

    // 2. Every project card <img> loads with naturalWidth > 0 and uses WebP with responsive fallback.
    const cards = await page.evaluate(() => {
      return Array.from(document.querySelectorAll(".projects .card")).map((card) => {
        const img = card.querySelector("img");
        const picture = img ? img.closest("picture") : null;
        return {
          src: img ? img.getAttribute("src") : null,
          currentSrc: img ? img.currentSrc : null,
          complete: img ? img.complete : false,
          naturalWidth: img ? img.naturalWidth : 0,
          hasFallbackAttr: img ? img.hasAttribute("data-responsive-fallback") : false,
          sourceCount: picture ? picture.querySelectorAll(".responsive-img-srcset").length : 0,
        };
      });
    });

    assert.ok(cards.length > 1, `Expected multiple project cards on /projects/, got ${cards.length}`);
    for (const card of cards) {
      assert.ok(card.complete && card.naturalWidth > 0, `Project card image failed to load: ${JSON.stringify(card)}`);
      assert.ok(card.hasFallbackAttr, `Project card missing data-responsive-fallback: ${JSON.stringify(card)}`);
      assert.ok(card.sourceCount > 0, `Project card missing .responsive-img-srcset: ${JSON.stringify(card)}`);
      assert.ok(card.currentSrc && card.currentSrc.endsWith(".webp"), `Expected WebP currentSrc for project card: ${JSON.stringify(card)}`);
    }

    // 3. Synthetic error on one img[data-responsive-fallback] strips .responsive-img-srcset only from its own <picture>.
    const sourceCountsAfterError = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll(".projects .card img[data-responsive-fallback]"));
      imgs[0].dispatchEvent(new Event("error"));
      return imgs.map((img) => {
        const picture = img.closest("picture");
        return picture ? picture.querySelectorAll(".responsive-img-srcset").length : -1;
      });
    });

    assert.equal(sourceCountsAfterError[0], 0, "Expected synthetic error to remove .responsive-img-srcset from failing <picture>");
    for (let i = 1; i < sourceCountsAfterError.length; i++) {
      assert.ok(sourceCountsAfterError[i] > 0, `Expected healthy <picture> #${i} to retain .responsive-img-srcset after synthetic error on card #0`);
    }

    // 4. Verify /index.html img[data-responsive-fallback] still loads cleanly.
    await page.goto(`${baseUrl}/index.html`, { waitUntil: "networkidle" });
    const homeFallbackOk = await page.evaluate(() => {
      const img = document.querySelector("img[data-responsive-fallback]");
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    assert.ok(homeFallbackOk, "Expected img[data-responsive-fallback] on /index.html to load cleanly");

    console.log(`Projects responsive fallback regression passed (${cards.length} WebP cards, 0 404s, scoped fallback verified).`);
  } finally {
    await browser.close();
    server.close();
  }
}

verifyProjectsResponsiveFallback().catch((err) => {
  console.error(err);
  process.exit(1);
});
