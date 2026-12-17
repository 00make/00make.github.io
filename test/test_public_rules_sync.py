#!/usr/bin/env python3
"""Verify synchronization of bin/check_claims.public.rules across all consumers.

Checks:
  1. bin/check_claims.public.rules parses cleanly and every pattern compiles
     in both `grep -E` and Python `re` (with `[[:space:]]` -> `\\s`).
  2. bin/build_asset_pipeline.py loads all 14 PRIVACY_POST IDs and 4 PRIVACY_FILE
     keys from bin/check_claims.public.rules regardless of working directory,
     and fails fast on missing or empty rule files.
  3. bin/build_journal_posts.py loads public claim and privacy-string rules from
     bin/check_claims.public.rules regardless of working directory, rejects
     sample forbidden claims in `eligible()`, accepts clean log text, and fails
     fast on missing or empty rule files.
  4. bin/check_claims.sh exits 2 when bin/check_claims.public.rules is missing
     and evaluates all public rules without rule errors when a private rules
     file is present.
"""

from __future__ import annotations

import importlib.util
import os
import re
import shutil
import subprocess
import tempfile
import unittest

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_RULES_PATH = os.path.join(REPO, "bin", "check_claims.public.rules")
CHECK_CLAIMS_SH = os.path.join(REPO, "bin", "check_claims.sh")
ASSET_PIPELINE_PY = os.path.join(REPO, "bin", "build_asset_pipeline.py")
JOURNAL_POSTS_PY = os.path.join(REPO, "bin", "build_journal_posts.py")

EXPECTED_PRIVACY_POSTS = {
    "13115959418939445327",
    "13199729329019031637",
    "13765953714521837768",
    "13222288603235618872",
    "13375982735844380758",
    "14883698989262770803",
    "14676224291064648272",
    "14640901784026485323",
    "13053660164394389584",
    "13582607130138120434",
    "13870459481523097800",
    "14942396303284441709",
    "13181905918145663063",
    "14966168407575302770",
}

EXPECTED_PRIVACY_FILES = {
    "14660503463249908311_0",
    "14660503463249908311_5",
    "14660503463249908311_8",
    "14660503463249908311_7",
}


def load_module(name: str, path: str, cwd: str | None = None):
    old_cwd = os.getcwd()
    try:
        if cwd is not None:
            os.chdir(cwd)
        spec = importlib.util.spec_from_file_location(name, path)
        assert spec is not None and spec.loader is not None
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod
    finally:
        os.chdir(old_cwd)


def parse_public_rules(path: str = PUBLIC_RULES_PATH) -> list[tuple[str, str, str]]:
    rules: list[tuple[str, str, str]] = []
    with open(path, encoding="utf-8") as fh:
        for lineno, line in enumerate(fh, 1):
            stripped = line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            parts = stripped.split("@@@")
            if len(parts) != 3:
                raise AssertionError(f"Line {lineno} in {path} must have 3 @@@-separated fields: {stripped!r}")
            rules.append((parts[0], parts[1], parts[2]))
    return rules


class TestPublicRulesSync(unittest.TestCase):
    def test_rules_compile_in_grep_ere_and_python_re(self) -> None:
        self.assertTrue(os.path.isfile(PUBLIC_RULES_PATH), f"Missing {PUBLIC_RULES_PATH}")
        rules = parse_public_rules()
        self.assertGreaterEqual(len(rules), 59)

        for category, pattern, why in rules:
            self.assertTrue(category, "Rule category must be non-empty")
            self.assertTrue(pattern, f"Rule pattern for {category} must be non-empty")
            self.assertTrue(why, f"Rule explanation for {category} must be non-empty")

            # Verify grep -E accepts the ERE pattern (exit 0 or 1; >=2 means invalid regex).
            proc = subprocess.run(
                ["grep", "-E", "--", pattern],
                input="",
                text=True,
                capture_output=True,
                check=False,
            )
            self.assertIn(
                proc.returncode,
                (0, 1),
                f"grep -E rejected pattern {pattern!r} (rc={proc.returncode}): {proc.stderr}",
            )

            # Verify Python re accepts the pattern after [[:space:]] -> \s translation.
            py_pattern = pattern.replace("[[:space:]]", r"\s")
            try:
                re.compile(py_pattern)
            except re.error as exc:
                self.fail(f"Python re rejected pattern {py_pattern!r} (from {pattern!r}): {exc}")

    def test_build_asset_pipeline_loads_all_privacy_blocklists(self) -> None:
        with tempfile.TemporaryDirectory() as other_cwd:
            mod = load_module("build_asset_pipeline_test", ASSET_PIPELINE_PY, cwd=other_cwd)

        self.assertEqual(len(mod.BANNED_POSTS), 14)
        self.assertEqual(mod.BANNED_POSTS, EXPECTED_PRIVACY_POSTS)
        self.assertEqual(len(mod.BANNED_FILES), 4)
        self.assertEqual(mod.BANNED_FILES, EXPECTED_PRIVACY_FILES)

        # Fail fast on missing or empty rules file.
        with tempfile.TemporaryDirectory() as tmp:
            missing = os.path.join(tmp, "missing.rules")
            with self.assertRaises(SystemExit) as cm:
                mod.load_privacy_blocklists(missing)
            self.assertEqual(cm.exception.code, 2)

            empty = os.path.join(tmp, "empty.rules")
            with open(empty, "w", encoding="utf-8") as fh:
                fh.write("# comment only\n\n")
            with self.assertRaises(SystemExit) as cm:
                mod.load_privacy_blocklists(empty)
            self.assertEqual(cm.exception.code, 2)

    def test_build_journal_posts_rejects_public_claims_and_accepts_clean_text(self) -> None:
        with tempfile.TemporaryDirectory() as other_cwd:
            mod = load_module("build_journal_posts_test", JOURNAL_POSTS_PY, cwd=other_cwd)

        # Verify SIEVE no longer duplicates the removed claim patterns.
        sieve_src = mod.SIEVE.pattern
        for removed in ("全球第一", "事实标准", "Go 微服务", "4,?733", "外观专利"):
            self.assertNotIn(removed, sieve_src)
        self.assertEqual(sieve_src.count("营收"), 1)
        self.assertEqual(sieve_src.count("营业额"), 1)

        sample_forbidden = [
            "我们发布了全球首款浴室机械臂原型，完成了首轮整机真机调试与闭环测试。",
            "这个开源项目已经成为社区事实标准，欢迎大家在仓库里提建议和反馈。",
            "团队目前已累计申请 5 项国家发明专利，并在今年完成了多轮工程验证。",
            "过去三年共完成了 48 项软著登记，持续迭代机器人控制固件。",
            "项目在偏远地区累计覆盖 631 户低保家庭，完成了现场测绘与改造工作。",
            "早期团队采用 Kafka 与 Go 微服务搭建后端架构，实现了高并发消息处理。",
            "我们在上海张江大赛拿下了全赛道总冠军，现场调试到凌晨三点终于跑通。",
            "活动当天吸引了 22,000+ 位线上观众围观，大家在弹幕里讨论了很多细节。",
            "测试服务器地址为 192.168.1.1，今天终于把部署脚本和监控面板都跑通了。",
            "我在 18 岁创立了第一家硬件工作室，开始独立负责结构设计与电路打样。",
            "之前在北京众绘虚拟现实实习期间担任创新研发总监，负责医疗仿真硬件。",
            "今年靠接外包赚到了人生第一桶金，大概 6 位数的样子，算是一个里程碑。",
        ]

        for idx, text in enumerate(sample_forbidden):
            item = {"id": f"900000{idx}", "date": "2025-06-01", "text": text}
            ok, reason = mod.eligible(item, set(), [], [], min_len=16)
            self.assertFalse(ok, f"Expected sample to be rejected: {text!r}")
            self.assertIn(reason, ("public-claim", "sieve"), f"Unexpected rejection reason {reason!r} for {text!r}")

        clean_item = {
            "id": "9999991",
            "date": "2025-06-01",
            "text": "今天在实验室完成了双臂机械臂的力控标定和视觉抓取闭环测试，抓取成功率稳定提升。",
        }
        ok, reason = mod.eligible(clean_item, set(), [], [], min_len=16)
        self.assertTrue(ok, f"Expected clean log entry to pass, got reason={reason!r}")
        self.assertEqual(reason, "ok")

        # Fail fast on missing or empty rules file.
        with tempfile.TemporaryDirectory() as tmp:
            missing = os.path.join(tmp, "missing.rules")
            with self.assertRaises(SystemExit) as cm:
                mod.load_public_claims(missing)
            self.assertEqual(cm.exception.code, 2)

            empty = os.path.join(tmp, "empty.rules")
            with open(empty, "w", encoding="utf-8") as fh:
                fh.write("# comment only\n\n")
            with self.assertRaises(SystemExit) as cm:
                mod.load_public_claims(empty)
            self.assertEqual(cm.exception.code, 2)

    def test_check_claims_sh_missing_public_rules_and_clean_evaluation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bin_dir = os.path.join(tmp, "bin")
            os.makedirs(bin_dir)
            for scope_dir in ("_pages", "_projects", "_news", "_posts", "_data"):
                os.makedirs(os.path.join(tmp, scope_dir))
            shutil.copy2(CHECK_CLAIMS_SH, os.path.join(bin_dir, "check_claims.sh"))

            # 1. Missing bin/check_claims.public.rules must exit 2.
            proc = subprocess.run(
                ["bash", os.path.join(bin_dir, "check_claims.sh"), "--quiet"],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 2, f"Expected exit 2, got {proc.returncode}: {proc.stderr}")
            self.assertIn("check_claims.public.rules", proc.stderr)

            # 2. With both public rules and a dummy private rules file, all rules evaluate cleanly.
            shutil.copy2(PUBLIC_RULES_PATH, os.path.join(bin_dir, "check_claims.public.rules"))
            with open(os.path.join(bin_dir, "check_claims.private.rules"), "w", encoding="utf-8") as fh:
                fh.write("# dummy private rule for test\n\nFORBIDDEN_NAME@@@__SYNTHETIC_TEST_TOKEN__@@@test\n")

            with open(os.path.join(tmp, "_posts", "2025-06-01-clean.md"), "w", encoding="utf-8") as fh:
                fh.write("---\ntitle: Clean\n---\n今天完成了机械臂抓取测试。\n")

            proc_clean = subprocess.run(
                ["bash", os.path.join(bin_dir, "check_claims.sh"), "--quiet"],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc_clean.returncode, 0, f"Expected exit 0, got {proc_clean.returncode}: {proc_clean.stdout}\n{proc_clean.stderr}")
            self.assertIn("rule errors: 0", proc_clean.stdout)

            # 3. Verify newly synced PRIVACY_POST / PRIVACY_FILE entries are caught by check_claims.sh.
            with open(os.path.join(tmp, "_posts", "2025-06-02-leak.md"), "w", encoding="utf-8") as fh:
                fh.write("---\ntitle: Leak\n---\n14942396303284441709\n14660503463249908311_7\n")

            proc_hit = subprocess.run(
                ["bash", os.path.join(bin_dir, "check_claims.sh"), "--quiet"],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc_hit.returncode, 1, f"Expected exit 1 on violation, got {proc_hit.returncode}")
            self.assertIn("2 violation(s) found", proc_hit.stdout)


if __name__ == "__main__":
    unittest.main(verbosity=2)
