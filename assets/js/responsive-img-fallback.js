(function () {
  function clearResponsiveSrcsets(img) {
    if (!img || img.dataset.responsiveFallbackHandled === "true") return;
    img.dataset.responsiveFallbackHandled = "true";
    var picture = img.closest ? img.closest("picture") : null;
    if (!picture) return;
    picture.querySelectorAll(".responsive-img-srcset").forEach(function (node) {
      node.remove();
    });
  }

  document.addEventListener(
    "error",
    function (event) {
      var target = event.target;
      if (!target || target.tagName !== "IMG") return;
      if (!target.hasAttribute("data-responsive-fallback")) return;
      clearResponsiveSrcsets(target);
    },
    true
  );

  function sweepFailedImages() {
    var imgs = document.querySelectorAll("img[data-responsive-fallback]");
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].complete && imgs[i].naturalWidth === 0) {
        clearResponsiveSrcsets(imgs[i]);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", sweepFailedImages);
  } else {
    sweepFailedImages();
  }
})();
