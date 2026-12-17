#!/usr/bin/env python3
"""Unit tests for PPTX preview checks in bin/check_asset_hygiene.py."""

from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HYGIENE_PY = os.path.join(REPO, "bin", "check_asset_hygiene.py")


def load_module():
    spec = importlib.util.spec_from_file_location("check_asset_hygiene_test", HYGIENE_PY)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestPptxPreviewHygiene(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.mod = load_module()

    def test_find_pptx_without_pdf_detects_missing_pdf(self) -> None:
        files = {
            "assets/pdf/talks/deck_a.pptx",
            "assets/pdf/talks/deck_b.ppt",
            "assets/pdf/talks/other.pdf",
        }
        self.assertEqual(
            self.mod.find_pptx_without_pdf(files),
            [
                "assets/pdf/talks/deck_a.pptx",
                "assets/pdf/talks/deck_b.ppt",
            ],
        )

    def test_find_pptx_without_pdf_accepts_exact_and_compressed_pdf(self) -> None:
        files = {
            "assets/pdf/talks/deck_a.pptx",
            "assets/pdf/talks/deck_a.pdf",
            "assets/pdf/talks/从原型到真实应用-张振尧-星火会.pptx",
            "assets/pdf/talks/从原型到真实应用-张振尧-星火会_compressed.pdf",
            "assets/other/standalone.pptx",
        }
        self.assertEqual(self.mod.find_pptx_without_pdf(files), [])

    def test_find_pptx_only_talk_cards_flags_card_without_pdf(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pages = os.path.join(tmp, "_pages")
            os.makedirs(pages)
            with open(os.path.join(pages, "talks.md"), "w", encoding="utf-8") as fh:
                fh.write(
                    """
<div class="card mb-4">
  <div class="card-body">
    <h4 id="talk-good">Good Talk</h4>
    <div class="af-actions">
      <a href="/assets/pdf/talks/good_compressed.pdf">PDF</a>
      <a href="/assets/pdf/talks/good.pptx">PPTX</a>
    </div>
  </div>
</div>

<div class="card mb-4">
  <div class="card-body">
    <h4 id="talk-pptx-only">PPTX Only Talk</h4>
    <div class="af-actions">
      <a href="/assets/pdf/talks/only.pptx">PPTX</a>
    </div>
  </div>
</div>
"""
                )
            violations = self.mod.find_pptx_only_talk_cards(tmp)
            self.assertEqual(
                violations,
                [
                    {
                        "card_id": "talk-pptx-only",
                        "pptx_links": ["/assets/pdf/talks/only.pptx"],
                    }
                ],
            )

    def test_cli_fails_on_pptx_without_pdf_and_passes_with_pdf(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            talks_dir = os.path.join(tmp, "assets", "pdf", "talks")
            pages_dir = os.path.join(tmp, "_pages")
            site_dir = os.path.join(tmp, "_site")
            os.makedirs(talks_dir)
            os.makedirs(pages_dir)
            os.makedirs(site_dir)

            pptx_path = os.path.join(talks_dir, "keynote.pptx")
            with open(pptx_path, "wb") as fh:
                fh.write(b"fake-pptx-bytes")

            talks_md = os.path.join(pages_dir, "talks.md")
            with open(talks_md, "w", encoding="utf-8") as fh:
                fh.write(
                    """
<div class="card mb-4">
  <div class="card-body">
    <h4 id="talk-keynote">Keynote</h4>
    <div class="af-actions">
      <a href="/assets/pdf/talks/keynote.pptx">PPTX</a>
    </div>
  </div>
</div>
"""
                )

            # Fails when PDF is missing both on disk and in the talk card
            res_fail = subprocess.run(
                [sys.executable, HYGIENE_PY, "--repo", tmp, "--site", site_dir, "--json"],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(res_fail.returncode, 1)
            payload_fail = json.loads(res_fail.stdout)
            self.assertEqual(payload_fail["pptx_without_pdf"], ["assets/pdf/talks/keynote.pptx"])
            self.assertEqual(payload_fail["pptx_only_talk_cards_count"], 1)

            # Add compressed PDF and link it in the same card -> passes
            pdf_path = os.path.join(talks_dir, "keynote_compressed.pdf")
            with open(pdf_path, "wb") as fh:
                fh.write(b"%PDF-1.7 fake-pdf-bytes")
            with open(talks_md, "w", encoding="utf-8") as fh:
                fh.write(
                    """
<div class="card mb-4">
  <div class="card-body">
    <h4 id="talk-keynote">Keynote</h4>
    <div class="af-actions">
      <a href="/assets/pdf/talks/keynote_compressed.pdf">PDF (1.3 MB)</a>
      <a href="/assets/pdf/talks/keynote.pptx">PPTX (14.1 MB)</a>
    </div>
  </div>
</div>
"""
                )

            res_pass = subprocess.run(
                [sys.executable, HYGIENE_PY, "--repo", tmp, "--site", site_dir, "--json"],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(res_pass.returncode, 0, msg=res_pass.stdout + res_pass.stderr)
            payload_pass = json.loads(res_pass.stdout)
            self.assertEqual(payload_pass["pptx_without_pdf_count"], 0)
            self.assertEqual(payload_pass["pptx_only_talk_cards_count"], 0)

    def test_cli_ignores_allowlisted_duplicates(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            files = {
                "assets/img/prof_pic.jpg": b"profile-photo-bytes",
                "assets/rendercv/rendercv_output/prof_pic.jpg": b"profile-photo-bytes",
                "assets/img/awards/dup.jpg": b"real-dup-bytes",
                "assets/img/press/dup.jpg": b"real-dup-bytes",
            }
            for rel, content in files.items():
                full = os.path.join(tmp, rel)
                os.makedirs(os.path.dirname(full), exist_ok=True)
                with open(full, "wb") as fh:
                    fh.write(content)

            pages_dir = os.path.join(tmp, "_pages")
            site_dir = os.path.join(tmp, "_site")
            gh_dir = os.path.join(tmp, ".github")
            os.makedirs(pages_dir)
            os.makedirs(site_dir)
            os.makedirs(gh_dir)
            with open(os.path.join(gh_dir, "asset-hygiene-allowlist.txt"), "w", encoding="utf-8") as fh:
                fh.write("assets/rendercv/rendercv_output/*\n")
            with open(os.path.join(pages_dir, "index.md"), "w", encoding="utf-8") as fh:
                fh.write(
                    "![p](/assets/img/prof_pic.jpg) ![a](/assets/img/awards/dup.jpg) ![b](/assets/img/press/dup.jpg)\n"
                )

            res = subprocess.run(
                [sys.executable, HYGIENE_PY, "--repo", tmp, "--site", site_dir, "--json"],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(res.returncode, 1)
            payload = json.loads(res.stdout)
            self.assertEqual(
                payload["duplicates"],
                [["assets/img/awards/dup.jpg", "assets/img/press/dup.jpg"]],
            )


if __name__ == "__main__":
    unittest.main()
