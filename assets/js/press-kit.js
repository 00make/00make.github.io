// Vanilla clipboard copy controls (with selectable fallback) and native <dialog>
// controller for the Press Kit and Talks CTA pages. Zero third-party dependencies.
(function () {
  "use strict";

  var RESET_MS = 2000;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var resetTimers = new WeakMap();
  var originalNodes = new WeakMap();

  function createCheckIcon() {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "site-icon");
    svg.setAttribute("viewBox", "0 0 448 512");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute(
      "d",
      "M434.8 70.1c14.3 10.4 17.5 30.4 7.1 44.7l-256 352c-5.5 7.6-14 12.3-23.4 13.1s-18.5-2.7-25.1-9.3l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l101.5 101.5 234-321.7c10.4-14.3 30.4-17.5 44.7-7.1z"
    );
    svg.appendChild(path);
    return svg;
  }

  function announce(message) {
    var live = document.getElementById("pk-copy-live-region");
    if (!live) {
      live = document.createElement("div");
      live.id = "pk-copy-live-region";
      live.className = "pk-sr-only";
      live.setAttribute("role", "status");
      live.setAttribute("aria-live", "polite");
      document.body.appendChild(live);
    }
    live.textContent = "";
    setTimeout(function () {
      live.textContent = message;
    }, 20);
  }

  function extractTargetText(target) {
    if (!target) {
      return "";
    }
    if (target.tagName === "TABLE") {
      var rows = target.querySelectorAll("tr");
      var lines = [];
      for (var i = 0; i < rows.length; i += 1) {
        var th = rows[i].querySelector("th");
        var td = rows[i].querySelector("td");
        if (th && td) {
          lines.push(th.textContent.trim() + "：" + td.textContent.trim());
        } else {
          var rowText = rows[i].textContent.trim();
          if (rowText) {
            lines.push(rowText);
          }
        }
      }
      return lines.join("\n");
    }
    return (target.innerText || target.textContent || "").trim();
  }

  function resolveCopyText(button) {
    var literal = button.getAttribute("data-copy-text");
    if (literal !== null) {
      return literal;
    }
    var targetId = button.getAttribute("data-copy-target");
    if (targetId) {
      return extractTargetText(document.getElementById(targetId));
    }
    return "";
  }

  function legacyExecCopy(text) {
    var field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;";
    document.body.appendChild(field);
    field.focus();
    field.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(field);
    return ok;
  }

  function showSelectableFallback(button, text) {
    var container = button.closest(".pk-wechat-dialog-body, .pk-contact-item, .pk-block-header") || button.parentElement;
    if (!container) {
      return;
    }
    var existing = container.parentElement && container.parentElement.querySelector(".pk-copy-fallback[data-for-btn]");
    if (existing) {
      existing.remove();
    }

    var box = document.createElement("div");
    box.className = "pk-copy-fallback";
    box.setAttribute("data-for-btn", "true");

    var label = document.createElement("span");
    label.className = "pk-copy-fallback-label";
    label.textContent = "浏览器限制自动复制，请按 Ctrl/Cmd+C 手动复制以下内容：";

    var isMultiline = text.indexOf("\n") !== -1 || text.length > 80;
    var field = document.createElement(isMultiline ? "textarea" : "input");
    field.className = "pk-copy-fallback-field";
    field.readOnly = true;
    if (isMultiline) {
      field.rows = Math.min(6, Math.max(2, text.split("\n").length));
    } else {
      field.type = "text";
    }
    field.value = text;

    box.appendChild(label);
    box.appendChild(field);

    if (container.classList.contains("pk-block-header")) {
      container.insertAdjacentElement("afterend", box);
    } else {
      container.appendChild(box);
    }

    field.focus();
    field.select();
    announce("已展开手动复制框，请按快捷键复制");
  }

  function showCopiedState(button) {
    if (!originalNodes.has(button)) {
      var saved = [];
      for (var i = 0; i < button.childNodes.length; i += 1) {
        saved.push(button.childNodes[i].cloneNode(true));
      }
      originalNodes.set(button, saved);
    }
    var copiedLabel = button.getAttribute("data-copied-label") || "已复制";
    while (button.firstChild) {
      button.removeChild(button.firstChild);
    }
    button.appendChild(createCheckIcon());
    button.appendChild(document.createTextNode(" " + copiedLabel));
    button.classList.add("is-copied");
    announce(copiedLabel);

    var prevTimer = resetTimers.get(button);
    if (prevTimer) {
      clearTimeout(prevTimer);
    }
    var timer = setTimeout(function () {
      var saved = originalNodes.get(button);
      if (saved) {
        while (button.firstChild) {
          button.removeChild(button.firstChild);
        }
        for (var j = 0; j < saved.length; j += 1) {
          button.appendChild(saved[j].cloneNode(true));
        }
      }
      button.classList.remove("is-copied");
      resetTimers.delete(button);
    }, RESET_MS);
    resetTimers.set(button, timer);
  }

  function handleCopyClick(button) {
    var text = resolveCopyText(button);
    if (!text) {
      return;
    }

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        function () {
          showCopiedState(button);
        },
        function () {
          if (legacyExecCopy(text)) {
            showCopiedState(button);
          } else {
            showSelectableFallback(button, text);
          }
        }
      );
      return;
    }

    if (legacyExecCopy(text)) {
      showCopiedState(button);
    } else {
      showSelectableFallback(button, text);
    }
  }

  function initWechatDialog() {
    var dialog = document.getElementById("wechat-contact-dialog");
    if (!dialog) {
      return;
    }
    var lastTrigger = null;

    document.addEventListener("click", function (event) {
      var openBtn = event.target.closest ? event.target.closest("[data-open-wechat-dialog]") : null;
      if (openBtn) {
        event.preventDefault();
        lastTrigger = openBtn;
        if (typeof dialog.showModal === "function") {
          if (!dialog.open) {
            dialog.showModal();
          }
        } else {
          dialog.setAttribute("open", "");
        }
        return;
      }

      var closeBtn = event.target.closest ? event.target.closest("[data-close-wechat-dialog]") : null;
      if (closeBtn) {
        event.preventDefault();
        if (typeof dialog.close === "function" && dialog.open) {
          dialog.close();
        } else {
          dialog.removeAttribute("open");
        }
        return;
      }

      if (event.target === dialog && dialog.open) {
        if (typeof dialog.close === "function") {
          dialog.close();
        } else {
          dialog.removeAttribute("open");
        }
      }
    });

    dialog.addEventListener("close", function () {
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
    });
  }

  function ready() {
    document.addEventListener("click", function (event) {
      var copyBtn = event.target.closest ? event.target.closest("[data-copy-target], [data-copy-text]") : null;
      if (!copyBtn) {
        return;
      }
      event.preventDefault();
      handleCopyClick(copyBtn);
    });

    initWechatDialog();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ready);
  } else {
    ready();
  }
})();
