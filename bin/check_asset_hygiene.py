#!/usr/bin/env python3
"""Check static asset hygiene across assets/ and legacy/.

Fails (exit 1) when either:
  1. Any non-allowlisted file in assets/ or legacy/ is unreferenced by the
     built site (_site/) and active source files (including transitive refs
     from legacy/index.html, CSS url(...), JS, and percent-encoded CJK paths).
  2. Any two files across assets/ and legacy/ are byte-identical (same SHA-256).

Usage:
  python3 bin/check_asset_hygiene.py --site _site
  python3 bin/check_asset_hygiene.py --site /path/to/_site --allowlist .github/asset-hygiene-allowlist.txt
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import html
import json
import os
import re
import sys
import urllib.parse
from collections import defaultdict, deque

ASSET_DIRS = ("assets", "legacy")
SOURCE_DIRS = (
    "_pages",
    "_posts",
    "_projects",
    "_news",
    "_data",
    "_includes",
    "_layouts",
    "_sass",
    "_bibliography",
)
TEXT_EXTS = (".html", ".css", ".js", ".json")
IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".gif", ".tiff", ".JPG", ".JPEG", ".PNG")

ATTR_PAT = re.compile(
    r'(?:href|src|data-src|content|poster)\s*=\s*["\']([^"\']+)["\']', re.I
)
SRCSET_PAT = re.compile(r'srcset\s*=\s*["\']([^"\']+)["\']', re.I)
CSS_URL_PAT = re.compile(r'url\(\s*["\']?([^"\')\s]+)["\']?\s*\)', re.I)
QUOTED_PATH_PAT = re.compile(r'["\'](/?(?:assets|legacy)/[^"\']+)["\']')
MD_LINK_PAT = re.compile(r'\]\((/?(?:assets|legacy)/[^)]+)\)')
UNQUOTED_PATH_PAT = re.compile(r'/?(?:assets|legacy)/[^\s"\'<>()\\;,]+')
WEBP_VARIANT_PAT = re.compile(r"^(assets/img/.+)-(?:480|800|1400)\.webp$")


def load_config_excludes(repo: str) -> set[str]:
    """Parse top-level exclude entries from _config.yml without PyYAML."""
    cfg_path = os.path.join(repo, "_config.yml")
    excludes: set[str] = set()
    if not os.path.isfile(cfg_path):
        return excludes
    in_exclude = False
    with open(cfg_path, encoding="utf-8", errors="ignore") as f:
        for raw_line in f:
            stripped = raw_line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            if not raw_line[0].isspace():
                in_exclude = stripped.startswith("exclude:")
                continue
            if in_exclude and stripped.startswith("- "):
                item = stripped[2:].split("#", 1)[0].strip().strip("\"'")
                if item:
                    excludes.add(item.rstrip("/"))
    return excludes


def load_allowlist(path: str) -> list[str]:
    """Load allowlist patterns (exact paths or fnmatch globs)."""
    patterns: list[str] = []
    if not path or not os.path.isfile(path):
        return patterns
    with open(path, encoding="utf-8") as f:
        for line in f:
            entry = line.split("#", 1)[0].strip()
            if entry:
                patterns.append(entry)
    return patterns


def is_allowlisted(rel_path: str, patterns: list[str]) -> bool:
    for pat in patterns:
        if rel_path == pat or fnmatch.fnmatch(rel_path, pat):
            return True
    return False


def collect_asset_files(repo: str) -> set[str]:
    files_set: set[str] = set()
    for top in ASSET_DIRS:
        base = os.path.join(repo, top)
        if not os.path.isdir(base):
            continue
        for root, _dirs, files in os.walk(base):
            for fn in files:
                rel = os.path.relpath(os.path.join(root, fn), repo)
                files_set.add(rel.replace(os.sep, "/"))
    return files_set


def resolve_ref(base_rel: str, raw_url: str, all_files: set[str]) -> str | None:
    if not raw_url:
        return None
    u = html.unescape(raw_url.strip())
    if u.startswith(
        ("http://", "https://", "mailto:", "tel:", "data:", "javascript:", "#", "//")
    ):
        return None
    u = u.split("#", 1)[0].split("?", 1)[0]
    if not u:
        return None
    # Decode percent-encoded CJK filenames before checking existence
    u = urllib.parse.unquote(u)
    if u.startswith("/"):
        cand = os.path.normpath(u.lstrip("/"))
    elif u.startswith(("assets/", "legacy/")):
        cand = os.path.normpath(u)
    else:
        cand = os.path.normpath(os.path.join(os.path.dirname(base_rel), u))
    cand = cand.replace(os.sep, "/")
    if cand in all_files:
        return cand
    index_cand = cand.rstrip("/") + "/index.html"
    if index_cand in all_files:
        return index_cand
    # Map jekyll-imagemagick responsive WebP outputs back to source image
    m = WEBP_VARIANT_PAT.match(cand)
    if m:
        stem = m.group(1)
        for ext in IMAGE_EXTS:
            if stem + ext in all_files:
                return stem + ext
    return None


def extract_refs(base_rel: str, text: str, all_files: set[str]) -> set[str]:
    found: set[str] = set()
    for pat in (ATTR_PAT, CSS_URL_PAT, QUOTED_PATH_PAT, MD_LINK_PAT, UNQUOTED_PATH_PAT):
        for match in pat.findall(text):
            resolved = resolve_ref(base_rel, match, all_files)
            if resolved:
                found.add(resolved)
    for srcset in SRCSET_PAT.findall(text):
        for part in srcset.split(","):
            tok = re.sub(r"\s+\d+[wx]$", "", part.strip())
            if tok:
                resolved = resolve_ref(base_rel, tok, all_files)
                if resolved:
                    found.add(resolved)
    return found


def compute_reachable(repo: str, site_dir: str | None, all_files: set[str]) -> set[str]:
    reachable: set[str] = set()
    queue: deque[str] = deque()
    excludes = load_config_excludes(repo)

    def mark(target: str) -> None:
        if target not in reachable:
            reachable.add(target)
            queue.append(target)

    # 1. Seed from built _site/ (excluding legacy/* and auto-generated sitemap.xml)
    if site_dir and os.path.isdir(site_dir):
        for root, _dirs, files in os.walk(site_dir):
            for fn in files:
                if not fn.endswith(TEXT_EXTS):
                    continue
                p = os.path.join(root, fn)
                rel = os.path.relpath(p, site_dir).replace(os.sep, "/")
                if rel.startswith("legacy/") or rel == "sitemap.xml":
                    continue
                try:
                    txt = open(p, encoding="utf-8", errors="ignore").read()
                except OSError:
                    continue
                for target in extract_refs(rel, txt, all_files):
                    mark(target)

    # 2. Seed from active source directories
    for sr in SOURCE_DIRS:
        sp = os.path.join(repo, sr)
        if not os.path.isdir(sp):
            continue
        for root, _dirs, files in os.walk(sp):
            for fn in files:
                p = os.path.join(root, fn)
                rel = os.path.relpath(p, repo).replace(os.sep, "/")
                if rel in excludes or any(
                    rel.startswith(ex + "/") for ex in excludes
                ):
                    continue
                try:
                    txt = open(p, encoding="utf-8", errors="ignore").read()
                except OSError:
                    continue
                for target in extract_refs(rel, txt, all_files):
                    mark(target)

    # 3. Seed from _config.yml (ignoring the exclude: block itself)
    cfg_path = os.path.join(repo, "_config.yml")
    if os.path.isfile(cfg_path):
        cfg_lines = []
        in_exclude = False
        with open(cfg_path, encoding="utf-8", errors="ignore") as f:
            for raw_line in f:
                stripped = raw_line.strip()
                if stripped and not stripped.startswith("#") and not raw_line[0].isspace():
                    in_exclude = stripped.startswith("exclude:")
                if not in_exclude:
                    cfg_lines.append(raw_line)
        for target in extract_refs("_config.yml", "".join(cfg_lines), all_files):
            mark(target)

    # 4. Traverse transitive references inside reachable text assets (e.g. legacy/index.html, CSS)
    while queue:
        cur = queue.popleft()
        if not cur.endswith(TEXT_EXTS):
            continue
        p = os.path.join(repo, cur)
        try:
            txt = open(p, encoding="utf-8", errors="ignore").read()
        except OSError:
            continue
        for target in extract_refs(cur, txt, all_files):
            mark(target)

    return reachable


def is_intentional_legacy_webp_pair(files: list[str]) -> bool:
    """Allow 1:1 mirrors between assets/img/legacy/<name> and legacy/img/portfolio/<name>.

    assets/img/legacy/* holds responsive WebP inputs under imagemagick.input_directories
    for card_image.liquid while legacy/img/portfolio/* is preserved for /legacy/ and hotlinks.
    """
    if len(files) != 2:
        return False
    a, b = sorted(files)
    prefix_a = "assets/img/legacy/"
    prefix_b = "legacy/img/portfolio/"
    return (
        a.startswith(prefix_a)
        and b.startswith(prefix_b)
        and a[len(prefix_a) :] == b[len(prefix_b) :]
    )


def find_duplicates(
    repo: str, all_files: set[str], allowlist: list[str] | None = None
) -> dict[str, list[str]]:
    patterns = allowlist or []
    by_hash: dict[str, list[str]] = defaultdict(list)
    for rel in sorted(all_files):
        if patterns and is_allowlisted(rel, patterns):
            continue
        p = os.path.join(repo, rel)
        h = hashlib.sha256()
        with open(p, "rb") as f:
            for chunk in iter(lambda: f.read(65536), b""):
                h.update(chunk)
        by_hash[h.hexdigest()].append(rel)
    return {
        h: fs
        for h, fs in by_hash.items()
        if len(fs) > 1 and not is_intentional_legacy_webp_pair(fs)
    }


def main() -> int:
    default_repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    parser = argparse.ArgumentParser(
        description="Verify 0 unreferenced static assets and 0 exact duplicates in assets/ and legacy/."
    )
    parser.add_argument("--repo", default=default_repo, help="Path to repository root")
    parser.add_argument(
        "--site",
        default=None,
        help="Path to built _site directory (defaults to <repo>/_site if present)",
    )
    parser.add_argument(
        "--allowlist",
        default=None,
        help="Path to allowlist file (defaults to <repo>/.github/asset-hygiene-allowlist.txt)",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="as_json",
        help="Output machine-readable JSON summary",
    )
    args = parser.parse_args()

    repo = os.path.abspath(args.repo)
    site_dir = args.site
    if site_dir is None:
        candidate = os.path.join(repo, "_site")
        if os.path.isdir(candidate):
            site_dir = candidate
    elif not os.path.isdir(site_dir):
        print(f"error: --site directory does not exist: {site_dir}", file=sys.stderr)
        return 2

    allowlist_path = args.allowlist or os.path.join(
        repo, ".github", "asset-hygiene-allowlist.txt"
    )
    allowlist = load_allowlist(allowlist_path)
    all_files = collect_asset_files(repo)
    reachable = compute_reachable(repo, site_dir, all_files)

    unreferenced = sorted(
        f for f in (all_files - reachable) if not is_allowlisted(f, allowlist)
    )
    allowlisted_used = sorted(
        f for f in (all_files - reachable) if is_allowlisted(f, allowlist)
    )
    duplicates = find_duplicates(repo, all_files, allowlist)

    unref_bytes = sum(os.path.getsize(os.path.join(repo, f)) for f in unreferenced)
    dup_extra_files = sum(len(fs) - 1 for fs in duplicates.values())
    dup_extra_bytes = sum(
        os.path.getsize(os.path.join(repo, fs[0])) * (len(fs) - 1)
        for fs in duplicates.values()
    )

    if args.as_json:
        print(
            json.dumps(
                {
                    "total_assets": len(all_files),
                    "reachable": len(reachable),
                    "allowlisted": allowlisted_used,
                    "unreferenced_count": len(unreferenced),
                    "unreferenced_bytes": unref_bytes,
                    "unreferenced": unreferenced,
                    "duplicate_groups_count": len(duplicates),
                    "duplicate_extra_files": dup_extra_files,
                    "duplicate_extra_bytes": dup_extra_bytes,
                    "duplicates": list(duplicates.values()),
                },
                ensure_ascii=False,
                indent=2,
            )
        )
    else:
        print(f"Asset hygiene check ({repo})")
        print(f"  site dir:        {site_dir or '(source-only)'}")
        print(f"  total files:     {len(all_files)}")
        print(f"  reachable:       {len(reachable)}")
        print(f"  allowlisted:     {len(allowlisted_used)}")
        print(
            f"  unreferenced:    {len(unreferenced)} ({unref_bytes / 1048576:.2f} MB)"
        )
        print(
            f"  duplicate grps:  {len(duplicates)} ({dup_extra_files} redundant files, {dup_extra_bytes / 1048576:.2f} MB)"
        )

        if unreferenced:
            print("\nUnreferenced static files (delete or add to allowlist):")
            for f in unreferenced:
                kb = os.path.getsize(os.path.join(repo, f)) / 1024
                print(f"  UNREF  {f} ({kb:.1f} KB)")

        if duplicates:
            print("\nExact byte-identical duplicate groups (consolidate to one path):")
            for h, fs in sorted(duplicates.items(), key=lambda kv: kv[1][0]):
                kb = os.path.getsize(os.path.join(repo, fs[0])) / 1024
                print(f"  DUP    {h[:12]} ({kb:.1f} KB):")
                for f in fs:
                    print(f"           - {f}")

        if not unreferenced and not duplicates:
            print("\nAsset hygiene check passed: 0 unreferenced files, 0 duplicate groups.")

    return 1 if (unreferenced or duplicates) else 0


if __name__ == "__main__":
    sys.exit(main())
