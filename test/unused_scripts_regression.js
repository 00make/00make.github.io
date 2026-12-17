const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const siteDir = path.join(repoRoot, "_site");

const FORBIDDEN_SCRIPTS = [
  "tex-mml-chtml.js",
  "mathjax-setup.js",
  "badge.dimensions.ai/badge.js",
  "d1bxh8uas1mnw7.cloudfront.net/assets/embed.js",
  "masonry.pkgd.min.js",
  "imagesloaded.pkgd.min.js",
  "masonry.js",
  "medium-zoom.min.js",
  "al_img_tools/js/zoom.js",
];

function walkActiveHtml(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (fullPath === path.join(siteDir, "legacy")) continue;
      results.push(...walkActiveHtml(fullPath));
    } else if (entry.name.endsWith(".html")) {
      results.push(fullPath);
    }
  }
  return results;
}

function buildSiteIfNeeded() {
  const forceBuild = process.argv.includes("--build");
  const skipBuild = process.argv.includes("--no-build");
  if (!skipBuild && (forceBuild || !fs.existsSync(siteDir))) {
    execFileSync("bundle", ["exec", "jekyll", "build"], {
      cwd: repoRoot,
      stdio: "inherit",
    });
  }
}

function auditUnusedScripts() {
  buildSiteIfNeeded();
  assert.ok(fs.existsSync(siteDir), `_site directory not found at ${siteDir}. Run bundle exec jekyll build first.`);

  const htmlFiles = walkActiveHtml(siteDir);
  assert.ok(htmlFiles.length > 0, "Expected at least one active built HTML file in _site/");

  const violations = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, "utf8");
    const rel = path.relative(siteDir, file);
    for (const forbidden of FORBIDDEN_SCRIPTS) {
      if (html.includes(forbidden)) {
        violations.push(`${rel}: references forbidden unused script "${forbidden}"`);
      }
    }
  }

  assert.deepEqual(violations, [], `Found unused global script references in built HTML:\n${violations.join("\n")}`);
  console.log(`Unused scripts regression audit passed across ${htmlFiles.length} active HTML pages (0 forbidden script references).`);
}

auditUnusedScripts();
