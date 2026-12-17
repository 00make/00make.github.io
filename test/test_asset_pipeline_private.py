#!/usr/bin/env python3
"""Regression tests for private denylist loading and path portability in bin/ scripts."""

from __future__ import annotations

import ast
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BIN_DIR = os.path.join(REPO, "bin")
ASSET_PIPELINE_PY = os.path.join(BIN_DIR, "build_asset_pipeline.py")
PUBLIC_RULES_PATH = os.path.join(BIN_DIR, "check_claims.public.rules")


def load_module(name: str, path: str):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestAssetPipelinePrivateDenylists(unittest.TestCase):
    def test_no_hardcoded_denylist_literals(self) -> None:
        with open(ASSET_PIPELINE_PY, encoding="utf-8") as fh:
            tree = ast.parse(fh.read())
        for node in tree.body:
            if isinstance(node, ast.Assign):
                for target in node.targets:
                    if isinstance(target, ast.Name) and target.id in {"ALT_DENY", "BANNED_POSTS", "BANNED_FILES"}:
                        if isinstance(node.value, (ast.List, ast.Tuple, ast.Set)):
                            self.assertEqual(
                                len(node.value.elts),
                                0,
                                f"Hardcoded literals found in {target.id}",
                            )

    def test_no_hardcoded_macos_user_paths_in_bin(self) -> None:
        for fname in (
            "build_asset_pipeline.py",
            "build_hero_alt.py",
            "ingest_screened_images.py",
            "resolve_screening.py",
        ):
            path = os.path.join(BIN_DIR, fname)
            with open(path, encoding="utf-8") as fh:
                content = fh.read()
            self.assertNotIn("/Users/", content, f"Hardcoded /Users/ path in bin/{fname}")

    def test_load_private_fail_closed_cases(self) -> None:
        mod = load_module("build_asset_pipeline_private_test", ASSET_PIPELINE_PY)

        with tempfile.TemporaryDirectory() as tmp:
            rules = os.path.join(tmp, "check_claims.private.rules")
            deny = os.path.join(tmp, "journal_denylist.private.txt")

            # Missing both files
            with self.assertRaises(SystemExit) as cm:
                mod.load_private(rules, deny)
            self.assertEqual(cm.exception.code, 2)

            # Rules present, deny missing
            with open(rules, "w", encoding="utf-8") as fh:
                fh.write("FORBIDDEN_NAME@@@SyntheticPerson@@@test\n")
            with self.assertRaises(SystemExit) as cm:
                mod.load_private(rules, deny)
            self.assertEqual(cm.exception.code, 2)

            # Comments-only deny file
            with open(deny, "w", encoding="utf-8") as fh:
                fh.write("# comment only\n\n")
            with self.assertRaises(SystemExit) as cm:
                mod.load_private(rules, deny)
            self.assertEqual(cm.exception.code, 2)

            # Comments-only rules file
            with open(rules, "w", encoding="utf-8") as fh:
                fh.write("# comment only\n\n")
            with open(deny, "w", encoding="utf-8") as fh:
                fh.write("99999999999999999999 # private post\n")
            with self.assertRaises(SystemExit) as cm:
                mod.load_private(rules, deny)
            self.assertEqual(cm.exception.code, 2)

            # Malformed rule line
            with open(rules, "w", encoding="utf-8") as fh:
                fh.write("FORBIDDEN_NAME_NO_DELIM\n")
            with self.assertRaises(SystemExit) as cm:
                mod.load_private(rules, deny)
            self.assertEqual(cm.exception.code, 2)

            # Invalid regex
            with open(rules, "w", encoding="utf-8") as fh:
                fh.write("PRIVACY_STRING@@@[unclosed@@@bad regex\n")
            with self.assertRaises(SystemExit) as cm:
                mod.load_private(rules, deny)
            self.assertEqual(cm.exception.code, 2)

    def test_load_private_and_redact(self) -> None:
        mod = load_module("build_asset_pipeline_redact_test", ASSET_PIPELINE_PY)

        with tempfile.TemporaryDirectory() as tmp:
            rules = os.path.join(tmp, "check_claims.private.rules")
            deny = os.path.join(tmp, "journal_denylist.private.txt")
            with open(rules, "w", encoding="utf-8") as fh:
                fh.write(
                    "# Private rules\n\n"
                    "FORBIDDEN_NAME@@@SyntheticPerson@@@third party\n"
                    "PRIVACY_STRING@@@ID[[:space:]]*12345@@@personal id\n"
                    "PRIVACY_POST@@@77777777777777777777@@@private post from rules\n"
                    "PRIVACY_FILE@@@88888888888888888888_2@@@private file from rules\n"
                )
            with open(deny, "w", encoding="utf-8") as fh:
                fh.write(
                    "# Whole-post and per-file private exclusions\n\n"
                    "11111111111111111111  # inline comment\n"
                    "22222222222222222222_3 # per-file exclusion\n"
                )

            private_posts, private_files, alt_deny = mod.load_private(rules, deny)
            self.assertEqual(private_posts, {"11111111111111111111", "77777777777777777777"})
            self.assertEqual(private_files, {"22222222222222222222_3", "88888888888888888888_2"})
            self.assertEqual(len(alt_deny), 2)

            redacted = mod.redact("与 SyntheticPerson 合影|ID 12345", alt_deny)
            self.assertNotIn("SyntheticPerson", redacted)
            self.assertNotIn("12345", redacted)
            self.assertEqual(redacted, "与 ［已隐去］ 合影 · ［已隐去］")

    def test_cli_fails_closed_without_private_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bin_dir = os.path.join(tmp, "bin")
            os.makedirs(bin_dir)
            shutil.copy2(ASSET_PIPELINE_PY, os.path.join(bin_dir, "build_asset_pipeline.py"))
            shutil.copy2(PUBLIC_RULES_PATH, os.path.join(bin_dir, "check_claims.public.rules"))

            env = os.environ.copy()
            env["RESUME_LIB"] = os.path.join(tmp, "empty_lib")
            env["STAGE2_OUT"] = os.path.join(tmp, "empty_out")
            proc = subprocess.run(
                [sys.executable, os.path.join(bin_dir, "build_asset_pipeline.py")],
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 2, f"Expected exit 2, got {proc.returncode}: {proc.stderr}")
            self.assertIn("FATAL:", proc.stderr)

    def test_cli_end_to_end_with_private_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bin_dir = os.path.join(tmp, "bin")
            lib_dir = os.path.join(tmp, "lib")
            media_dir = os.path.join(lib_dir, "evidence", "sns_self_export", "media")
            out_dir = os.path.join(tmp, "out")
            os.makedirs(bin_dir)
            os.makedirs(media_dir)

            shutil.copy2(ASSET_PIPELINE_PY, os.path.join(bin_dir, "build_asset_pipeline.py"))
            shutil.copy2(PUBLIC_RULES_PATH, os.path.join(bin_dir, "check_claims.public.rules"))

            with open(os.path.join(bin_dir, "check_claims.private.rules"), "w", encoding="utf-8") as fh:
                fh.write("FORBIDDEN_NAME@@@SecretName@@@test\nPRIVACY_STRING@@@99887766@@@test\n")
            with open(os.path.join(bin_dir, "journal_denylist.private.txt"), "w", encoding="utf-8") as fh:
                fh.write("10000000000000000001 # banned whole post\n20000000000000000002_1 # banned single file\n")

            for fname in (
                "10000000000000000001_0.jpg",
                "20000000000000000002_0.jpg",
                "20000000000000000002_1.jpg",
            ):
                with open(os.path.join(media_dir, fname), "wb") as fh:
                    fh.write(b"\xff\xd8\xff\xd9")

            assets = {
                "assets": [
                    {
                        "title": "Blocked post",
                        "category": "机器人硬件",
                        "start_date": "2025-01-01",
                        "evidence": {"post_id": "10000000000000000001", "visible_facts": ["blocked"]},
                    },
                    {
                        "title": "Demo with SecretName 99887766",
                        "category": "机器人硬件",
                        "start_date": "2025-02-01",
                        "evidence": {
                            "post_id": "20000000000000000002",
                            "visible_facts": ["Caption for SecretName and 99887766"],
                        },
                    },
                ]
            }
            with open(os.path.join(lib_dir, "resume_assets.json"), "w", encoding="utf-8") as fh:
                json.dump(assets, fh)

            env = os.environ.copy()
            env["RESUME_LIB"] = lib_dir
            env["STAGE2_OUT"] = out_dir
            proc = subprocess.run(
                [sys.executable, os.path.join(bin_dir, "build_asset_pipeline.py")],
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, f"Expected exit 0, got {proc.returncode}: {proc.stderr}")

            plan_path = os.path.join(out_dir, "plan.tsv")
            with open(plan_path, encoding="utf-8") as fh:
                lines = fh.read().splitlines()
            self.assertEqual(len(lines), 2, f"Expected header + 1 kept row, got: {lines}")
            row = lines[1]
            self.assertIn("20000000000000000002", row)
            self.assertNotIn("10000000000000000001", row)
            self.assertNotIn("20000000000000000002_1", row)
            self.assertNotIn("SecretName", row)
            self.assertNotIn("99887766", row)
            self.assertIn("［已隐去］", row)


if __name__ == "__main__":
    unittest.main(verbosity=2)
