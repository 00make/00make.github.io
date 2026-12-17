function determineThemeSetting() {
  var s;
  try {
    s = localStorage.getItem("theme");
  } catch (e) {}
  if (s !== "dark" && s !== "light" && s !== "system") s = document.documentElement.getAttribute("data-theme-setting");
  return s === "dark" || s === "light" || s === "system" ? s : "system";
}

function determineComputedTheme() {
  var s = determineThemeSetting();
  return s === "system" ? (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : s;
}

(function () {
  var d = document,
    s = determineThemeSetting(),
    t = determineComputedTheme(),
    l = d.getElementById("highlight_theme_light"),
    k = d.getElementById("highlight_theme_dark");
  d.documentElement.setAttribute("data-theme-setting", s);
  d.documentElement.setAttribute("data-theme", t);
  if (l) l.media = t === "dark" ? "none" : "";
  if (k) k.media = t === "dark" ? "" : "none";
})();
