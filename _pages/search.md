---
layout: page
title: 全站搜索
permalink: /search/
description: 支持中英文全文检索与按内容类型（演讲、荣誉、媒体、项目、博客、简历）筛选，直接定位至对应条目与锚点。
nav: false
---

<link rel="stylesheet" href="{{ '/pagefind/pagefind-ui.css' | relative_url }}">
<link rel="stylesheet" href="{{ '/assets/css/search/pagefind-theme.css' | relative_url | bust_file_cache }}">

<div class="pagefind-search-page">
  <div class="pagefind-search-hints" aria-label="热门搜索关键词">
    <span>试试搜索：</span>
    <button type="button" class="pagefind-hint-chip" data-query="代码的重量">代码的重量</button>
    <button type="button" class="pagefind-hint-chip" data-query="NVIDIA Hackathon">NVIDIA Hackathon</button>
    <button type="button" class="pagefind-hint-chip" data-query="人民网">人民网</button>
    <button type="button" class="pagefind-hint-chip" data-query="媒体资料包">媒体资料包</button>
    <button type="button" class="pagefind-hint-chip" data-query="VLA">VLA</button>
  </div>

  <div id="search"></div>
</div>

<script src="{{ '/pagefind/pagefind-ui.js' | relative_url }}"></script>
<script>
  (function () {
    "use strict";

    function initPagefindSearchPage() {
      const container = document.getElementById("search");
      if (!container) return;

      if (typeof window.PagefindUI === "undefined") {
        container.innerHTML = '<p class="text-muted">搜索索引暂未生成，请先执行 <code>npx pagefind --site _site</code>。</p>';
        return;
      }

      const pageOverrides = {
        element: "#search",
        openFilters: ["类型"],
        translations: {
          placeholder: "输入中英文关键词，如：代码的重量、NVIDIA Hackathon、人民网、媒体资料包、VLA...",
          filters_label: "按内容类型筛选",
        },
      };
      const options =
        window.SitePagefindConfig && typeof window.SitePagefindConfig.createOptions === "function"
          ? window.SitePagefindConfig.createOptions(pageOverrides)
          : pageOverrides;

      const ui = new window.PagefindUI(options);

      const params = new URLSearchParams(window.location.search);
      const initialQuery = params.get("q");
      if (initialQuery) {
        ui.triggerSearch(initialQuery);
      }

      const input = container.querySelector(".pagefind-ui__search-input");
      if (input) {
        input.addEventListener("input", function () {
          const q = input.value.trim();
          const url = new URL(window.location.href);
          if (q) {
            url.searchParams.set("q", q);
          } else {
            url.searchParams.delete("q");
          }
          window.history.replaceState({}, "", url.toString());
        });
      }

      document.querySelectorAll(".pagefind-hint-chip").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const query = btn.getAttribute("data-query") || "";
          if (!query) return;
          ui.triggerSearch(query);
          const url = new URL(window.location.href);
          url.searchParams.set("q", query);
          window.history.replaceState({}, "", url.toString());
          const searchInput = container.querySelector(".pagefind-ui__search-input");
          if (searchInput) {
            searchInput.focus();
          }
        });
      });
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initPagefindSearchPage);
    } else {
      initPagefindSearchPage();
    }
  })();
</script>
