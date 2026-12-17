#!/usr/bin/env python3
"""Verify that external links on _pages/press.md point to specific permalinks.

Fails (exit 1) when any http/https link in an HTML href attribute or Markdown
link points to a generic domain root (empty path or '/' without query
parameters). Non-HTTP schemes (mailto:, tel:, javascript:), fragment-only
anchors (#press-kit), and internal relative paths (/assets/...) are ignored.

Usage:
  python3 bin/check_press_links.py
  python3 bin/check_press_links.py --file _pages/press.md
"""

from __future__ import annotations

import argparse
import html
import os
import re
import sys
import urllib.parse

HTML_HREF_PAT = re.compile(r"""href\s*=\s*(?:"([^"]*)"|'([^']*)')""", re.IGNORECASE)
MD_LINK_PAT = re.compile(r"""(?<!!)\[[^\]]*\]\(\s*(?:<([^>\n]+)>|([^\s)\n]+))""")
MD_AUTOLINK_PAT = re.compile(r"""<(https?://[^>\s]+)>""", re.IGNORECASE)


def extract_links_with_lines(text: str) -> list[tuple[int, str]]:
    """Extract (1-based line number, raw URL) pairs from HTML hrefs and Markdown links."""
    found: list[tuple[int, str]] = []
    for lineno, line in enumerate(text.splitlines(), 1):
        for m in HTML_HREF_PAT.finditer(line):
            url = m.group(1) if m.group(1) is not None else m.group(2)
            if url is not None:
                found.append((lineno, html.unescape(url.strip())))
        for m in MD_LINK_PAT.finditer(line):
            url = m.group(1) if m.group(1) is not None else m.group(2)
            if url is not None:
                found.append((lineno, html.unescape(url.strip())))
        for m in MD_AUTOLINK_PAT.finditer(line):
            found.append((lineno, html.unescape(m.group(1).strip())))
    return found


def is_root_only_http_url(raw_url: str) -> bool:
    """Return True if raw_url is an http(s) URL with empty/'/' path and no query."""
    if not raw_url:
        return False
    parsed = urllib.parse.urlparse(raw_url)
    if parsed.scheme.lower() not in ("http", "https"):
        return False
    if not parsed.netloc:
        return False
    return parsed.path.strip("/") == "" and not parsed.query


def check_press_file(path: str) -> tuple[int, list[tuple[int, str]]]:
    """Check a press Markdown file and return (external_link_count, violations)."""
    with open(path, encoding="utf-8") as fh:
        text = fh.read()

    external_count = 0
    violations: list[tuple[int, str]] = []
    for lineno, url in extract_links_with_lines(text):
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme.lower() not in ("http", "https"):
            continue
        external_count += 1
        if is_root_only_http_url(url):
            violations.append((lineno, url))
    return external_count, violations


def main(argv: list[str] | None = None) -> int:
    default_repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    default_file = os.path.join(default_repo, "_pages", "press.md")

    parser = argparse.ArgumentParser(
        description="Check that external links on the press page are direct permalinks rather than generic root domains."
    )
    parser.add_argument(
        "--file",
        default=default_file,
        help="Path to press Markdown file (defaults to <repo>/_pages/press.md)",
    )
    args = parser.parse_args(argv)

    target = os.path.abspath(args.file)
    if not os.path.isfile(target):
        print(f"error: press file does not exist: {target}", file=sys.stderr)
        return 2

    external_count, violations = check_press_file(target)
    if violations:
        print(
            f"Press link check failed ({target}): {len(violations)} generic root link(s) found "
            f"out of {external_count} external link(s):",
            file=sys.stderr,
        )
        for lineno, url in violations:
            print(
                f"  LINE {lineno}: {url} (root-only URL without article/episode path or query)",
                file=sys.stderr,
            )
        return 1

    print(
        f"Press link check passed ({target}): {external_count} external link(s) checked, 0 generic root links."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
