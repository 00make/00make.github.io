---
layout: default
permalink: /blog/
title: 日志
nav: true
nav_order: 7
pagination:
  enabled: true
  collection: posts
  permalink: /page/:num/
  per_page: 10
  sort_field: date
  sort_reverse: true
  trail:
    before: 1 # The number of links before the current page
    after: 3 # The number of links after the current page
---

{% assign t = site.data.i18n[site.lang] | default: site.data.i18n['zh-CN'] %}
<div class="post">

{% assign blog_name_size = site.blog_name | size %}
{% assign blog_description_size = site.blog_description | size %}

{% if blog_name_size > 0 or blog_description_size > 0 %}

  <div class="header-bar">
    <h1>{{ site.blog_name }}</h1>
    <h2>{{ site.blog_description }}</h2>
    <p class="mt-3 mb-0">
      <a href="/feed.xml" aria-label="RSS 订阅"><i class="fa-solid fa-rss fa-sm" aria-hidden="true"></i> RSS 订阅</a>
    </p>
  </div>
  {% endif %}

  <style>
    .blog-year-nav {
      border-bottom: 1px solid var(--global-divider-color);
      padding: 0.75rem 0;
    }

    .blog-year-nav__track {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      overflow-x: auto;
      flex-wrap: nowrap;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
    }

    @media (max-width: 640px) {
      .blog-year-nav__track {
        justify-content: flex-start;
      }
    }

    .blog-year-nav__track::-webkit-scrollbar {
      display: none;
    }

    .blog-year-nav__label {
      flex-shrink: 0;
      white-space: nowrap;
      font-size: 0.8125rem;
      color: var(--global-text-color-light);
      margin-right: 0.125rem;
    }

    .blog-year-nav__pill {
      flex-shrink: 0;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      padding: 0.28rem 0.75rem;
      border-radius: 9999px;
      font-size: 0.8125rem;
      line-height: 1.4;
      text-decoration: none !important;
      color: var(--global-text-color);
      border: 1px solid var(--global-divider-color);
      background-color: transparent;
      transition:
        color 0.15s ease,
        border-color 0.15s ease,
        background-color 0.15s ease;
    }

    .blog-year-nav__pill:hover,
    .blog-year-nav__pill:focus-visible {
      color: var(--global-theme-color);
      border-color: color-mix(in srgb, var(--global-theme-color) 48%, transparent);
      background-color: color-mix(in srgb, var(--global-theme-color) 8%, transparent);
    }

    .blog-pagination-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 0.75rem 1rem;
      margin-top: 1.25rem;
      margin-bottom: 1.5rem;
    }

    .blog-pagination-bar .af-pagination {
      margin-top: 0;
      margin-bottom: 0;
    }

    .blog-pagination-status {
      margin: 0;
      font-size: 0.875rem;
      color: var(--global-text-color-light);
      white-space: nowrap;
    }
  </style>

{% assign seen_years = "" %}
  <nav class="blog-year-nav" aria-label="按年份快速跳转归档">
    <div class="blog-year-nav__track">
      <span class="blog-year-nav__label"><i class="fa-solid fa-calendar fa-sm" aria-hidden="true"></i> 年份归档</span>
      {% for post in site.posts %}
        {% assign post_year = post.date | date: "%Y" %}
        {% assign year_token = "|" | append: post_year | append: "|" %}
        {% unless seen_years contains year_token %}
          {% assign seen_years = seen_years | append: year_token %}
          <a class="blog-year-nav__pill" href="{{ post_year | prepend: '/blog/' | append: '/' | relative_url }}">{{ post_year }}</a>
        {% endunless %}
      {% endfor %}
    </div>
  </nav>

{% assign post_years_str = "" %}
{% for post in site.posts %}
{% assign post_year = post.date | date: "%Y" %}
{% unless post_years_str contains post_year %}
    {% if post_years_str != "" %}
      {% assign post_years_str = post_years_str | append: "," %}
    {% endif %}
    {% assign post_years_str = post_years_str | append: post_year %}
{% endunless %}
{% endfor %}
{% assign post_years = post_years_str | split: "," %}

{% if site.display_tags and site.display_tags.size > 0 or site.display_categories and site.display_categories.size > 0 or post_years.size > 0 %}

  <div class="tag-category-list">
    <ul class="p-0 m-0">
      {% include blog_taxonomy_links.liquid items=site.display_tags base_path='/blog/tag/' icon_class='fa-solid fa-hashtag fa-sm' variant='list' %}
      {% if site.display_categories.size > 0 and site.display_tags.size > 0 %}
        <li aria-hidden="true">&bull;</li>
      {% endif %}
      {% include blog_taxonomy_links.liquid items=site.display_categories base_path='/blog/category/' icon_class='fa-solid fa-tag fa-sm' variant='list' %}
    </ul>
    {% if post_years.size > 0 %}
    <ul class="p-0 m-0 blog-year-list">
      {% for y in post_years %}
        <li>
          <i class="fa-solid fa-calendar fa-sm"></i> <a href="{{ y | prepend: '/blog/' | append: '/' | relative_url }}">{{ y }}</a>
        </li>
      {% endfor %}
    </ul>
    {% endif %}
  </div>
  {% endif %}

{% assign featured_posts = site.posts | where: "featured", "true" %}
{% if featured_posts.size > 0 %}
<br>

<div class="container featured-posts">
{% assign is_even = featured_posts.size | modulo: 2 %}
<div class="row row-cols-1 row-cols-md-{% if featured_posts.size <= 2 or is_even == 0 %}2{% else %}3{% endif %}">
{% for post in featured_posts %}
<div class="col mb-4">
<a href="{{ post.url | relative_url }}">
<div class="card hoverable">
<div class="row g-0">
<div class="col-md-12">
<div class="card-body">
<div class="float-right">
<i class="fa-solid fa-thumbtack fa-xs"></i>
</div>
<h3 class="card-title text-lowercase">{{ post.title }}</h3>
<p class="card-text">{{ post.description }}</p>

                    {% if post.external_source == blank %}
                      {% assign raw_text = post.content %}
                    {% else %}
                      {% assign raw_text = post.feed_content %}
                    {% endif %}
                    {% assign plain_text = raw_text | strip_html | strip_newlines | remove: " " | remove: "	" | remove: "　" %}
                    {% assign char_count = plain_text | size %}
                    {% assign read_time = char_count | plus: 399 | divided_by: 400 %}
                    {% if read_time < 1 %}
                      {% assign read_time = 1 %}
                    {% endif %}
                    {% assign year = post.date | date: "%Y" %}
                    {% assign post_lang = post.lang | default: 'zh' | downcase %}
                    {% if post_lang contains 'en' %}
                      {% assign post_lang_label = 'EN' %}
                      {% assign post_lang_badge_class = 'badge badge-primary' %}
                    {% else %}
                      {% assign post_lang_label = '中文' %}
                      {% assign post_lang_badge_class = 'badge badge-secondary' %}
                    {% endif %}

                    <p class="post-meta">
                      <span class="{{ post_lang_badge_class }} mr-1">{{ post_lang_label }}</span>
                      {{ t.reading_time.prefix }} {% include blog_post_read_time.liquid post=post %} {{ t.reading_time.suffix }}{% if char_count > 200 %} <span class="blog-longform-badge">长文</span>{% endif %} &nbsp; &middot; &nbsp;
                      <a href="{{ year | prepend: '/blog/' | append: '/' | relative_url }}">
                        <i class="fa-solid fa-calendar fa-sm"></i> {{ year }} </a>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </a>
        </div>
      {% endfor %}
      </div>
    </div>
    <hr>

{% endif %}

{% if page.pagination.enabled %}
{% assign postlist = paginator.posts %}
{% else %}
{% assign postlist = site.posts %}
{% endif %}

{% assign page_years_str = "" %}
{% assign page_tags_str = "" %}
{% for post in postlist %}
{% assign py = post.date | date: "%Y" %}
{% unless page_years_str contains py %}
    {% if page_years_str != "" %}
      {% assign page_years_str = page_years_str | append: "," %}
    {% endif %}
    {% assign page_years_str = page_years_str | append: py %}
{% endunless %}
{% for t in post.tags %}
    {% assign t_marker = "|" | append: t | append: "|" %}
    {% unless page_tags_str contains t_marker %}
      {% assign page_tags_str = page_tags_str | append: t_marker %}
    {% endunless %}
{% endfor %}
{% endfor %}
{% assign page_years = page_years_str | split: "," %}
{% assign page_tags = page_tags_str | split: "|" | uniq %}

<style>
  .blog-year-list {
    border-top: 1px dashed var(--global-divider-color);
  }
  .blog-year-list li,
  .blog-year-list p {
    padding: 0.55rem 0.4rem !important;
  }
  .blog-longform-badge {
    display: inline-block;
    padding: 0.1rem 0.45rem;
    font-size: 0.75rem;
    line-height: 1.3;
    font-weight: 500;
    border-radius: 999px;
    background-color: var(--a11y-accent-bg, var(--global-theme-color));
    color: var(--a11y-on-accent, #ffffff);
    vertical-align: baseline;
  }
  .blog-filter-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
    margin: 1.25rem 0 0.5rem;
    padding: 0.75rem 0.9rem;
    border: 1px solid var(--global-divider-color);
    border-radius: 0.5rem;
    background-color: var(--global-card-bg-color);
  }
  .blog-filter-input,
  .blog-filter-select {
    font-size: 0.875rem;
    padding: 0.4rem 0.65rem;
    border: 1px solid var(--global-divider-color);
    border-radius: 0.375rem;
    background-color: var(--global-bg-color);
    color: var(--global-text-color);
  }
  .blog-filter-input {
    flex: 1 1 220px;
    min-width: 180px;
  }
  .blog-filter-select {
    flex: 0 1 auto;
  }
  .blog-filter-check {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin: 0;
    font-size: 0.875rem;
    color: var(--global-text-color);
    cursor: pointer;
    user-select: none;
  }
  .blog-filter-reset {
    font-size: 0.8125rem;
    padding: 0.35rem 0.65rem;
    border: 1px solid var(--global-divider-color);
    border-radius: 0.375rem;
    background-color: transparent;
    color: var(--global-theme-color);
    cursor: pointer;
  }
  .blog-filter-reset:hover {
    background-color: var(--global-theme-color);
    color: var(--global-hover-text-color, #fff);
  }
  .blog-filter-status {
    margin-left: auto;
    font-size: 0.8125rem;
    color: var(--global-text-color-light);
  }
  .blog-filter-empty {
    text-align: center;
    padding: 2rem 1rem;
    color: var(--global-text-color-light);
  }
</style>

<div class="blog-filter-bar" id="blog-filter-bar" role="region" aria-label="日志快速筛选">
  <input
    type="search"
    id="blog-filter-search"
    class="blog-filter-input"
    placeholder="筛选当前页（标题、摘要或标签）..."
    aria-label="关键词筛选"
  >
  <select id="blog-filter-tag" class="blog-filter-select" aria-label="按标签筛选">
    <option value="">全部标签</option>
    {% for t in page_tags %}
      {% if t != "" %}
        <option value="{{ t | escape }}">{{ t }}</option>
      {% endif %}
    {% endfor %}
  </select>
  <select id="blog-filter-year" class="blog-filter-select" aria-label="按年份筛选">
    <option value="">全部年份</option>
    {% for y in page_years %}
      {% if y != "" %}
        <option value="{{ y }}">{{ y }}年</option>
      {% endif %}
    {% endfor %}
  </select>
  <label class="blog-filter-check">
    <input type="checkbox" id="blog-filter-longform">
    <span>仅看长文</span>
  </label>
  <button type="button" id="blog-filter-reset" class="blog-filter-reset" hidden>重置</button>
  <span id="blog-filter-status" class="blog-filter-status" aria-live="polite"></span>
</div>

  <ul class="post-list">

    {% for post in postlist %}

    {% if post.external_source == blank %}
      {% assign raw_text = post.content %}
    {% else %}
      {% assign raw_text = post.feed_content %}
    {% endif %}
    {% assign plain_text = raw_text | strip_html | strip_newlines | remove: " " | remove: "	" | remove: "　" %}
    {% assign char_count = plain_text | size %}
    {% assign read_time = char_count | plus: 399 | divided_by: 400 %}
    {% if read_time < 1 %}
      {% assign read_time = 1 %}
    {% endif %}
    {% assign year = post.date | date: "%Y" %}
    {% assign tags = post.tags | join: "" %}
    {% assign categories = post.categories | join: "" %}
    {% assign post_lang = post.lang | default: 'zh' | downcase %}
    {% if post_lang contains 'en' %}
      {% assign post_lang_label = 'EN' %}
      {% assign post_lang_badge_class = 'badge badge-primary' %}
    {% else %}
      {% assign post_lang_label = '中文' %}
      {% assign post_lang_badge_class = 'badge badge-secondary' %}
    {% endif %}

    <li data-year="{{ year }}" data-tags="{{ post.tags | join: ',' | escape }}" data-title="{{ post.title | escape }}" data-chars="{{ char_count }}">

{% if post.thumbnail %}

<div class="row">
          <div class="col-sm-9">
{% endif %}
        <h3>
        {% if post.redirect == blank %}
          <a class="post-title" href="{{ post.url | relative_url }}">{{ post.title }}</a>
        {% elsif post.redirect contains '://' %}
          <a class="post-title" href="{{ post.redirect }}" target="_blank">{{ post.title }}</a>
          <svg width="2rem" height="2rem" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
            <path d="M17 13.5v6H5v-12h6m3-3h6v6m0-6-9 9" stroke="#999" stroke-width="1.5" fill="none" fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        {% else %}
          <a class="post-title" href="{{ post.redirect | relative_url }}">{{ post.title }}</a>
        {% endif %}
      </h3>
      <p>{{ post.description }}</p>
      <p class="post-meta">
        <span class="{{ post_lang_badge_class }} mr-1">{{ post_lang_label }}</span>
        {{ t.reading_time.prefix }} {% include blog_post_read_time.liquid post=post %} {{ t.reading_time.suffix }} &nbsp; &middot; &nbsp;
        {{ post.date | date: t.dates.format }}
        {% if char_count > 200 %}
        &nbsp; &middot; &nbsp; <span class="blog-longform-badge">长文</span>
        {% endif %}
        {% if post.external_source %}
        &nbsp; &middot; &nbsp; {{ post.external_source }}
        {% endif %}
      </p>
      <p class="post-tags">
        <a href="{{ year | prepend: '/blog/' | append: '/' | relative_url }}">
          <i class="fa-solid fa-calendar fa-sm"></i> {{ year }} </a>

          {% if tags != "" %}
          &nbsp; &middot; &nbsp;
            {% include blog_taxonomy_links.liquid items=post.tags base_path='/blog/tag/' icon_class='fa-solid fa-hashtag fa-sm' variant='inline' %}
          {% endif %}

          {% if categories != "" %}
          &nbsp; &middot; &nbsp;
            {% include blog_taxonomy_links.liquid items=post.categories base_path='/blog/category/' icon_class='fa-solid fa-tag fa-sm' variant='inline' %}
          {% endif %}
    </p>

{% if post.thumbnail %}

</div>

  <div class="col-sm-3">
    {% assign thumb_alt = post.thumbnail_alt | default: post.title %}
    {% include card_image.liquid path=post.thumbnail class="card-img" picture_class="d-block h-100" style="object-fit: cover; height: 90%" sizes="(min-width: 930px) 225px, (min-width: 576px) 25vw, 95vw" alt=thumb_alt %}
  </div>
</div>
{% endif %}
    </li>

    {% endfor %}

  </ul>

<p id="blog-filter-empty" class="blog-filter-empty" hidden>当前页没有匹配的日志，可点击“重置”或使用上方年份/标签归档查看全部文章。</p>

<script>
  (function () {
    var searchInput = document.getElementById("blog-filter-search");
    var tagSelect = document.getElementById("blog-filter-tag");
    var yearSelect = document.getElementById("blog-filter-year");
    var longformCheck = document.getElementById("blog-filter-longform");
    var resetBtn = document.getElementById("blog-filter-reset");
    var statusEl = document.getElementById("blog-filter-status");
    var emptyEl = document.getElementById("blog-filter-empty");
    var items = Array.prototype.slice.call(document.querySelectorAll("ul.post-list > li[data-year]"));

    if (!searchInput || !items.length) return;

    function applyFilter() {
      var query = (searchInput.value || "").trim().toLowerCase();
      var selectedTag = tagSelect ? tagSelect.value : "";
      var selectedYear = yearSelect ? yearSelect.value : "";
      var onlyLongform = longformCheck ? longformCheck.checked : false;
      var active = Boolean(query || selectedTag || selectedYear || onlyLongform);
      var visible = 0;

      items.forEach(function (item) {
        var title = (item.getAttribute("data-title") || "").toLowerCase();
        var tagsRaw = item.getAttribute("data-tags") || "";
        var tags = tagsRaw ? tagsRaw.split(",") : [];
        var year = item.getAttribute("data-year") || "";
        var chars = parseInt(item.getAttribute("data-chars") || "0", 10);
        var text = (item.textContent || "").toLowerCase();

        var matchQuery = !query || title.indexOf(query) !== -1 || tagsRaw.toLowerCase().indexOf(query) !== -1 || text.indexOf(query) !== -1;
        var matchTag = !selectedTag || tags.indexOf(selectedTag) !== -1;
        var matchYear = !selectedYear || year === selectedYear;
        var matchLong = !onlyLongform || chars > 200;

        var show = matchQuery && matchTag && matchYear && matchLong;
        item.hidden = !show;
        item.style.display = show ? "" : "none";
        if (show) visible += 1;
      });

      if (statusEl) {
        statusEl.textContent = active ? "显示 " + visible + " / " + items.length + " 篇" : "本页共 " + items.length + " 篇";
      }
      if (resetBtn) {
        resetBtn.hidden = !active;
      }
      if (emptyEl) {
        emptyEl.hidden = visible > 0;
      }
    }

    searchInput.addEventListener("input", applyFilter);
    if (tagSelect) tagSelect.addEventListener("change", applyFilter);
    if (yearSelect) yearSelect.addEventListener("change", applyFilter);
    if (longformCheck) longformCheck.addEventListener("change", applyFilter);
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        searchInput.value = "";
        if (tagSelect) tagSelect.value = "";
        if (yearSelect) yearSelect.value = "";
        if (longformCheck) longformCheck.checked = false;
        applyFilter();
        searchInput.focus();
      });
    }

    applyFilter();
  })();
</script>

{% if page.pagination.enabled %}
  <div class="blog-pagination-bar">
    {% include pagination.liquid %}
    {% if paginator.total_pages > 1 %}
      <p class="blog-pagination-status" aria-live="polite">第 {{ paginator.page }} / {{ paginator.total_pages }} 页</p>
    {% endif %}
  </div>
{% endif %}

</div>
