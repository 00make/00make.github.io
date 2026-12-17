#!/usr/bin/env python3
"""Check static asset hygiene across assets/ and legacy/.

Fails (exit 1) when any of the following hold:
  1. Any non-allowlisted file in assets/ or legacy/ is unreferenced by the
     built site (_site/) and active source files (including transitive refs
     from legacy/index.html, CSS url(...), JS, and percent-encoded CJK paths).
  2. Any two files across assets/ and legacy/ are byte-identical (same SHA-256).
  3. Any .pptx or .ppt file in assets/pdf/talks/ lacks a matching .pdf file.
  4. Any talk card in _pages/talks.md links to a .pptx/.ppt file without also
     including a .pdf link in the same card.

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
TALKS_DIR_PREFIX = "assets/pdf/talks/"
LEGACY_WEBP_MIRROR_PREFIX = "assets/img/legacy/"
LEGACY_PORTFOLIO_PREFIX = "legacy/img/portfolio/"
PPT_EXTS = (".pptx", ".ppt")
TALKS_PAGE_REL = "_pages/talks.md"

ATTR_PAT = re.compile(
    r'(?:href|src|data-src|content|poster)\s*=\s*["\']([^"\']+)["\']', re.I
)
SRCSET_PAT = re.compile(r'srcset\s*=\s*["\']([^"\']+)["\']', re.I)
CSS_URL_PAT = re.compile(r'url\(\s*["\']?([^"\')\s]+)["\']?\s*\)', re.I)
QUOTED_PATH_PAT = re.compile(r'["\'](/?(?:assets|legacy)/[^"\']+)["\']')
MD_LINK_PAT = re.compile(r'\]\((/?(?:assets|legacy)/[^)]+)\)')
UNQUOTED_PATH_PAT = re.compile(r'/?(?:assets|legacy)/[^\s"\'<>()\\;,]+')
WEBP_VARIANT_PAT = re.compile(r"^(assets/img/.+)-(?:480|800|1400)\.webp$")
CARD_OPEN_PAT = re.compile(
    r'<div\b[^>]*\bclass\s*=\s*["\'][^"\']*\bcard\b[^"\']*["\'][^>]*>', re.I
)
DIV_TAG_PAT = re.compile(r'<div\b[^>]*>|</div\s*>', re.I)
HEADING_ID_PAT = re.compile(
    r'<h[1-6][^>]*\bid\s*=\s*["\']([^"\']+)["\'][^>]*>', re.I
)
HREF_PAT = re.compile(r'href\s*=\s*["\']([^"\']+)["\']', re.I)
MD_ANY_LINK_PAT = re.compile(r'\]\(([^)]+)\)')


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


def is_legacy_webp_mirror_pair(paths: list[str]) -> bool:
    """True when paths is an intentional 2-file mirror between assets/img/legacy/<name>
    (required by jekyll-imagemagick for responsive WebP generation) and
    legacy/img/portfolio/<name> (referenced by the archived legacy/index.html)."""
    if len(paths) != 2:
        return False
    a, b = sorted(paths)
    if not (
        a.startswith(LEGACY_WEBP_MIRROR_PREFIX)
        and b.startswith(LEGACY_PORTFOLIO_PREFIX)
    ):
        return False
    name_a = a[len(LEGACY_WEBP_MIRROR_PREFIX) :]
    name_b = b[len(LEGACY_PORTFOLIO_PREFIX) :]
    return "/" not in name_a and name_a == name_b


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
        if len(fs) > 1 and not is_legacy_webp_mirror_pair(fs)
    }


def find_pptx_without_pdf(all_files: set[str]) -> list[str]:
    """Return sorted .pptx/.ppt files in assets/pdf/talks/ lacking a matching .pdf."""
    talk_files = [f for f in all_files if f.startswith(TALKS_DIR_PREFIX)]
    pdf_stems: set[str] = set()
    for rel in talk_files:
        name = rel[len(TALKS_DIR_PREFIX) :]
        if "/" in name:
            continue
        stem, ext = os.path.splitext(name)
        if ext.lower() == ".pdf":
            lower_stem = stem.lower()
            pdf_stems.add(lower_stem)
            if lower_stem.endswith("_compressed"):
                pdf_stems.add(lower_stem[: -len("_compressed")])

    missing: list[str] = []
    for rel in sorted(talk_files):
        name = rel[len(TALKS_DIR_PREFIX) :]
        if "/" in name:
            continue
        stem, ext = os.path.splitext(name)
        if ext.lower() in PPT_EXTS and stem.lower() not in pdf_stems:
            missing.append(rel)
    return missing


def extract_talk_cards(text: str) -> list[str]:
    """Extract top-level <div class='... card ...'> blocks from HTML/Markdown."""
    cards: list[str] = []
    pos = 0
    while True:
        m = CARD_OPEN_PAT.search(text, pos)
        if not m:
            break
        start = m.start()
        depth = 0
        end = len(text)
        for tag_m in DIV_TAG_PAT.finditer(text, start):
            tag = tag_m.group(0).lower()
            if tag.startswith("</div"):
                depth -= 1
                if depth == 0:
                    end = tag_m.end()
                    break
            else:
                depth += 1
        cards.append(text[start:end])
        pos = end
    return cards


def find_pptx_only_talk_cards(repo: str) -> list[dict[str, object]]:
    """Return talk cards in _pages/talks.md linking to .pptx/.ppt without a .pdf link."""
    talks_path = os.path.join(repo, TALKS_PAGE_REL)
    if not os.path.isfile(talks_path):
        return []
    with open(talks_path, encoding="utf-8", errors="ignore") as f:
        text = f.read()

    violations: list[dict[str, object]] = []
    for card in extract_talk_cards(text):
        raw_links = HREF_PAT.findall(card) + MD_ANY_LINK_PAT.findall(card)
        pptx_links: list[str] = []
        has_pdf = False
        for raw in raw_links:
            u = urllib.parse.unquote(html.unescape(raw.strip()))
            path_part = u.split("#", 1)[0].split("?", 1)[0].lower()
            if path_part.endswith(".pdf"):
                has_pdf = True
            elif path_part.endswith(PPT_EXTS):
                pptx_links.append(u)
        if pptx_links and not has_pdf:
            id_m = HEADING_ID_PAT.search(card)
            card_id = id_m.group(1) if id_m else "(unknown)"
            violations.append(
                {"card_id": card_id, "pptx_links": sorted(set(pptx_links))}
            )
    return violations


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
    pptx_without_pdf = find_pptx_without_pdf(all_files)
    pptx_only_talk_cards = find_pptx_only_talk_cards(repo)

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
                    "pptx_without_pdf_count": len(pptx_without_pdf),
                    "pptx_without_pdf": pptx_without_pdf,
                    "pptx_only_talk_cards_count": len(pptx_only_talk_cards),
                    "pptx_only_talk_cards": pptx_only_talk_cards,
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
        print(f"  pptx w/o pdf:    {len(pptx_without_pdf)}")
        print(f"  pptx-only cards: {len(pptx_only_talk_cards)}")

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

        if pptx_without_pdf:
            print(
                "\nPresentation files in assets/pdf/talks/ without a matching .pdf preview:"
            )
            for f in pptx_without_pdf:
                print(f"  PPTX   {f}")

        if pptx_only_talk_cards:
            print(
                "\nTalk cards in _pages/talks.md linking to .pptx/.ppt without a .pdf link:"
            )
            for item in pptx_only_talk_cards:
                print(
                    f"  CARD   #{item['card_id']}: {', '.join(item['pptx_links'])}"
                )

        if (
            not unreferenced
            and not duplicates
            and not pptx_without_pdf
            and not pptx_only_talk_cards
        ):
            print(
                "\nAsset hygiene check passed: 0 unreferenced files, 0 duplicate groups, 0 PPTX-only talks."
            )

    return (
        1
        if (unreferenced or duplicates or pptx_without_pdf or pptx_only_talk_cards)
        else 0
    )


if __name__ == "__main__":
    sys.exit(main())
