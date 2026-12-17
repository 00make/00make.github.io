#!/usr/bin/env python3
"""Regression tests for routing post images through ImageMagick and card_image.liquid.

Checks:
  1. _config.yml enables assets/proof/ in imagemagick.input_directories.
  2. _posts/*.md contains zero raw <img> tags missing width, height, or decoding="async".
  3. bin/build_journal_posts.py render() emits card_image.liquid includes inside
     gallery anchor links instead of raw <img> tags.
  4. bin/check_asset_hygiene.py resolves generated assets/proof/*-{480,800,1400}.webp
     variants back to their source images.
"""

from __future__ import annotations

import glob
import importlib.util
import os
import re
import unittest

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_YML = os.path.join(REPO, "_config.yml")
POSTS_DIR = os.path.join(REPO, "_posts")
JOURNAL_POSTS_PY = os.path.join(REPO, "bin", "build_journal_posts.py")
ASSET_HYGIENE_PY = os.path.join(REPO, "bin", "check_asset_hygiene.py")

IMG_TAG_PAT = re.compile(r"<img\b[^>]*>", re.I | re.S)


def load_module(name: str, path: str):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestPostImagesPipeline(unittest.TestCase):
    def test_config_includes_assets_proof_in_imagemagick(self) -> None:
        with open(CONFIG_YML, encoding="utf-8") as fh:
            lines = fh.readlines()

        in_imagemagick = False
        in_input_dirs = False
        input_dirs: list[str] = []
        for raw_line in lines:
            stripped = raw_line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            if not raw_line[0].isspace():
                in_imagemagick = stripped.startswith("imagemagick:")
                in_input_dirs = False
                continue
            if in_imagemagick:
                if raw_line.startswith("  ") and not raw_line.startswith("    "):
                    in_input_dirs = stripped.startswith("input_directories:")
                elif in_input_dirs and stripped.startswith("- "):
                    input_dirs.append(stripped[2:].split("#", 1)[0].strip().strip("\"'"))

        self.assertIn("assets/img/", input_dirs)
        self.assertIn("assets/proof/", input_dirs)
        self.assertIn("legacy/img/portfolio/", input_dirs)

    def test_posts_contain_no_raw_undimensioned_img_tags(self) -> None:
        posts = sorted(glob.glob(os.path.join(POSTS_DIR, "*.md")))
        self.assertGreater(len(posts), 0, "Expected posts in _posts/")

        violations: list[str] = []
        card_image_count = 0
        for path in posts:
            rel = os.path.relpath(path, REPO)
            with open(path, encoding="utf-8") as fh:
                content = fh.read()
            card_image_count += content.count("{% include card_image.liquid ")
            for m in IMG_TAG_PAT.finditer(content):
                tag = m.group(0)
                has_width = bool(re.search(r'\bwidth\s*=\s*["\']?\d+', tag, re.I))
                has_height = bool(re.search(r'\bheight\s*=\s*["\']?\d+', tag, re.I))
                has_async = bool(re.search(r'\bdecoding\s*=\s*["\']async["\']', tag, re.I))
                if not (has_width and has_height and has_async):
                    violations.append(f"{rel}: {tag}")

        self.assertEqual(
            violations,
            [],
            "Found raw <img> tags in _posts/ missing width, height, or decoding='async':\n"
            + "\n".join(violations[:10]),
        )
        self.assertGreaterEqual(
            card_image_count,
            373,
            f"Expected at least 373 card_image.liquid includes in _posts/, found {card_image_count}",
        )

    def test_build_journal_posts_emits_card_image_liquid(self) -> None:
        mod = load_module("build_journal_posts_images_test", JOURNAL_POSTS_PY)
        item = {"date": "2026-05-25", "datetime": "2026-05-25 15:23", "venue": "北京市"}
        imgs = [
            "assets/img/journal/sample-0.jpg",
            "assets/proof/sample-1.jpg",
        ]
        rendered = mod.render(item, "测试正文内容。", imgs, "具身智能真机闭环", ["具身智能"])

        self.assertNotIn("<img ", rendered)
        for img_path in imgs:
            expected_cell = (
                '  <div class="col-6 col-md-3">'
                f'<a href="/{img_path}" target="_blank" rel="noopener noreferrer">'
                f'{{% include card_image.liquid path="{img_path}" class="img-fluid rounded border" '
                'sizes="(min-width: 768px) 25vw, 50vw" alt="2026-05-25 现场记录" %}'
                "</a></div>"
            )
            self.assertIn(expected_cell, rendered)

    def test_check_asset_hygiene_maps_proof_webp_variants(self) -> None:
        mod = load_module("check_asset_hygiene_images_test", ASSET_HYGIENE_PY)
        all_files = {
            "assets/img/journal/028-2026-award_14929153526942339703-0.jpg",
            "assets/proof/007-2026-award_14929153526942339703-0.jpg",
            "legacy/img/portfolio/ACM-2.png",
        }
        for width in (480, 800, 1400):
            resolved_img = mod.resolve_ref(
                "blog/index.html",
                f"/assets/img/journal/028-2026-award_14929153526942339703-0-{width}.webp",
                all_files,
            )
            self.assertEqual(
                resolved_img,
                "assets/img/journal/028-2026-award_14929153526942339703-0.jpg",
            )
            resolved_proof = mod.resolve_ref(
                "blog/index.html",
                f"/assets/proof/007-2026-award_14929153526942339703-0-{width}.webp",
                all_files,
            )
            self.assertEqual(
                resolved_proof,
                "assets/proof/007-2026-award_14929153526942339703-0.jpg",
            )
            resolved_legacy = mod.resolve_ref(
                "awards/index.html",
                f"/legacy/img/portfolio/ACM-2-{width}.webp",
                all_files,
            )
            self.assertEqual(
                resolved_legacy,
                "legacy/img/portfolio/ACM-2.png",
            )


if __name__ == "__main__":
    unittest.main(verbosity=2)
