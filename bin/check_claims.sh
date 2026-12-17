#!/usr/bin/env bash
# Content-compliance gate: scans published content for forbidden claims,
# forbidden role wording, wrong numbers, and privacy-blocked evidence.
#
# Every rule below traces to either
#   * views/resume_final.md 「已确认对外口径（本人 2026-10-13 定稿）」, or
#   * the owner's explicit privacy exclusions.
# Do not loosen a rule without the owner's say-so.
#
# Usage:
#   bin/check_claims.sh              # scan the published content tree
#   bin/check_claims.sh --quiet      # summary + exit status only
#
# Exit status: 0 = clean, 1 = violations found.
#
# Scope note: scans only what Jekyll actually publishes. README.md, docs/,
# AGENTS.md and the pages listed in _config.yml `exclude:` are skipped —
# wording in those files never reaches a visitor.
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

QUIET=0
[ "${1:-}" = "--quiet" ] && QUIET=1

# Content that gets published. _posts is listed even though it is currently
# empty, because the 开发者日志 stage fills it.
SCOPE=(_pages _projects _news _posts _data)

# Pages excluded from the build via _config.yml `exclude:`; not public.
EXCLUDE_FILES=(
  "_pages/about_einstein.md"
  "_pages/books.md"
  "_pages/dropdown.md"
  "_pages/plugins.md"
  "_pages/profiles.md"
  "_pages/publications.md"
  "_pages/repositories.md"
  "_pages/teaching.md"
)

# ---------------------------------------------------------------------------
# Public rules — committed in bin/check_claims.public.rules.
#
# Shared single source of truth for bin/check_claims.sh,
# bin/build_asset_pipeline.py, and bin/build_journal_posts.py.
# Format: <category>@@@<ERE regex>@@@<why / what to write instead>
# ---------------------------------------------------------------------------
PUBLIC_RULES_FILE="bin/check_claims.public.rules"
if [ ! -f "$PUBLIC_RULES_FILE" ]; then
  echo "check_claims: ABORTED — missing $PUBLIC_RULES_FILE" >&2
  echo "Restore $PUBLIC_RULES_FILE before trusting a pass." >&2
  exit 2
fi
RULES="$(cat "$PUBLIC_RULES_FILE")"

# ---------------------------------------------------------------------------
# Private rules — NOT committed.
#
# This repo is public (zhangzhenyao.com is served from 00make/00make.github.io,
# and a user-site repo has to be public for GitHub Pages). Two kinds of rule
# have to spell out a literal value in order to grep for it, and committing
# either kind would publish the very thing the rule exists to keep private:
#
#   1. personal identifiers — 学号, the monthly income figure, 统一社会信用代码;
#   2. FORBIDDEN_NAME rules for third parties whose name must never appear on
#      this site. Naming them here, in a public repo, would be the leak.
#
# They live in bin/check_claims.private.rules, which is gitignored. Format is
# identical to RULES above: category@@@regex@@@why
#
# The include is MANDATORY, not optional: if the file is missing the script
# exits 2 rather than reporting a false "clean". A privacy gate that silently
# degrades to a no-op is worse than no gate at all. (Consequence worth knowing:
# a fresh clone cannot run this gate until the private file is recreated.)
# ---------------------------------------------------------------------------
PRIVATE_RULES_FILE="bin/check_claims.private.rules"
if [ ! -f "$PRIVATE_RULES_FILE" ]; then
  echo "check_claims: ABORTED — missing $PRIVATE_RULES_FILE" >&2
  echo "That gitignored file holds the rules matching literal personal identifiers" >&2
  echo "(学号 / 单月收入 / 统一社会信用代码) plus the third-party name denylist." >&2
  echo "Without it the privacy gate cannot run, and reporting \"clean\" would be" >&2
  echo "meaningless. Restore it before trusting a pass." >&2
  exit 2
fi
RULES="$RULES
$(cat "$PRIVATE_RULES_FILE")"

report=$(mktemp)
trap 'rm -f "$report"' EXIT

total=0
rule_errors=0
rules_seen=0

while IFS= read -r line; do
  trimmed="${line#"${line%%[![:space:]]*}"}"
  [ -z "$trimmed" ] && continue
  case "$trimmed" in
    \#*) continue ;;
  esac

  # Split on the literal 3-char delimiter. `IFS='@@@' read` would NOT work here:
  # IFS treats each character separately, and more importantly the regex field
  # may itself contain "|" for ERE alternation.
  category="${line%%@@@*}"
  rest="${line#*@@@}"
  pattern="${rest%%@@@*}"
  why="${rest#*@@@}"

  # Guard 1 — the rule line must actually split into three fields. Without this,
  # a typo'd delimiter yields either pattern="" (matches every line, drowning the
  # report) or a truncated regex (matches nothing) — and both fail silently.
  if [ "$category" = "$line" ] || [ "$why" = "$rest" ]; then
    echo "RULE ERROR: malformed rule (want category@@@regex@@@why): $line" >&2
    rule_errors=$((rule_errors + 1))
    continue
  fi

  hits=$(grep -rnE --include='*.md' --include='*.yml' -- "$pattern" "${SCOPE[@]}" 2>/dev/null)
  rc=$?
  rules_seen=$((rules_seen + 1))
  # Guard 2 — grep exits 2 on a malformed regex. Never swallow that: an invalid
  # pattern would otherwise look identical to "no violations found".
  if [ "$rc" -gt 1 ]; then
    echo "RULE ERROR: invalid ERE /$pattern/ (grep exit $rc)" >&2
    rule_errors=$((rule_errors + 1))
    continue
  fi

  # Drop hits from pages that are excluded from the build.
  for f in "${EXCLUDE_FILES[@]}"; do
    hits=$(printf '%s\n' "$hits" | grep -v "^$f:")
  done
  hits=$(printf '%s\n' "$hits" | grep -v '^$' || true)
  [ -z "$hits" ] && continue

  n=$(printf '%s\n' "$hits" | wc -l | tr -d ' ')
  total=$((total + n))

  if [ "$QUIET" = "0" ]; then
    {
      echo "── $category  /$pattern/   [$n hit(s)]"
      echo "   why: $why"
      printf '%s\n' "$hits" | sed 's/^/   /' | cut -c1-200
      echo
    } >>"$report"
  fi
done <<<"$RULES"

[ "$QUIET" = "0" ] && cat "$report"

echo "────────────────────────────────────────"
echo "rules evaluated: $rules_seen   rule errors: $rule_errors"
if [ "$rule_errors" -gt 0 ]; then
  echo "check_claims: ABORTED — $rule_errors rule(s) failed to evaluate."
  echo "A green result is meaningless while any rule is broken; fix the rule table first."
  exit 2
fi
if [ "$total" -eq 0 ]; then
  echo "check_claims: clean — 0 violations across ${SCOPE[*]}"
  exit 0
fi
echo "check_claims: $total violation(s) found"
echo "Pre-existing hits in about.md / awards.md / press.md / cv.yml are exactly the"
echo "Stage 1 fact-correction worklist; across the campaign this count must only fall."
exit 1
