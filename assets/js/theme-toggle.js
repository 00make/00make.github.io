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
  };

  const setThemeSetting = (themeSetting) => {
    try {
      localStorage.setItem("theme", themeSetting);
    } catch (e) {}

    document.documentElement.setAttribute("data-theme-setting", themeSetting);

    applyTheme();
  };

  const toggleThemeSetting = () => {
    const themeSetting =
      typeof window.determineThemeSetting === "function"
        ? window.determineThemeSetting()
        : document.documentElement.getAttribute("data-theme-setting") || "system";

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
