(function () {
  var cleared = false;

  function clearResponsiveSrcsets() {
    if (cleared) return;
    cleared = true;
    document.querySelectorAll(".responsive-img-srcset").forEach(function (node) {
      node.remove();
    });
  }

  document.addEventListener(
    "error",
    function (event) {
      var target = event.target;
      if (!target || target.tagName !== "IMG") return;
      if (!target.hasAttribute("data-responsive-fallback")) return;
      clearResponsiveSrcsets();
    },
    true
  );

  function sweepFailedImages() {
    if (cleared) return;
    var imgs = document.querySelectorAll("img[data-responsive-fallback]");
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].complete && imgs[i].naturalWidth === 0) {
        clearResponsiveSrcsets();
        break;
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", sweepFailedImages);
  } else {
    sweepFailedImages();
  }
})();
