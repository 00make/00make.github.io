#!/usr/bin/env python3
"""Unit tests for bin/check_press_links.py."""

from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
import tempfile
import unittest

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT_PATH = os.path.join(REPO, "bin", "check_press_links.py")
PRESS_MD_PATH = os.path.join(REPO, "_pages", "press.md")


def load_checker():
    spec = importlib.util.spec_from_file_location("check_press_links", SCRIPT_PATH)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestCheckPressLinks(unittest.TestCase):
    def setUp(self) -> None:
        self.mod = load_checker()

    def _run_cli(self, file_path: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, SCRIPT_PATH, "--file", file_path],
            capture_output=True,
            text=True,
            check=False,
        )

    def test_root_only_urls_fail(self) -> None:
        sample = """---
title: Press Test
---
- HTML double-quoted root with slash: <a href="https://news.buct.edu.cn/">BUCT</a>
- HTML single-quoted bare root: <a href='https://www.tmtpost.com'>TMTPost</a>
- Markdown root with fragment: [BJNews](https://www.bjnews.com.cn/#top)
- Markdown autolink http root: <http://www.xiaoyuzhoufm.com/>
"""
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "press.md")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(sample)

            proc = self._run_cli(path)
            self.assertEqual(proc.returncode, 1, proc.stderr)
            self.assertIn("4 generic root link(s) found", proc.stderr)
            self.assertIn("https://news.buct.edu.cn/", proc.stderr)
            self.assertIn("https://www.tmtpost.com", proc.stderr)
            self.assertIn("https://www.bjnews.com.cn/#top", proc.stderr)
            self.assertIn("http://www.xiaoyuzhoufm.com/", proc.stderr)

    def test_direct_permalinks_and_non_external_links_pass(self) -> None:
        sample = """---
title: Press Test
---
- Direct article with query: <a href="https://www.jfdaily.com/staticsg/res/html/web/newsDetail.html?id=1085048">JFDaily</a>
- Direct episode permalink: [Xiaoyuzhou](https://www.xiaoyuzhoufm.com/episode/67ed46f0f9578163d6a247ac)
- Short event permalink: <a href="https://luma.com/ysalyuu1">Luma</a>
- Root with query parameter: <a href="https://example.com/?article_id=42">Query</a>
- Internal anchor: <a href="#press-kit">Press Kit</a>
- Internal relative link: <a href="/assets/img/prof_pic.jpg">Portrait</a>
- Mailto link: <a href="mailto:press@example.com">Email</a>
- Liquid template href: <link rel="stylesheet" href="{{ '/assets/css/press-kit.css' | relative_url }}">
- Image markdown (not a link): ![alt](https://example.com/)
"""
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "press.md")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(sample)

            proc = self._run_cli(path)
            self.assertEqual(proc.returncode, 0, proc.stderr)
            self.assertIn("4 external link(s) checked, 0 generic root links", proc.stdout)

    def test_missing_file_exits_2(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            missing = os.path.join(tmp, "does_not_exist.md")
            proc = self._run_cli(missing)
            self.assertEqual(proc.returncode, 2)
            self.assertIn("does not exist", proc.stderr)

    def test_repo_press_page_passes_and_preserves_verified_permalinks(self) -> None:
        proc = self._run_cli(PRESS_MD_PATH)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("18 external link(s) checked, 0 generic root links", proc.stdout)


if __name__ == "__main__":
    unittest.main(verbosity=2)
