(function () {
  "use strict";

  const PAGEFIND_UI_JS = "/pagefind/pagefind-ui.js";
  const PAGEFIND_UI_CSS = "/pagefind/pagefind-ui.css";
  const PAGEFIND_THEME_CSS = "/assets/css/search/pagefind-theme.css";

  const DEFAULT_MODAL_COPY = {
    title: "全站搜索",
    fullpage: "分类筛选页 ↗",
    closeAria: "关闭搜索",
    loading: "正在加载搜索索引...",
    unavailablePrefix: "站内搜索暂时无法加载，请稍后重试，或前往 ",
    unavailableLink: "全站搜索页",
    unavailableSuffix: " 浏览内容。",
  };

  const PAGEFIND_BASE_OPTIONS = {
    showSubResults: true,
    showImages: false,
    showEmptyFilters: false,
    resetStyles: false,
  };

  const DEFAULT_PAGEFIND_TRANSLATIONS = {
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

  function getSearchStrings() {
    const toggleBtn = document.getElementById("search-toggle");
    const ds = toggleBtn ? toggleBtn.dataset : {};
    return {
      modal: {
        title: ds.modalTitle || DEFAULT_MODAL_COPY.title,
        fullpage: ds.modalFullpage || DEFAULT_MODAL_COPY.fullpage,
        closeAria: ds.modalCloseAria || DEFAULT_MODAL_COPY.closeAria,
        loading: ds.modalLoading || DEFAULT_MODAL_COPY.loading,
        unavailablePrefix: ds.modalUnavailablePrefix || DEFAULT_MODAL_COPY.unavailablePrefix,
        unavailableLink: ds.modalUnavailableLink || DEFAULT_MODAL_COPY.unavailableLink,
        unavailableSuffix: ds.modalUnavailableSuffix || DEFAULT_MODAL_COPY.unavailableSuffix,
      },
      pagefind: {
        placeholder: ds.pfPlaceholder || DEFAULT_PAGEFIND_TRANSLATIONS.placeholder,
        clear_search: ds.pfClearSearch || DEFAULT_PAGEFIND_TRANSLATIONS.clear_search,
        load_more: ds.pfLoadMore || DEFAULT_PAGEFIND_TRANSLATIONS.load_more,
        search_label: ds.pfSearchLabel || DEFAULT_PAGEFIND_TRANSLATIONS.search_label,
        filters_label: ds.pfFiltersLabel || DEFAULT_PAGEFIND_TRANSLATIONS.filters_label,
        zero_results: ds.pfZeroResults || DEFAULT_PAGEFIND_TRANSLATIONS.zero_results,
        many_results: ds.pfManyResults || DEFAULT_PAGEFIND_TRANSLATIONS.many_results,
        one_result: ds.pfOneResult || DEFAULT_PAGEFIND_TRANSLATIONS.one_result,
        alt_search: ds.pfAltSearch || DEFAULT_PAGEFIND_TRANSLATIONS.alt_search,
        search_suggestion: ds.pfSearchSuggestion || DEFAULT_PAGEFIND_TRANSLATIONS.search_suggestion,
        searching: ds.pfSearching || DEFAULT_PAGEFIND_TRANSLATIONS.searching,
      },
    };
  }

  function createOptions(overrides) {
    const extra = overrides || {};
    const translations = Object.assign({}, DEFAULT_PAGEFIND_TRANSLATIONS, extra.translations || {});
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

    const strings = getSearchStrings();
    const backdrop = document.createElement("div");
    backdrop.id = "pagefind-modal";
    backdrop.className = "pagefind-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "pagefind-modal-title");
    backdrop.innerHTML =
      '<div class="pagefind-modal-dialog">' +
      '  <div class="pagefind-modal-header">' +
      '    <h2 id="pagefind-modal-title" class="pagefind-modal-title"></h2>' +
      '    <div class="pagefind-modal-actions">' +
      '      <a id="pagefind-modal-fullpage" class="pagefind-modal-fullpage-link" href="/search/"></a>' +
      '      <button type="button" class="pagefind-modal-close">ESC</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="pagefind-modal-body">' +
      '    <div id="pagefind-modal-search"><p class="pagefind-modal-status" role="status" aria-live="polite" aria-atomic="true"></p></div>' +
      '    <div id="pagefind-modal-live-status" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>' +
      "  </div>" +
      "</div>";

    const titleEl = backdrop.querySelector("#pagefind-modal-title");
    if (titleEl) {
      titleEl.textContent = strings.modal.title;
    }
    const fullPageLink = backdrop.querySelector("#pagefind-modal-fullpage");
    if (fullPageLink) {
      fullPageLink.textContent = strings.modal.fullpage;
    }
    const closeBtn = backdrop.querySelector(".pagefind-modal-close");
    if (closeBtn) {
      closeBtn.setAttribute("aria-label", strings.modal.closeAria);
    }
    const statusEl = backdrop.querySelector(".pagefind-modal-status");
    if (statusEl) {
      statusEl.textContent = strings.modal.loading;
    }

    backdrop.addEventListener("click", function (event) {
      if (event.target === backdrop) {
        closeModal();
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", closeModal);
    }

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
    const strings = getSearchStrings();
    const backdrop = ensureModalElement();
    backdrop.classList.add("is-open");
    document.body.style.overflow = "hidden";

    if (!pagefindInitialized) {
      const container = backdrop.querySelector("#pagefind-modal-search");
      if (container) {
        container.innerHTML = "";
        const loadingEl = document.createElement("p");
        loadingEl.className = "pagefind-modal-status";
        loadingEl.setAttribute("role", "status");
        loadingEl.setAttribute("aria-live", "polite");
        loadingEl.setAttribute("aria-atomic", "true");
        loadingEl.textContent = strings.modal.loading;
        container.appendChild(loadingEl);
      }
      window.setTimeout(function () {
        if (!pagefindInitialized && isModalOpen()) {
          announceModalStatus(strings.modal.loading);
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
          new window.PagefindUI(
            createOptions({
              element: "#pagefind-modal-search",
              translations: strings.pagefind,
            })
          );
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
          container.innerHTML = "";
          const status = document.createElement("p");
          status.className = "pagefind-modal-status";
          status.setAttribute("role", "status");
          status.setAttribute("aria-live", "polite");
          status.setAttribute("aria-atomic", "true");
          status.appendChild(document.createTextNode(strings.modal.unavailablePrefix));
          const link = document.createElement("a");
          link.href = "/search/";
          link.textContent = strings.modal.unavailableLink;
          status.appendChild(link);
          status.appendChild(document.createTextNode(strings.modal.unavailableSuffix));
          container.appendChild(status);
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
