#!/usr/bin/env bash
set -euo pipefail

tmp_dir="$(mktemp -d)"
tmp_default_site="${tmp_dir}/site-default"
tmp_giscus_override="${tmp_dir}/giscus-override.yml"
tmp_giscus_site="${tmp_dir}/site-giscus"
tmp_disqus_override="${tmp_dir}/disqus-override.yml"
tmp_disqus_site="${tmp_dir}/site-disqus"

cleanup() {
  rm -rf "${tmp_dir}"
}
trap cleanup EXIT

find_built_post() {
  local site_dir="$1"
  local post_html
  post_html="$(find "${site_dir}/blog" -mindepth 3 -maxdepth 3 -name 'index.html' -path '*/blog/[0-9][0-9][0-9][0-9]/*/index.html' | sort | head -n 1)"
  if [[ -z "${post_html}" || ! -f "${post_html}" ]]; then
    echo "could not locate any built blog post under ${site_dir}/blog" >&2
    exit 1
  fi
  printf '%s\n' "${post_html}"
}

# 1. Default config ships placeholder category_id (*_TODO): Giscus script must be omitted.
bundle exec jekyll build -d "${tmp_default_site}" >/dev/null
default_post="$(find_built_post "${tmp_default_site}")"

if grep -q 'https://giscus.app/client.js' "${default_post}"; then
  echo "unexpected giscus client.js emitted with placeholder category_id in ${default_post}" >&2
  exit 1
fi
if grep -q 'giscus comments misconfigured' "${default_post}"; then
  echo "unexpected giscus misconfiguration warning in ${default_post}" >&2
  exit 1
fi

# 2. Valid category_id override: Giscus script must be emitted cleanly.
cat >"${tmp_giscus_override}" <<'YAML'
giscus:
  repo: 00make/00make.github.io
  repo_id: MDEwOlJlcG9zaXRvcnkyNTYyNTU2NjQ=
  category: Comments
  category_id: DIC_kwDOExampleValid
YAML

bundle exec jekyll build --config "_config.yml,${tmp_giscus_override}" -d "${tmp_giscus_site}" >/dev/null
giscus_post="$(find_built_post "${tmp_giscus_site}")"

grep -q 'https://giscus.app/client.js' "${giscus_post}"
if grep -q 'giscus comments misconfigured' "${giscus_post}"; then
  echo "unexpected giscus misconfiguration warning in ${giscus_post}" >&2
  exit 1
fi

# 3. Disqus enabled while default Giscus category_id still has _TODO: Disqus must remain active.
cat >"${tmp_disqus_override}" <<'YAML'
disqus_shortname: al-folio-example
defaults:
  - scope:
      path: ""
      type: posts
    values:
      disqus_comments: true
      giscus_comments: false
YAML

bundle exec jekyll build --config "_config.yml,${tmp_disqus_override}" -d "${tmp_disqus_site}" >/dev/null
disqus_post="$(find_built_post "${tmp_disqus_site}")"

grep -q 'id="disqus_thread"' "${disqus_post}"
grep -q '.disqus.com/embed.js' "${disqus_post}"
if grep -q 'https://giscus.app/client.js' "${disqus_post}"; then
  echo "unexpected giscus client.js emitted in Disqus-only test ${disqus_post}" >&2
  exit 1
fi

echo "comments integration checks passed"
