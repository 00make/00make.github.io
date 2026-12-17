#!/usr/bin/env python3
"""Stage 2 selector: join resume_assets.json evidence -> on-disk Moments media,
apply the privacy blocklist, bucket into hero/proof, emit the transform plan."""
import json, os, re, sys, glob, collections

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIB = os.environ.get("RESUME_LIB", os.path.expanduser("~/Downloads/个人履历资产库"))
MEDIA = os.path.join(LIB, "evidence/sns_self_export/media")
FRAMES = os.path.join(LIB, "evidence/frames")
OUT = os.environ.get("STAGE2_OUT", os.path.expanduser("~/.stage2"))

PUBLIC_RULES = os.path.join(REPO, "bin", "check_claims.public.rules")
PRIVATE_RULES = os.path.join(REPO, "bin", "check_claims.private.rules")
PRIVATE_DENY = os.path.join(REPO, "bin", "journal_denylist.private.txt")


def load_privacy_blocklists(path=PUBLIC_RULES):
    if not os.path.isfile(path):
        print(f"FATAL: missing public rules file {path}", file=sys.stderr)
        sys.exit(2)
    banned_posts, banned_files = set(), set()
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            stripped = line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            parts = stripped.split("@@@")
            if len(parts) < 3:
                print(f"FATAL: malformed rule in {path}: {stripped}", file=sys.stderr)
                sys.exit(2)
            kind, value = parts[0], parts[1]
            if kind == "PRIVACY_POST":
                banned_posts.add(value)
            elif kind == "PRIVACY_FILE":
                banned_files.add(value)
    if not banned_posts or not banned_files:
        print(f"FATAL: empty privacy blocklists in {path}", file=sys.stderr)
        sys.exit(2)
    return banned_posts, banned_files


def load_private(rules_path=PRIVATE_RULES, deny_path=PRIVATE_DENY):
    for label, path in (("private rules", rules_path), ("private denylist", deny_path)):
        if not os.path.isfile(path):
            print(f"FATAL: missing {label} file {path} — refusing to run.", file=sys.stderr)
            sys.exit(2)

    private_posts, private_files = set(), set()
    alt_deny = []
    with open(rules_path, encoding="utf-8") as fh:
        for line in fh:
            stripped = line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            parts = stripped.split("@@@")
            if len(parts) < 3:
                print(f"FATAL: malformed rule in {rules_path}: {stripped}", file=sys.stderr)
                sys.exit(2)
            kind, value = parts[0].strip(), parts[1].strip()
            if kind in ("FORBIDDEN_NAME", "PRIVACY_STRING") and value:
                py_pattern = value.replace("[[:space:]]", r"\s")
                try:
                    alt_deny.append(re.compile(py_pattern))
                except re.error as exc:
                    print(f"FATAL: invalid regex in {rules_path}: {value!r} ({exc})", file=sys.stderr)
                    sys.exit(2)
            elif kind == "PRIVACY_POST" and value:
                private_posts.add(value)
            elif kind == "PRIVACY_FILE" and value:
                private_files.add(value)

    with open(deny_path, encoding="utf-8") as fh:
        for line in fh:
            entry = line.split("#", 1)[0].strip()
            if not entry:
                continue
            if "_" in entry:
                private_files.add(entry)
            else:
                private_posts.add(entry)

    if not alt_deny:
        print(
            f"FATAL: private rules file {rules_path} has no FORBIDDEN_NAME/PRIVACY_STRING entries — refusing to run.",
            file=sys.stderr,
        )
        sys.exit(2)
    if not private_posts and not private_files:
        print(f"FATAL: private denylist file {deny_path} is empty — refusing to run.", file=sys.stderr)
        sys.exit(2)
    return private_posts, private_files, alt_deny


# Whole-post and per-file bans loaded from bin/check_claims.public.rules.
BANNED_POSTS, BANNED_FILES = load_privacy_blocklists()
# Populated at runtime from gitignored bin/check_claims.private.rules via load_private().
ALT_DENY = []

CAT_SLUG = {
    "机器人硬件": "robot", "媒体IP": "media", "竞赛荣誉": "award",
    "项目经历": "project", "公司商业": "company", "演讲布道": "talk",
    "知识产权": "ip", "媒体曝光": "press", "知产资质": "qual",
    "行业背书": "endorse",
}
Q90 = {"证书", "海报", "PPT", "截图", "奖杯"}


def redact(s, alt_deny=None):
    s = re.sub(r"\s+", " ", s or "").strip()
    patterns = ALT_DENY if alt_deny is None else alt_deny
    for d in patterns:
        if isinstance(d, re.Pattern):
            s = d.sub("［已隐去］", s)
        else:
            s = re.sub(d.replace("[[:space:]]", r"\s"), "［已隐去］", s)
    s = re.sub(r"[|｜]", " · ", s)
    s = s.replace('"', "'").replace("\t", " ")
    return s[:150]


def main():
    private_posts, private_files, alt_deny = load_private()
    banned_posts = BANNED_POSTS | private_posts
    banned_files = BANNED_FILES | private_files

    with open(os.path.join(LIB, "resume_assets.json"), encoding="utf-8") as fh:
        assets = json.load(fh)["assets"]
    disk = collections.defaultdict(list)
    for p in glob.glob(os.path.join(MEDIA, "*.jpg")):
        b = os.path.basename(p)
        m = re.match(r"^(\d+)_(\d+)\.jpg$", b)
        if m:
            disk[m.group(1)].append((int(m.group(2)), p))
    for k in disk:
        disk[k].sort()

    rows, dropped = [], collections.Counter()
    for i, x in enumerate(assets):
        e = x["evidence"]
        posts = ([str(e["post_id"])] if e.get("post_id") else []) + \
                [str(p) for p in (e.get("post_ids") or [])]
        seen, files, allowed_posts = set(), [], set()
        for p in posts:
            if p in seen:
                continue
            seen.add(p)
            if p in banned_posts:
                dropped["banned_post"] += len(disk.get(p, []))
                continue
            for idx, path in disk.get(p, []):
                key = "%s_%d" % (p, idx)
                if key in banned_files:
                    dropped["banned_file"] += 1
                    continue
                files.append((p, idx, path))
                allowed_posts.add(p)
        if not files:
            continue
        vf = e.get("visible_facts") or []
        atype = (e.get("asset_type") or "").strip()
        score = (2 if e.get("image_verified") else 0) + \
                (1 if x.get("star_details") else 0) + \
                (1 if atype in Q90 else 0) + \
                min(int(e.get("total_likes") or 0) / 100.0, 4)
        year = (x.get("start_date") or "0000")[:4]
        cat = CAT_SLUG.get(x["category"], "misc")
        n_posts = len(allowed_posts)
        for n, (pid, idx, path) in enumerate(files):
            # Positional fact->image matching is only credible inside a single-post
            # asset; merged multi-post assets misalign and get a generic caption.
            trust = n_posts == 1 and vf
            alt = redact(vf[n], alt_deny) if trust and n < len(vf) else ""
            rows.append({
                "asset": i, "year": year, "cat": cat, "title": redact(x["title"], alt_deny),
                "post": pid, "idx": idx, "src": os.path.relpath(path, LIB),
                "atype": atype, "q": 90 if atype in Q90 else 82,
                "score": round(score, 2), "alt": alt, "n_img": len(files),
                "alt_src": ("positional" if len(vf) == len(files) else "partial")
                           if trust else "generic",
            })

    # Hero bucket: top-ranked assets, 1 image each, capped at 150.
    by_asset = collections.defaultdict(list)
    for r in rows:
        by_asset[r["asset"]].append(r)
    ranked = sorted(by_asset.values(), key=lambda rs: -rs[0]["score"])
    hero_keys = set()
    for rs in ranked:
        if len(hero_keys) >= 150:
            break
        rs.sort(key=lambda r: (r["q"] != 90, r["idx"]))
        hero_keys.add((rs[0]["asset"], rs[0]["post"], rs[0]["idx"]))
    for r in rows:
        r["bucket"] = "hero" if (r["asset"], r["post"], r["idx"]) in hero_keys else "proof"
        stem = "%03d-%s-%s_%s-%d" % (r["asset"], r["year"], r["cat"], r["post"], r["idx"])
        r["dest"] = ("assets/img/journal/" if r["bucket"] == "hero" else "assets/proof/") + stem + ".jpg"

    os.makedirs(OUT, exist_ok=True)
    missing = [r for r in rows if not os.path.isfile(os.path.join(LIB, r["src"]))]
    rows = [r for r in rows if os.path.isfile(os.path.join(LIB, r["src"]))]
    with open(os.path.join(OUT, "plan.tsv"), "w") as f:
        f.write("\t".join(["asset", "year", "cat", "title", "post", "idx", "src",
                           "atype", "q", "bucket", "dest", "alt", "n_img", "alt_src"]) + "\n")
        for r in rows:
            f.write("\t".join(str(r[k]) for k in ["asset", "year", "cat", "title", "post",
                       "idx", "src", "atype", "q", "bucket", "dest", "alt", "n_img",
                       "alt_src"]) + "\n")
    print("missing on disk:", len(missing))

    print("planned images :", len(rows))
    print("hero :", sum(1 for r in rows if r["bucket"] == "hero"),
          "| proof :", sum(1 for r in rows if r["bucket"] == "proof"))
    print("assets with images :", len(by_asset))
    print("dropped:", dict(dropped))
    print("empty alt :", sum(1 for r in rows if not r["alt"]))
    print("alt_src :", collections.Counter(r["alt_src"] for r in rows).most_common())
    print("hero w/ alt:", sum(1 for r in rows if r["bucket"] == "hero" and r["alt"]))
    print("by cat :", collections.Counter(r["cat"] for r in rows).most_common())
    print("by atype:", collections.Counter(r["atype"] for r in rows).most_common())
    tb = sum(os.path.getsize(os.path.join(LIB, r["src"])) for r in rows)
    print("source bytes : %.1f MB" % (tb / 1048576))


if __name__ == "__main__":
    main()
