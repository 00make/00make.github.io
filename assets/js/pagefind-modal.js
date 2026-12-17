(function () {
  "use strict";

  const PAGEFIND_UI_JS = "/pagefind/pagefind-ui.js";
  const PAGEFIND_UI_CSS = "/pagefind/pagefind-ui.css";
  const PAGEFIND_THEME_CSS = "/assets/css/search/pagefind-theme.css";

  const PAGEFIND_BASE_OPTIONS = {
    showSubResults: true,
    showImages: false,
    showEmptyFilters: false,
    resetStyles: false,
  };

  const PAGEFIND_TRANSLATIONS = {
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
  };

  function createOptions(overrides) {
    const extra = overrides || {};
    const translations = Object.assign({}, PAGEFIND_TRANSLATIONS, extra.translations || {});
    return Object.assign({}, PAGEFIND_BASE_OPTIONS, extra, {
      translations: translations,
    });
  }

  window.SitePagefindConfig = {
    createOptions: createOptions,
  };

  let assetsPromise = null;
  let modalEl = null;
  let pagefindInitialized = false;
  let lastFocusedEl = null;
  let statusObserver = null;
  let statusDebounceTimer = null;
  let lastAnnouncedStatus = "";

  function announceModalStatus(text) {
    if (!modalEl) return;
    const liveRegion = modalEl.querySelector("#pagefind-modal-live-status");
    if (!liveRegion) return;

    const normalized = text ? text.replace(/\s+/g, " ").trim() : "";
    if (!normalized) {
      lastAnnouncedStatus = "";
      if (liveRegion.textContent !== "") {
        liveRegion.textContent = "";
      }
      return;
    }

    if (normalized !== lastAnnouncedStatus) {
      lastAnnouncedStatus = normalized;
      liveRegion.textContent = normalized;
    }
  }

  function observeModalSearchStatus(container) {
    if (!container || statusObserver || typeof MutationObserver === "undefined") return;

    function syncStatus() {
      const messageEl = container.querySelector(".pagefind-ui__message");
      const nextText = messageEl ? messageEl.textContent : "";
      announceModalStatus(nextText);
    }

    statusObserver = new MutationObserver(function () {
      if (statusDebounceTimer !== null) {
        window.clearTimeout(statusDebounceTimer);
      }
      statusDebounceTimer = window.setTimeout(function () {
        statusDebounceTimer = null;
        syncStatus();
      }, 120);
    });

    statusObserver.observe(container, { childList: true, subtree: true, characterData: true });
    syncStatus();
  }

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
      script.onerror = function (err) {
        script.remove();
        reject(err);
      };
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

    const backdrop = document.createElement("div");
    backdrop.id = "pagefind-modal";
    backdrop.className = "pagefind-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "pagefind-modal-title");
    backdrop.innerHTML =
      '<div class="pagefind-modal-dialog">' +
      '  <div class="pagefind-modal-header">' +
      '    <h2 id="pagefind-modal-title" class="pagefind-modal-title">全站搜索</h2>' +
      '    <div class="pagefind-modal-actions">' +
      '      <a id="pagefind-modal-fullpage" class="pagefind-modal-fullpage-link" href="/search/">分类筛选页 ↗</a>' +
      '      <button type="button" class="pagefind-modal-close" aria-label="关闭搜索">ESC</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="pagefind-modal-body">' +
      '    <div id="pagefind-modal-search"><p class="pagefind-modal-status" role="status" aria-live="polite" aria-atomic="true">正在加载搜索索引...</p></div>' +
      '    <div id="pagefind-modal-live-status" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>' +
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

    if (!pagefindInitialized) {
      const container = backdrop.querySelector("#pagefind-modal-search");
      if (container) {
        container.innerHTML = '<p class="pagefind-modal-status" role="status" aria-live="polite" aria-atomic="true">正在加载搜索索引...</p>';
      }
      window.setTimeout(function () {
        if (!pagefindInitialized && isModalOpen()) {
          announceModalStatus("正在加载搜索索引...");
        }
      }, 50);
    }

    ensureAssetsLoaded()
      .then(function () {
        if (!pagefindInitialized && typeof window.PagefindUI !== "undefined") {
          const container = backdrop.querySelector("#pagefind-modal-search");
          if (container) {
            container.innerHTML = "";
          }
          new window.PagefindUI(createOptions({ element: "#pagefind-modal-search" }));
          pagefindInitialized = true;
          announceModalStatus("");
          observeModalSearchStatus(container);
        }
        window.setTimeout(focusSearchInput, 30);
      })
      .catch(function () {
        assetsPromise = null;
        const container = backdrop.querySelector("#pagefind-modal-search");
        if (container) {
          container.innerHTML =
            '<p class="pagefind-modal-status" role="status" aria-live="polite" aria-atomic="true">站内搜索暂时无法加载，请稍后重试，或前往 <a href="/search/">全站搜索页</a> / <a href="/">首页</a> 浏览内容。</p>';
          if (statusDebounceTimer !== null) {
            window.clearTimeout(statusDebounceTimer);
            statusDebounceTimer = null;
          }
          announceModalStatus(container.textContent);
        }
      });
  }

  window.openSearchModal = openModal;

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
    const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.userAgent || "";
    const isApple = /Mac|iPod|iPhone|iPad/i.test(platform);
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

    const notFoundSearchBtn = document.getElementById("not-found-search-btn");
    if (notFoundSearchBtn) {
      notFoundSearchBtn.addEventListener("click", function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
          return;
        }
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
