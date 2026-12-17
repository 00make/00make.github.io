(function () {
  // Keep this comfortably longer than the 240ms transition-duration in
  // _utilities.scss. Removing the class mid-transition snaps every element still
  // interpolating straight to its final colour, which reads as a flicker; at the
  // previous 260ms there were only 20ms of slack, so one slow frame during the
  // repaint was enough to truncate it.
  const THEME_TRANSITION_MS = 240;
  const THEME_TRANSITION_CLEANUP_MS = THEME_TRANSITION_MS + 120;
  let transitionTimer = null;

  const transTheme = () => {
    document.documentElement.classList.add("transition");
    if (transitionTimer !== null) {
      window.clearTimeout(transitionTimer);
    }
    transitionTimer = window.setTimeout(() => {
      document.documentElement.classList.remove("transition");
      transitionTimer = null;
    }, THEME_TRANSITION_CLEANUP_MS);
  };

  const setHighlight = (theme) => {
    const light = document.getElementById("highlight_theme_light");
    const dark = document.getElementById("highlight_theme_dark");
    if (theme === "dark") {
      if (light) light.media = "none";
      if (dark) dark.media = "";
    } else {
      if (dark) dark.media = "none";
      if (light) light.media = "";
    }
  };

  const setSearchTheme = (theme) => {
    const ninjaKeys = document.querySelector("ninja-keys");
    if (!ninjaKeys) return;

    if (theme === "dark") {
      ninjaKeys.classList.add("dark");
    } else {
      ninjaKeys.classList.remove("dark");
    }
  };

  const getCurrentThemeSetting = () => {
    const setting =
      typeof window.determineThemeSetting === "function"
        ? window.determineThemeSetting()
        : document.documentElement.getAttribute("data-theme-setting") || "system";
    return setting === "dark" || setting === "light" || setting === "system" ? setting : "system";
  };

  const updateThemeToggleState = (computedTheme) => {
    const modeToggle = document.getElementById("light-toggle");
    if (!modeToggle) return;

    const themeSetting = getCurrentThemeSetting();
    const resolvedTheme =
      computedTheme ||
      (typeof window.determineComputedTheme === "function"
        ? window.determineComputedTheme()
        : document.documentElement.getAttribute("data-theme") || "light");

    const systemLabel = modeToggle.getAttribute("data-theme-label-system") || "跟随系统";
    const lightLabel = modeToggle.getAttribute("data-theme-label-light") || "浅色";
    const darkLabel = modeToggle.getAttribute("data-theme-label-dark") || "深色";
    const resolvedLabel = resolvedTheme === "dark" ? darkLabel : lightLabel;

    let modeLabel;
    if (themeSetting === "system") {
      modeLabel = `${systemLabel}·${resolvedLabel}`;
    } else if (themeSetting === "dark") {
      modeLabel = darkLabel;
    } else {
      modeLabel = lightLabel;
    }

    const ariaTemplate = modeToggle.getAttribute("data-theme-aria-template") || "切换明暗主题（当前：{mode}）";
    const titleTemplate = modeToggle.getAttribute("data-theme-title-template") || "切换主题（当前：{mode}）";

    modeToggle.setAttribute("aria-label", ariaTemplate.replace("{mode}", modeLabel));
    modeToggle.setAttribute("title", titleTemplate.replace("{mode}", modeLabel));
  };

  const applyTheme = () => {
    const theme = typeof window.determineComputedTheme === "function" ? window.determineComputedTheme() : "light";

    transTheme();
    setHighlight(theme);
    setSearchTheme(theme);

    document.documentElement.setAttribute("data-theme", theme);

    const tables = document.getElementsByTagName("table");
    for (let i = 0; i < tables.length; i++) {
      if (theme === "dark") {
        tables[i].classList.add("table-dark");
      } else {
        tables[i].classList.remove("table-dark");
      }
    }

    if (typeof medium_zoom !== "undefined") {
      medium_zoom.update({
        background: getComputedStyle(document.documentElement).getPropertyValue("--global-bg-color") + "ee",
      });
    }

    updateThemeToggleState(theme);
  };

  const setThemeSetting = (themeSetting) => {
    try {
      localStorage.setItem("theme", themeSetting);
    } catch (e) {}

    document.documentElement.setAttribute("data-theme-setting", themeSetting);

    applyTheme();
  };

  const toggleThemeSetting = () => {
    const themeSetting = getCurrentThemeSetting();

    if (themeSetting === "system") {
      setThemeSetting("light");
    } else if (themeSetting === "light") {
      setThemeSetting("dark");
    } else {
      setThemeSetting("system");
    }
  };

  window.applyTheme = applyTheme;
  window.setThemeSetting = setThemeSetting;
  window.toggleThemeSetting = toggleThemeSetting;

  const bindThemeToggle = () => {
    const modeToggle = document.getElementById("light-toggle");
    if (!modeToggle) return;

    updateThemeToggleState();

    modeToggle.addEventListener("click", () => {
      toggleThemeSetting();
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindThemeToggle);
  } else {
    bindThemeToggle();
  }

  if (window.matchMedia) {
    const colorSchemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
    if (colorSchemeQuery.addEventListener) {
      colorSchemeQuery.addEventListener("change", () => {
        applyTheme();
      });
    }
  }
})();
