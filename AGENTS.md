# Agent Guidelines for al-folio (v1.x)

**This file is the authoritative entry point for coding agents working in this repo.** Read it before making any change. It is intentionally short and tool-neutral; it links to the one place each longer-form fact lives.

`al-folio` v1.x is a **thin Jekyll starter, not a theme**. This repo owns starter wiring, example content, docs, and cross-plugin tests. All runtime — layouts, includes, Sass, Liquid tags, filters, feature JS — lives in versioned gems published under [`al-org-dev`](https://github.com/al-org-dev).

## Route your change

Find your change on the left; edit only what is on the right.

| Your change                                                                                                              | Goes in                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Dependency pin, plugin activation, feature flag                                                                          | this repo: `Gemfile` **and** `_config.yml` (both — see below)                                                 |
| Example/demo content, bibliography, data files                                                                           | this repo: `_pages`, `_posts`, `_projects`, `_news`, `_teachings`, `_books`, `_data`                          |
| Documentation                                                                                                            | this repo: `docs/` (long-form) or this file (agent rules)                                                     |
| Cross-plugin integration test, visual parity test                                                                        | this repo: `test/integration_*.sh`, `test/visual/`                                                            |
| Plugin catalog metadata                                                                                                  | this repo: `_data/featured_plugins.yml`                                                                       |
| A layout, include, or Sass partial                                                                                       | the owning gem — start with `al_folio_core`                                                                   |
| A Liquid tag or filter, or what a tag renders                                                                            | the gem that registers it — see the [delegation table](docs/ARCHITECTURE.md#wrapper-to-tag-to-gem-delegation) |
| Feature behavior (search, math, charts, comments, cookies, icons, CV, distill, analytics, images, newsletter, citations) | that feature's gem — see [`docs/BOUNDARIES.md`](docs/BOUNDARIES.md)                                           |
| Component/unit test for gem-owned behavior                                                                               | the owning gem, not here                                                                                      |
| A feature with no existing owner                                                                                         | open a plugin proposal issue first, then a standalone plugin repo                                             |

[`docs/BOUNDARIES.md`](docs/BOUNDARIES.md) is the authoritative area-to-gem table. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) explains how the pieces connect.

## Stop sign

**In upstream `al-folio`, creating any of these paths in the starter belongs in a gem instead:**

```
_layouts/   _includes/   _sass/   _scripts/   assets/tailwind/   tailwind.config.js   assets/webfonts/
```

`npm run lint:style-contract` (defined in `package.json`) is an optional upstream local script — **not** an active CI gate in this repository — that checks those paths and rejects `build:css` / `build:tailwind` npm scripts. Because this repo is a deployed personal site rather than the upstream starter, it intentionally includes local overrides under `_layouts/` and `_includes/` (tracked in `.al-folio-overrides.yml`). Do not add a local Tailwind or CSS build pipeline, and prefer gem-owned behavior unless a local override is needed — see [local overrides: your site vs. this repo](docs/ARCHITECTURE.md#local-overrides-your-site-vs-this-repo).

## Three failures that produce no error message

Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#failure-modes-that-produce-no-error-message) for the full explanation. The short version:

1. **Features fail silently.** A feature renders only when its gem is loaded _and_ its flag is on _and_ the page opts in. Otherwise the Liquid tag emits an empty string — no warning, no error.
2. **`Gemfile` and `_config.yml` are two lists that must agree.** A plugin in only one of them is inert. Adding or removing a plugin means editing both. Repo dirs use hyphens (`al-folio-core`); gem/plugin ids use underscores (`al_folio_core`).
3. **This repo is a deployed personal site, not the upstream starter, so its baseurl is blank.** `_config.yml` sets `url: https://zhangzhenyao.com` with `baseurl:` empty and a `CNAME` of `zhangzhenyao.com`; `deploy.yml` runs a plain `bundle exec jekyll build`. Write asset and page links as root-absolute (`/assets/img/...`, `/awards/`) with no `/al-folio` prefix. The Docker dev server serves `http://localhost:8080/` — not `http://localhost:8080/al-folio/`. (Upstream `alshedivat/al-folio` does use `/al-folio`; if you are reading docs written for upstream, discount that prefix here.)

## Validated local command set

Run from the repo root, in this order (local `bundle install` and Jekyll checks target Ruby 3.3, matching CI):

```bash
bundle install
npm ci
npm run lint:prettier
pip install pre-commit
pre-commit run --all-files
bundle exec jekyll build
npx --yes pagefind --site _site
bin/check_internal_links.sh _site
python3 bin/check_asset_hygiene.py --site _site
python3 -m unittest discover -s test -p 'test_*.py' -v
bash test/integration_security_excludes.sh
npm run test:csp
bash test/integration_comments.sh
bash test/integration_plugin_toggles.sh
bash test/integration_distill.sh
bash test/integration_bootstrap_compat.sh
bash test/integration_upgrade_cli.sh
bash test/integration_css_minify.sh
bash test/integration_new_plugins.sh
npx playwright install chromium webkit
npm run test:visual
bundle exec al-folio upgrade audit
bundle exec al-folio upgrade overrides audit
bundle exec al-folio upgrade report
docker compose up -d
curl -fsS http://127.0.0.1:8080/ >/dev/null
bin/check_internal_links.sh
docker compose logs --tail=80
docker compose down
```

Site regression suites (`python3 -m unittest discover -s test -p 'test_*.py' -v`, `bash test/integration_security_excludes.sh`, and `npm run test:csp`) are enforced by `.github/workflows/site-tests.yml`, and `bash test/integration_upgrade_cli.sh` is enforced by `.github/workflows/upgrade-check.yml`; run the other `test/integration_*.sh` scripts locally as relevant to the areas your change touches. For this personal site's blank `baseurl`, run `npx --yes pagefind --site _site`, `bin/check_internal_links.sh _site`, and `python3 bin/check_asset_hygiene.py --site _site` after a plain `bundle exec jekyll build` (matching `deploy.yml` and `asset-hygiene.yml`), or run `bin/check_internal_links.sh` with no arguments while `docker compose up -d` is running to copy `_site` from the container. Docker note: v1 uses `/srv/jekyll/bin/entry_point.sh` and serves from container-local `/tmp/_site` to avoid host bind-mount write deadlocks.

## Before you open a PR

- Keep starter work here; route runtime behavior to the owning plugin repo.
- Run `npm run lint:prettier` (Prettier with `@shopify/prettier-plugin-liquid`, `printWidth: 150`). Run `npm run format:prettier` to fix formatting.
- Run `pre-commit run --all-files` (install with `pip install pre-commit`; run `pre-commit install` to enable local git hooks). CI enforces all hooks in `.pre-commit-config.yaml` on pull requests and pushes to `main`/`master`.
- Run `python3 -m unittest discover -s test -p 'test_*.py' -v`, `bash test/integration_security_excludes.sh`, and `npm run test:csp` (after `bundle exec jekyll build`) to match `.github/workflows/site-tests.yml`.
- Run `python3 bin/check_asset_hygiene.py --site _site` and `bin/check_internal_links.sh _site` after a plain `bundle exec jekyll build` (blank `baseurl`), or `bin/check_internal_links.sh` against the running Docker container, to verify static asset hygiene, internal links, and assets before pushing.
- Keep docs aligned with v1 ownership, and keep each fact in one place — link rather than restate.
- If you create or keep local overrides of plugin-owned files, run `bundle exec al-folio upgrade overrides audit` and commit `.al-folio-overrides.yml` after review.

## Further reading

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — how the starter and gems fit together, silent failure modes, the v1 config contract, local overrides.
- [`docs/BOUNDARIES.md`](docs/BOUNDARIES.md) — authoritative area-to-gem ownership table and PR triage playbook.
- [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) — contributor workflow and agent tooling.
- [`docs/README.md`](docs/README.md) — index of all user and maintainer guides.
- `.agents/skills/al-folio-bootstrap/SKILL.md` — new-site setup workflow.
- `.agents/skills/al-folio-v1-migration/SKILL.md` — customized-fork migration and override drift auditing.
- `.codex/skills` and `.claude/skills` are symlinks to `.agents/skills` for agent-specific discovery.
