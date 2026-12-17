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

  <div class="header-bar blog-header-bar">
    <div class="blog-header-bar__main">
      <h1>{{ site.blog_name }}</h1>
      <h2>{{ site.blog_description }}</h2>
    </div>
    <a class="blog-header-bar__rss" href="/feed.xml" aria-label="RSS 订阅">
      <i class="fa-solid fa-rss fa-sm" aria-hidden="true"></i>
      <span>RSS 订阅</span>
    </a>
  </div>
  {% endif %}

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

{% assign display_tags_count = site.display_tags | size %}
{% assign display_categories_count = site.display_categories | size %}
{% assign total_topics_count = display_tags_count | plus: display_categories_count %}

{% if total_topics_count > 0 %}
  <details class="blog-topic-drawer">
    <summary class="blog-topic-drawer__summary">
      <span class="blog-topic-drawer__title">展开全部主题与分类 ({{ total_topics_count }})</span>
      <i class="fa-solid fa-chevron-down fa-xs blog-topic-drawer__chevron" aria-hidden="true"></i>
    </summary>
    <div class="tag-category-list blog-topic-drawer__content">
      <ul class="p-0 m-0">
        {% include blog_taxonomy_links.liquid items=site.display_tags base_path='/blog/tag/' icon_class='fa-solid fa-hashtag fa-sm' variant='list' %}
        {% if display_categories_count > 0 and display_tags_count > 0 %}
          <li aria-hidden="true">&bull;</li>
        {% endif %}
        {% include blog_taxonomy_links.liquid items=site.display_categories base_path='/blog/category/' icon_class='fa-solid fa-tag fa-sm' variant='list' %}
      </ul>
    </div>
  </details>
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
                      {% assign post_lang_badge_class = 'af-badge af-badge--primary' %}
                    {% else %}
                      {% assign post_lang_label = '中文' %}
                      {% assign post_lang_badge_class = 'af-badge af-badge--neutral' %}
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

{% assign page_tags_str = "" %}
{% for post in postlist %}
{% for t in post.tags %}
    {% assign t_marker = "|" | append: t | append: "|" %}
    {% unless page_tags_str contains t_marker %}
      {% assign page_tags_str = page_tags_str | append: t_marker %}
    {% endunless %}
{% endfor %}
{% endfor %}
{% assign page_tags = page_tags_str | split: "|" | uniq %}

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
  <label class="blog-filter-check">
    <input type="checkbox" id="blog-filter-longform">
    <span>仅看长文</span>
  </label>
  <button type="button" id="blog-filter-reset" class="blog-filter-reset" hidden>重置</button>
  <span id="blog-filter-status" class="blog-filter-status" aria-live="polite"></span>
</div>

  <ul class="post-list blog-post-list">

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
      {% assign post_lang_badge_class = 'af-badge af-badge--primary' %}
    {% else %}
      {% assign post_lang_label = '中文' %}
      {% assign post_lang_badge_class = 'af-badge af-badge--neutral' %}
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
    var longformCheck = document.getElementById("blog-filter-longform");
    var resetBtn = document.getElementById("blog-filter-reset");
    var statusEl = document.getElementById("blog-filter-status");
    var emptyEl = document.getElementById("blog-filter-empty");
    var items = Array.prototype.slice.call(document.querySelectorAll("ul.post-list > li[data-year]"));

    if (!searchInput || !items.length) return;

    function applyFilter() {
      var query = (searchInput.value || "").trim().toLowerCase();
      var selectedTag = tagSelect ? tagSelect.value : "";
      var onlyLongform = longformCheck ? longformCheck.checked : false;
      var active = Boolean(query || selectedTag || onlyLongform);
      var visible = 0;

      items.forEach(function (item) {
        var title = (item.getAttribute("data-title") || "").toLowerCase();
        var tagsRaw = item.getAttribute("data-tags") || "";
        var tags = tagsRaw ? tagsRaw.split(",") : [];
        var chars = parseInt(item.getAttribute("data-chars") || "0", 10);
        var text = (item.textContent || "").toLowerCase();

        var matchQuery = !query || title.indexOf(query) !== -1 || tagsRaw.toLowerCase().indexOf(query) !== -1 || text.indexOf(query) !== -1;
        var matchTag = !selectedTag || tags.indexOf(selectedTag) !== -1;
        var matchLong = !onlyLongform || chars > 200;

        var show = matchQuery && matchTag && matchLong;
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
    if (longformCheck) longformCheck.addEventListener("change", applyFilter);
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        searchInput.value = "";
        if (tagSelect) tagSelect.value = "";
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
