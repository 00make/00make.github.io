const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const repoRoot = path.resolve(__dirname, "..");
const siteDir = path.resolve(repoRoot, "_site");
const siteDirPrefix = `${siteDir}${path.sep}`;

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

function ensureSiteBuilt() {
  if (process.env.SKIP_BUILD === "1") {
    assert.ok(fs.existsSync(path.join(siteDir, "awards", "index.html")), `_site/awards/index.html not found at ${siteDir}. Run jekyll build first.`);
    return;
  }

  console.log("Building site with bundle exec jekyll build...");
  execFileSync("bundle", ["exec", "jekyll", "build"], {
    cwd: repoRoot,
    env: {
      ...process.env,
      LANG: process.env.LANG || "C.UTF-8",
      LC_ALL: process.env.LC_ALL || "C.UTF-8",
    },
    stdio: "inherit",
  });
}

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
      const relativePath = urlPath.replace(/^\/+/, "") || "index.html";
      let filePath = path.resolve(siteDir, relativePath);
      if (!filePath.startsWith(siteDirPrefix)) {
        res.writeHead(403, { "Content-Type": "text/plain" });
        res.end("Forbidden");
        return;
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!filePath.startsWith(siteDirPrefix) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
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

async function getPerformanceMetrics(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  const map = {};
  for (const m of metrics) {
    map[m.name] = m.value;
  }
  return map;
}

async function waitFrames(page, count = 2) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let remaining = n;
        function tick() {
          remaining -= 1;
          if (remaining <= 0) {
            resolve();
          } else {
            requestAnimationFrame(tick);
          }
        }
        requestAnimationFrame(tick);
      }),
    count
  );
}

async function runTests() {
  ensureSiteBuilt();

  const { server, baseUrl } = await startStaticServer();
  const launchOptions = { headless: true, args: ["--no-sandbox"] };
  if (fs.existsSync("/usr/bin/google-chrome")) {
    launchOptions.executablePath = "/usr/bin/google-chrome";
  }

  const browser = await chromium.launch(launchOptions);
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    await page.route("**/*", (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith(baseUrl) || reqUrl.startsWith("data:")) {
        return route.continue();
      }
      return route.abort();
    });

    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");

    await page.goto(`${baseUrl}/awards/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-section-jump-bar] a.section-jump-bar__pill");
    await waitFrames(page, 3);

    // 1. Verify initial active state.
    const initialState = await page.evaluate(() => {
      const pills = Array.from(document.querySelectorAll("[data-section-jump-bar] a.section-jump-bar__pill"));
      const activePills = pills.filter((p) => p.classList.contains("is-active"));
      const ariaCurrentPills = pills.filter((p) => p.getAttribute("aria-current") === "location");
      return {
        pillCount: pills.length,
        firstHref: pills[0] ? pills[0].getAttribute("href") : null,
        activeHrefs: activePills.map((p) => p.getAttribute("href")),
        ariaCurrentHrefs: ariaCurrentPills.map((p) => p.getAttribute("href")),
      };
    });
    assert.ok(initialState.pillCount >= 4, `Expected at least 4 jump bar pills on /awards/, got ${initialState.pillCount}`);
    assert.deepEqual(initialState.activeHrefs, [initialState.firstHref], "First pill should be active initially");
    assert.deepEqual(initialState.ariaCurrentHrefs, [initialState.firstHref], "First pill should have aria-current=location initially");

    // Install MutationObserver on the jump bar.
    await page.evaluate(() => {
      window.__jumpBarMutations = [];
      const nav = document.querySelector("[data-section-jump-bar]");
      const observer = new MutationObserver((records) => {
        for (const rec of records) {
          if (rec.attributeName === "class" || rec.attributeName === "aria-current") {
            window.__jumpBarMutations.push({
              href: rec.target.getAttribute("href"),
              attr: rec.attributeName,
              hasActive: rec.target.classList.contains("is-active"),
              ariaCurrent: rec.target.getAttribute("aria-current"),
            });
          }
        }
      });
      observer.observe(nav, { subtree: true, attributes: true, attributeFilter: ["class", "aria-current"] });
    });

    // 2. Scroll within the first section across multiple frames: expect ZERO mutations.
    const sectionPositions = await page.evaluate(() => {
      const nav = document.querySelector("[data-section-jump-bar]");
      const navbar = document.getElementById("navbar");
      const navH = navbar ? navbar.getBoundingClientRect().height : 56;
      const barH = nav.getBoundingClientRect().height || 48;
      const threshold = navH + barH + 28;
      const pills = Array.from(nav.querySelectorAll('a[href^="#"]'));
      return pills
        .map((pill) => {
          const id = decodeURIComponent(pill.getAttribute("href").slice(1));
          const el = document.getElementById(id);
          if (!el) return null;
          const absTop = Math.round(el.getBoundingClientRect().top + window.scrollY);
          return { id, href: pill.getAttribute("href"), absTop, threshold };
        })
        .filter(Boolean);
    });

    assert.ok(sectionPositions.length >= 4, "Expected at least 4 target sections on /awards/");
    const secondSectionTriggerY = Math.max(0, sectionPositions[1].absTop - sectionPositions[1].threshold);
    assert.ok(secondSectionTriggerY > 200, `Expected enough scroll room inside first section, got ${secondSectionTriggerY}px`);

    await page.evaluate(async (maxWithinFirst) => {
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        window.scrollTo(0, Math.round((maxWithinFirst * i) / steps));
        await new Promise((r) => requestAnimationFrame(r));
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }, secondSectionTriggerY - 80);

    const withinSectionMutations = await page.evaluate(() => window.__jumpBarMutations.slice());
    assert.deepEqual(
      withinSectionMutations,
      [],
      `Expected zero class/aria-current mutations while scrolling within the same section, got: ${JSON.stringify(withinSectionMutations)}`
    );

    // 3. Cross from section 0 into section 1: expect single-pill transition (only old & new pill mutated).
    await page.evaluate(() => {
      window.__jumpBarMutations = [];
    });

    const intoSecondY = secondSectionTriggerY + 120;
    await page.evaluate(async (targetY) => {
      window.scrollTo(0, targetY);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }, intoSecondY);

    const crossingResult = await page.evaluate(() => {
      const pills = Array.from(document.querySelectorAll("[data-section-jump-bar] a.section-jump-bar__pill"));
      return {
        mutations: window.__jumpBarMutations.slice(),
        activeHrefs: pills.filter((p) => p.classList.contains("is-active")).map((p) => p.getAttribute("href")),
        ariaCurrentHrefs: pills.filter((p) => p.getAttribute("aria-current") === "location").map((p) => p.getAttribute("href")),
      };
    });

    assert.deepEqual(crossingResult.activeHrefs, [sectionPositions[1].href], "Second pill should become active after crossing into section 2");
    assert.deepEqual(crossingResult.ariaCurrentHrefs, [sectionPositions[1].href], "Second pill should receive aria-current=location");

    const mutatedHrefs = Array.from(new Set(crossingResult.mutations.map((m) => m.href))).sort();
    const expectedMutatedHrefs = [sectionPositions[0].href, sectionPositions[1].href].sort();
    assert.deepEqual(
      mutatedHrefs,
      expectedMutatedHrefs,
      `Expected only old and new pills to mutate when crossing sections, got: ${JSON.stringify(mutatedHrefs)}`
    );
    assert.equal(
      crossingResult.mutations.length,
      4,
      `Expected exactly 4 attribute mutations (class + aria-current on old and new pill), got ${crossingResult.mutations.length}`
    );

    // 4. Continuous scroll across entire /awards/ page + DevTools layout metrics.
    await page.evaluate(async () => {
      window.scrollTo(0, 0);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      window.__jumpBarMutations = [];
    });

    const beforeMetrics = await getPerformanceMetrics(cdp);
    await page.evaluate(async () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const steps = 120;
      for (let i = 1; i <= steps; i++) {
        window.scrollTo(0, Math.round((maxScroll * i) / steps));
        await new Promise((r) => requestAnimationFrame(r));
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    const afterMetrics = await getPerformanceMetrics(cdp);

    const fullScrollResult = await page.evaluate(() => {
      const pills = Array.from(document.querySelectorAll("[data-section-jump-bar] a.section-jump-bar__pill"));
      return {
        mutationCount: window.__jumpBarMutations.length,
        activeHrefs: pills.filter((p) => p.classList.contains("is-active")).map((p) => p.getAttribute("href")),
        ariaCurrentHrefs: pills.filter((p) => p.getAttribute("aria-current") === "location").map((p) => p.getAttribute("href")),
      };
    });

    const lastHref = sectionPositions[sectionPositions.length - 1].href;
    assert.deepEqual(fullScrollResult.activeHrefs, [lastHref], "Bottom-of-page scroll should activate the last pill");
    assert.deepEqual(fullScrollResult.ariaCurrentHrefs, [lastHref], "Bottom-of-page scroll should set aria-current on the last pill");

    const maxExpectedMutations = (sectionPositions.length - 1) * 4;
    assert.ok(
      fullScrollResult.mutationCount <= maxExpectedMutations,
      `Expected at most ${maxExpectedMutations} mutations across full scroll of ${sectionPositions.length} sections, got ${fullScrollResult.mutationCount}`
    );

    const layoutCountDelta = afterMetrics.LayoutCount - beforeMetrics.LayoutCount;
    const layoutDurationMs = (afterMetrics.LayoutDuration - beforeMetrics.LayoutDuration) * 1000;

    // 5. Clicking a pill updates active state and prevents duplicate mutations on the next scroll frame.
    await page.evaluate(async () => {
      window.scrollTo(0, 0);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      window.__jumpBarMutations = [];
    });

    const clickTarget = sectionPositions[2];
    await page.click(`[data-section-jump-bar] a[href="${clickTarget.href}"]`);
    await waitFrames(page, 3);

    const clickState = await page.evaluate(() => {
      const pills = Array.from(document.querySelectorAll("[data-section-jump-bar] a.section-jump-bar__pill"));
      return {
        activeHrefs: pills.filter((p) => p.classList.contains("is-active")).map((p) => p.getAttribute("href")),
        ariaCurrentHrefs: pills.filter((p) => p.getAttribute("aria-current") === "location").map((p) => p.getAttribute("href")),
      };
    });
    assert.deepEqual(clickState.activeHrefs, [clickTarget.href], `Clicking ${clickTarget.href} should activate that pill`);
    assert.deepEqual(clickState.ariaCurrentHrefs, [clickTarget.href], `Clicking ${clickTarget.href} should set aria-current on that pill`);

    // 6. Hash navigation on a fresh page load activates the target pill cleanly.
    const hashTarget = sectionPositions[3];
    const hashPage = await context.newPage();
    try {
      await hashPage.route("**/*", (route) => {
        const reqUrl = route.request().url();
        if (reqUrl.startsWith(baseUrl) || reqUrl.startsWith("data:")) {
          return route.continue();
        }
        return route.abort();
      });
      await hashPage.goto(`${baseUrl}/awards/${hashTarget.href}`, { waitUntil: "domcontentloaded" });
      await hashPage.waitForSelector("[data-section-jump-bar] a.section-jump-bar__pill");
      await waitFrames(hashPage, 3);

      const hashState = await hashPage.evaluate(() => {
        const pills = Array.from(document.querySelectorAll("[data-section-jump-bar] a.section-jump-bar__pill"));
        return {
          activeHrefs: pills.filter((p) => p.classList.contains("is-active")).map((p) => p.getAttribute("href")),
          ariaCurrentHrefs: pills.filter((p) => p.getAttribute("aria-current") === "location").map((p) => p.getAttribute("href")),
        };
      });
      assert.deepEqual(hashState.activeHrefs, [hashTarget.href], `Hash navigation to ${hashTarget.href} should activate that pill`);
      assert.deepEqual(hashState.ariaCurrentHrefs, [hashTarget.href], `Hash navigation to ${hashTarget.href} should set aria-current on that pill`);
    } finally {
      await hashPage.close();
    }

    console.log(
      `Section jump bar regression checks passed (full scroll: ${fullScrollResult.mutationCount} mutations, LayoutCount delta: ${layoutCountDelta}, LayoutDuration: ${layoutDurationMs.toFixed(3)}ms).`
    );
  } finally {
    await browser.close();
    server.close();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
