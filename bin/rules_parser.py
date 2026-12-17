#!/usr/bin/env python3
"""Shared parser for @@@-delimited claims rules and #-commented denylist files.

Single Python implementation of:
  - @@@-delimited rule parsing (blank/# comment skipping, whitespace stripping,
    and fail-closed field-count validation)
  - #-commented denylist parsing
  - POSIX [[:space:]] to Python \\s regex translation and compilation
"""

from __future__ import annotations

import os
import re


def translate_ere(pattern: str) -> str:
    """Translate POSIX ERE [[:space:]] character classes to Python \\s."""
    return pattern.replace("[[:space:]]", r"\s")


def compile_pattern(pattern: str) -> re.Pattern[str]:
    """Translate and compile an ERE pattern for Python re, raising ValueError on error."""
    py_pattern = translate_ere(pattern)
    try:
        return re.compile(py_pattern)
    except re.error as exc:
        raise ValueError(f"invalid regex {pattern!r} ({exc})") from exc


def parse_rules_file(path: str, *, exact_fields: bool = False) -> list[tuple[str, str, str]]:
    """Parse an @@@-delimited rules file into (kind, value, why) tuples.

    Raises:
        FileNotFoundError: If ``path`` does not exist or is not a regular file.
        ValueError: If any non-blank, non-comment line has an invalid field count.
    """
    if not os.path.isfile(path):
        raise FileNotFoundError(f"missing rules file {path}")

    rules: list[tuple[str, str, str]] = []
    with open(path, encoding="utf-8") as fh:
        for lineno, line in enumerate(fh, 1):
            stripped = line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            parts = stripped.split("@@@")
            if exact_fields:
                if len(parts) != 3:
                    raise ValueError(
                        f"line {lineno} in {path} must have 3 @@@-separated fields: {stripped!r}"
                    )
            elif len(parts) < 3:
                raise ValueError(f"malformed rule in {path} (line {lineno}): {stripped}")
            kind = parts[0].strip()
            value = parts[1].strip()
            why = "@@@".join(parts[2:]).strip()
            rules.append((kind, value, why))
    return rules


def parse_denylist_file(path: str) -> list[str]:
    """Parse a #-commented denylist file into stripped non-empty entries.

    Raises:
        FileNotFoundError: If ``path`` does not exist or is not a regular file.
    """
    if not os.path.isfile(path):
        raise FileNotFoundError(f"missing denylist file {path}")

    entries: list[str] = []
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            entry = line.split("#", 1)[0].strip()
            if entry:
                entries.append(entry)
    return entries
