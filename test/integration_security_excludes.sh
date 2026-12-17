#!/usr/bin/env bash
set -euo pipefail

# Regression guard for excluded internal manifests, RenderCV configs, and
# hardened legacy HTML pages in the built `_site/` output.

tmp_dir="$(mktemp -d)"
cleanup() {
  rm -rf "${tmp_dir}"
}
trap cleanup EXIT

site="${tmp_dir}/site"
override_file="${tmp_dir}/im-off.yml"

# Disable ImageMagick responsive-image generation to keep the test fast.
cat >"${override_file}" <<'YAML'
imagemagick:
  enabled: false
YAML

bundle exec jekyll build --config "_config.yml,${override_file}" -d "${site}" >/dev/null

# 1. Excluded internal manifests, RenderCV configs, and unused legacy templates
#    must NOT be present in the built site.
excluded_paths=(
  "assets/proof/MANIFEST.tsv"
  "assets/rendercv/design.yaml"
  "assets/rendercv/locale.yaml"
  "assets/rendercv/settings.yaml"
  "legacy/blog-single.html"
  "legacy/index1.html"
)

for rel_path in "${excluded_paths[@]}"; do
  if [ -e "${site}/${rel_path}" ]; then
    echo "FAIL: excluded path was published to _site: ${rel_path}" >&2
    exit 1
  fi
done

# 2. Retained legacy entry point and portfolio images must still be published.
required_paths=(
  "legacy/index.html"
  "legacy/img/portfolio/ACM-2.png"
  "assets/rendercv/rendercv_output"
)

for rel_path in "${required_paths[@]}"; do
  if [ ! -e "${site}/${rel_path}" ]; then
    echo "FAIL: required path missing from _site: ${rel_path}" >&2
    exit 1
  fi
done

# 3. Every published legacy/*.html file must include a Content-Security-Policy
#    meta tag and rel="noopener noreferrer" on all target="_blank" anchors.
python3 - "${site}" <<'PY'
import functools
import http.server
import pathlib
import socketserver
import sys
import threading
import urllib.error
import urllib.request
from html.parser import HTMLParser

site_dir = pathlib.Path(sys.argv[1])
legacy_html_files = sorted(site_dir.glob("legacy/**/*.html"))
assert legacy_html_files, "Expected at least one published legacy HTML file"


class SecurityAuditParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.has_csp = False
        self.bad_blank_links = []

    def handle_starttag(self, tag, attrs):
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        if tag.lower() == "meta":
            if attr_map.get("http-equiv", "").lower() == "content-security-policy" and attr_map.get("content", "").strip():
                self.has_csp = True
        elif tag.lower() == "a":
            if attr_map.get("target", "").lower() == "_blank":
                rel_tokens = {tok.lower() for tok in attr_map.get("rel", "").split()}
                if not {"noopener", "noreferrer"}.issubset(rel_tokens):
                    self.bad_blank_links.append((attr_map.get("href", ""), attr_map.get("rel", "")))


for html_path in legacy_html_files:
    parser = SecurityAuditParser()
    parser.feed(html_path.read_text(encoding="utf-8", errors="replace"))
    rel = html_path.relative_to(site_dir)
    assert parser.has_csp, f"{rel} is missing a Content-Security-Policy meta tag"
    assert not parser.bad_blank_links, (
        f"{rel} has target='_blank' anchors missing rel='noopener noreferrer': {parser.bad_blank_links}"
    )


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


handler = functools.partial(QuietHandler, directory=str(site_dir))
with socketserver.TCPServer(("127.0.0.1", 0), handler) as httpd:
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    try:
        def fetch(path):
            url = f"http://127.0.0.1:{port}{path}"
            try:
                with urllib.request.urlopen(url) as resp:
                    return resp.status, dict(resp.headers), resp.read().decode("utf-8", errors="replace")
            except urllib.error.HTTPError as exc:
                return exc.code, dict(exc.headers), exc.read().decode("utf-8", errors="replace")

        for blocked in (
            "/assets/proof/MANIFEST.tsv",
            "/assets/rendercv/design.yaml",
            "/assets/rendercv/locale.yaml",
            "/assets/rendercv/settings.yaml",
            "/legacy/blog-single.html",
            "/legacy/index1.html",
        ):
            status, _, _ = fetch(blocked)
            assert status == 404, f"Expected 404 for {blocked}, got {status}"

        status, _, body = fetch("/legacy/")
        assert status == 200, f"Expected 200 for /legacy/, got {status}"
        assert "Content-Security-Policy" in body, "/legacy/ response missing Content-Security-Policy"
        assert "noopener noreferrer" in body, "/legacy/ response missing rel='noopener noreferrer'"

        img_status, _, _ = fetch("/legacy/img/portfolio/ACM-2.png")
        assert img_status == 200, f"Expected 200 for /legacy/img/portfolio/ACM-2.png, got {img_status}"
    finally:
        httpd.shutdown()
PY

echo "security exclude & legacy HTML hardening integration checks passed"
