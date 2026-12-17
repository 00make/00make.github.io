(function () {
  "use strict";

  const PAGEFIND_UI_JS = "/pagefind/pagefind-ui.js";
  const PAGEFIND_UI_CSS = "/pagefind/pagefind-ui.css";
  const PAGEFIND_THEME_CSS = "/assets/css/search/pagefind-theme.css";

  const LOCALE_STRINGS = {
    zh: {
      modalTitle: "全站搜索",
      fullPageLabel: "分类筛选页 ↗",
      closeAria: "关闭搜索",
      loadingStatus: "正在加载搜索索引...",
      errorStatusHtml: '搜索索引暂未就绪，请前往 <a href="/search/">搜索页</a> 或运行构建后重试。',
      translations: {
        placeholder: "搜索演讲、荣誉、媒体、项目、博客、简历...",
        clear_search: "清空",
        load_more: "加载更多结果",
        search_label: "全站搜索",
        filters_label: "筛选",
        zero_results: "未找到与 [SEARCH_TERM] 相关的内容",
        many_results: "找到 [COUNT] 条与 [SEARCH_TERM] 相关的结果",
        one_result: "找到 1 条与 [SEARCH_TERM] 相关的结果",
        alt_search: "未找到 [SEARCH_TERM]，以下展示 [DIFFERENT_TERM] 的结果",
        search_suggestion: "未找到 [SEARCH_TERM]，试试搜索以下关键词：",
        searching: "正在搜索 [SEARCH_TERM]...",
      },
    },
    en: {
      modalTitle: "Site Search",
      fullPageLabel: "Full Search & Filters ↗",
      closeAria: "Close search",
      loadingStatus: "Loading search index...",
      errorStatusHtml: 'Search index is not ready yet. Visit the <a href="/search/">search page</a> or rebuild the site and try again.',
      translations: {
        placeholder: "Search talks, awards, press, projects, blog, CV...",
        clear_search: "Clear",
        load_more: "Load more results",
        search_label: "Site search",
        filters_label: "Filters",
        zero_results: "No results found for [SEARCH_TERM]",
        many_results: "[COUNT] results for [SEARCH_TERM]",
        one_result: "1 result for [SEARCH_TERM]",
        alt_search: "No results for [SEARCH_TERM]. Showing results for [DIFFERENT_TERM] instead",
        search_suggestion: "No results for [SEARCH_TERM]. Try one of the following searches:",
        searching: "Searching for [SEARCH_TERM]...",
      },
    },
  };

  function getLocaleStrings() {
    const lang = (document.documentElement.lang || "").toLowerCase();
    return lang === "en" || lang.indexOf("en-") === 0 ? LOCALE_STRINGS.en : LOCALE_STRINGS.zh;
  }

  let assetsPromise = null;
  let modalEl = null;
  let pagefindInitialized = false;
  let lastFocusedEl = null;

  function loadStylesheet(href) {
    if (document.querySelector('link[rel="stylesheet"][href="' + href + '"]')) {
      return Promise.resolve();
    }
    return new Promise(function (resolve) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.onload = resolve;
      link.onerror = resolve;
      document.head.appendChild(link);
    });
  }

  function loadScript(src) {
    if (typeof window.PagefindUI !== "undefined") {
      return Promise.resolve();
    }
    const existing = document.querySelector('script[src="' + src + '"]');
    if (existing) {
      return new Promise(function (resolve, reject) {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
      });
    }
    return new Promise(function (resolve, reject) {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function ensureAssetsLoaded() {
    if (!assetsPromise) {
      assetsPromise = Promise.all([loadStylesheet(PAGEFIND_UI_CSS), loadStylesheet(PAGEFIND_THEME_CSS), loadScript(PAGEFIND_UI_JS)]);
    }
    return assetsPromise;
  }

  function ensureModalElement() {
    if (modalEl) {
      return modalEl;
    }

    const locale = getLocaleStrings();
    const backdrop = document.createElement("div");
    backdrop.id = "pagefind-modal";
    backdrop.className = "pagefind-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "pagefind-modal-title");
    backdrop.innerHTML =
      '<div class="pagefind-modal-dialog">' +
      '  <div class="pagefind-modal-header">' +
      '    <h2 id="pagefind-modal-title" class="pagefind-modal-title">' +
      locale.modalTitle +
      "</h2>" +
      '    <div class="pagefind-modal-actions">' +
      '      <a id="pagefind-modal-fullpage" class="pagefind-modal-fullpage-link" href="/search/">' +
      locale.fullPageLabel +
      "</a>" +
      '      <button type="button" class="pagefind-modal-close" aria-label="' +
      locale.closeAria +
      '">ESC</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="pagefind-modal-body">' +
      '    <div id="pagefind-modal-search"><p class="pagefind-modal-status">' +
      locale.loadingStatus +
      "</p></div>" +
      "  </div>" +
      "</div>";

    backdrop.addEventListener("click", function (event) {
      if (event.target === backdrop) {
        closeModal();
      }
    });

    const closeBtn = backdrop.querySelector(".pagefind-modal-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", closeModal);
    }

    const fullPageLink = backdrop.querySelector("#pagefind-modal-fullpage");
    if (fullPageLink) {
      fullPageLink.addEventListener("click", function () {
        const input = backdrop.querySelector(".pagefind-ui__search-input");
        const query = input ? input.value.trim() : "";
        fullPageLink.href = query ? "/search/?q=" + encodeURIComponent(query) : "/search/";
      });
    }

    document.body.appendChild(backdrop);
    modalEl = backdrop;
    return modalEl;
  }

  function focusSearchInput() {
    if (!modalEl) return;
    const input = modalEl.querySelector(".pagefind-ui__search-input");
    if (input) {
      input.focus();
      input.select();
    }
  }

  function openModal() {
    lastFocusedEl = document.activeElement;
    const backdrop = ensureModalElement();
    backdrop.classList.add("is-open");
    document.body.style.overflow = "hidden";

    ensureAssetsLoaded()
      .then(function () {
        if (!pagefindInitialized && typeof window.PagefindUI !== "undefined") {
          const container = backdrop.querySelector("#pagefind-modal-search");
          if (container) {
            container.innerHTML = "";
          }
          const locale = getLocaleStrings();
          new window.PagefindUI({
            element: "#pagefind-modal-search",
            showSubResults: true,
            showImages: false,
            showEmptyFilters: false,
            resetStyles: false,
            translations: locale.translations,
          });
          pagefindInitialized = true;
        }
        window.setTimeout(focusSearchInput, 30);
      })
      .catch(function () {
        const container = backdrop.querySelector("#pagefind-modal-search");
        if (container) {
          container.innerHTML = '<p class="pagefind-modal-status">' + getLocaleStrings().errorStatusHtml + "</p>";
        }
      });
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove("is-open");
    document.body.style.overflow = "";
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  function isModalOpen() {
    return Boolean(modalEl && modalEl.classList.contains("is-open"));
  }

  function initShortcutHint() {
    const hint = document.getElementById("search-shortcut-hint");
    if (!hint) return;
    const isApple = /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || "");
    if (isApple) {
      hint.textContent = "⌘k";
    }
  }

  function init() {
    initShortcutHint();

    const toggleBtn = document.getElementById("search-toggle");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", function (event) {
        event.preventDefault();
        openModal();
      });
    }

    document.addEventListener("keydown", function (event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (isModalOpen()) {
          closeModal();
        } else {
          openModal();
        }
      } else if (event.key === "Escape" && isModalOpen()) {
        event.preventDefault();
        closeModal();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
