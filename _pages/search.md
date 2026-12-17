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

  <noscript>
    <div class="pagefind-search-noscript mt-3">
      <p class="mb-2">站内搜索需要启用 JavaScript。您也可以直接浏览以下主要栏目：</p>
      <p class="text-muted mb-3">Site search requires JavaScript. You can browse the main sections directly below:</p>
      <ul>
        <li><a href="{{ '/' | relative_url }}">首页 / 关于</a></li>
        <li><a href="{{ '/projects/' | relative_url }}">项目 (Projects)</a></li>
        <li><a href="{{ '/talks/' | relative_url }}">演讲 (Talks)</a></li>
        <li><a href="{{ '/awards/' | relative_url }}">荣誉 (Awards)</a></li>
        <li><a href="{{ '/press/' | relative_url }}">媒体 (Press)</a></li>
        <li><a href="{{ '/cv/' | relative_url }}">简历 (CV)</a></li>
        <li><a href="{{ '/blog/' | relative_url }}">日志 (Blog)</a></li>
        <li><a href="{{ '/en/' | relative_url }}">English Overview</a></li>
      </ul>
    </div>
  </noscript>
</div>

<script src="{{ '/pagefind/pagefind-ui.js' | relative_url }}"></script>
<script>
  (function () {
    "use strict";

    function initPagefindSearchPage() {
      const container = document.getElementById("search");
      if (!container) return;

      if (typeof window.PagefindUI === "undefined") {
        container.innerHTML =
          '<div class="pagefind-search-fallback">' +
          "<p>站内搜索暂时不可用，请稍后刷新重试，或直接浏览主要栏目：" +
          '<a href="/">首页</a> · <a href="/projects/">项目</a> · <a href="/talks/">演讲</a> · <a href="/awards/">荣誉</a> · ' +
          '<a href="/press/">媒体</a> · <a href="/cv/">简历</a> · <a href="/blog/">日志</a> · <a href="/en/">English</a>。</p>' +
          '<p class="text-muted">Site search is temporarily unavailable. Please try again later, or browse the main sections via the links above or the <a href="/en/">English overview</a>.</p>' +
          "</div>";
        return;
      }

      const ui = new window.PagefindUI({
        element: "#search",
        showSubResults: true,
        showImages: false,
        showEmptyFilters: false,
        openFilters: ["类型"],
        resetStyles: false,
        translations: {
          placeholder: "输入中英文关键词，如：代码的重量、NVIDIA Hackathon、人民网、媒体资料包、VLA...",
          clear_search: "清空",
          load_more: "加载更多结果",
          search_label: "全站搜索",
          filters_label: "按内容类型筛选",
          zero_results: "未找到与 [SEARCH_TERM] 相关的内容",
          many_results: "找到 [COUNT] 条与 [SEARCH_TERM] 相关的结果",
          one_result: "找到 1 条与 [SEARCH_TERM] 相关的结果",
          alt_search: "未找到 [SEARCH_TERM]，以下展示 [DIFFERENT_TERM] 的结果",
          search_suggestion: "未找到 [SEARCH_TERM]，试试搜索以下关键词：",
          searching: "正在搜索 [SEARCH_TERM]...",
        },
      });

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
