const { test, expect } = require("@playwright/test");
const { preparePage, stabilizeVisuals } = require("./helpers");

test("publications Abs toggle opens and closes", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/publications/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const absButton = page.getByRole("button", { name: "Abs" }).first();
  await expect(absButton).toBeVisible();

  const panel = page.locator(".abstract.hidden").first();
  await absButton.click();
  await expect(panel).toHaveClass(/open/);

  await absButton.click();
  await expect(panel).not.toHaveClass(/open/);
});

test("publication popover works without bootstrap compat runtime", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/publications/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const popoverTrigger = page.locator('[data-toggle="popover"]').first();
  test.skip((await popoverTrigger.count()) === 0, "no popover trigger found in fixture data");

  await popoverTrigger.hover();
  await expect(page.locator(".af-popover")).toBeVisible();
});

test("mobile navbar can expand/collapse", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "mobile-only navigation behavior");

  await preparePage(page, "light");
  await page.goto("/al-folio/", { waitUntil: "networkidle" });

  const toggle = page.locator(".navbar-toggler").first();
  await expect(toggle).toBeVisible();

  const nav = page.locator(".navbar-collapse").first();
  await toggle.click();
  await expect(nav).toHaveClass(/show/);

  await toggle.click();
  await expect(nav).not.toHaveClass(/show/);
});

test("repositories page renders external stat cards with deterministic fixtures", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/repositories/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const renderedCount = (locator) => locator.evaluateAll((images) => images.filter((img) => img.complete && img.naturalWidth > 0).length);

  // Assert the stat-card host explicitly: this spec only ever loads the candidate
  // site, so accepting the deprecated github-readme-stats host here would let a
  // _config.yml regression pass unnoticed — helpers.js stubs both hosts, so the
  // network would stay silent about it.
  const statCards = page.locator('img[src*="github-stats-extended"]');
  await expect(statCards.first()).toBeVisible();
  expect(await renderedCount(statCards)).toBeGreaterThan(0);
  await expect(page.locator('img[src*="github-readme-stats"]')).toHaveCount(0);

  // Trophies ship disabled (`repo_trophies.enabled: false`) because the free
  // public github-profile-trophy instance answers HTTP 402 / DEPLOYMENT_DISABLED
  // — see docs/CUSTOMIZE.md. Assert the page emits no trophy markup at all
  // rather than merely no *broken* trophies: helpers.js stubs that host, so a
  // regression that switched the default back on would render twelve perfectly
  // healthy stub images here while shipping twelve 402s to real visitors.
  await expect(page.locator('img[src*="github-profile-trophy"]')).toHaveCount(0);
});

test("blog pagination uses core Tailwind-native styling contract", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/blog/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const pagination = page.locator(".af-pagination");
  await expect(pagination.first()).toBeVisible();

  const pageLink = page.locator(".af-page-link").first();
  await expect(pageLink).toBeVisible();

  const styles = await pageLink.evaluate((node) => {
    const computed = window.getComputedStyle(node);
    return {
      borderTopWidth: computed.borderTopWidth,
      backgroundColor: computed.backgroundColor,
      paddingTop: computed.paddingTop,
      paddingLeft: computed.paddingLeft,
    };
  });

  expect(styles.borderTopWidth).not.toBe("0px");
  expect(styles.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  expect(styles.paddingTop).not.toBe("0px");
  expect(styles.paddingLeft).not.toBe("0px");
});

test("navbar menu stays right-aligned on desktop pages", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "desktop-only alignment contract");

  await preparePage(page, "light");
  await page.goto("/al-folio/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const alignment = await page.evaluate(() => {
    const container = document.querySelector("#navbar .container");
    const menu = document.querySelector("#navbarNav .navbar-menu-list");
    if (!container || !menu) {
      return null;
    }
    const containerBox = container.getBoundingClientRect();
    const menuBox = menu.getBoundingClientRect();
    return {
      containerRight: containerBox.right,
      menuRight: menuBox.right,
    };
  });

  expect(alignment).not.toBeNull();
  expect(Math.abs(alignment.menuRight - alignment.containerRight)).toBeLessThanOrEqual(24);
});

test("navbar search button opens modal and toggle buttons use pointer cursor", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "navbar search/theme controls are collapsed under mobile menu");

  await preparePage(page, "light");
  await page.goto("/al-folio/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  await page.evaluate(() => {
    const ninjaKeys = document.querySelector("ninja-keys");
    if (!ninjaKeys || typeof ninjaKeys.open !== "function") {
      return;
    }
    ninjaKeys.__openCalled = false;
    const originalOpen = ninjaKeys.open.bind(ninjaKeys);
    ninjaKeys.open = () => {
      ninjaKeys.__openCalled = true;
      return originalOpen();
    };
  });

  const searchButton = page.locator("#search-toggle");
  const visibleSearchText = (await searchButton.locator(".nav-link").innerText()).trim();
  expect(visibleSearchText.length).toBeGreaterThan(0);
  const escapedVisibleText = visibleSearchText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await expect(searchButton).toHaveAccessibleName(new RegExp(`Open search.*${escapedVisibleText}`, "i"));

  await searchButton.click();
  const modalOpened = await page.evaluate(() => Boolean(document.querySelector("ninja-keys")?.__openCalled));
  expect(modalOpened).toBeTruthy();

  const searchCursor = await searchButton.evaluate((el) => window.getComputedStyle(el).cursor);
  const themeCursor = await page.locator("#light-toggle").evaluate((el) => window.getComputedStyle(el).cursor);
  expect(searchCursor).toBe("pointer");
  expect(themeCursor).toBe("pointer");
});

test("related posts are wrapped in a valid list", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/blog/2023/tables/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const heading = page.getByRole("heading", { name: "Enjoy Reading This Article?" });
  await expect(heading).toBeVisible();

  const relatedList = heading.locator("xpath=following::ul[1]");
  await expect(relatedList).toBeVisible();
  await expect(relatedList.locator("li").first()).toBeVisible();

  const relatedLinkWeight = await relatedList
    .locator("a")
    .first()
    .evaluate((el) => Number.parseInt(window.getComputedStyle(el).fontWeight, 10) || 400);
  expect(relatedLinkWeight).toBeLessThanOrEqual(400);
});

test("inline code uses compact normal-weight typography", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/blog/2023/sidebar-table-of-contents/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const inlineCodeStyle = await page.evaluate(() => {
    const candidate = Array.from(document.querySelectorAll("main code, [role='main'] code")).find((el) => !el.closest("pre"));
    if (!candidate) {
      return null;
    }
    const computed = window.getComputedStyle(candidate);
    const numericWeight = Number.parseInt(computed.fontWeight, 10);
    return {
      fontSize: Number.parseFloat(computed.fontSize),
      fontWeight: Number.isNaN(numericWeight) ? (computed.fontWeight === "bold" ? 700 : 400) : numericWeight,
    };
  });

  expect(inlineCodeStyle).not.toBeNull();
  expect(inlineCodeStyle.fontSize).toBeLessThan(16);
  expect(inlineCodeStyle.fontWeight).toBeLessThanOrEqual(400);
});

test("project cards hover with upward lift animation", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "hover-specific assertion is desktop-only");

  await preparePage(page, "light");
  await page.goto("/al-folio/projects/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const card = page.locator(".projects .hoverable").first();
  await expect(card).toBeVisible();

  const before = await card.boundingBox();
  await card.hover();
  await page.waitForTimeout(150);
  const after = await card.boundingBox();

  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expect(after.y).toBeLessThan(before.y);
});

test("teaching calendar toggle has pointer cursor and toggles calendar visibility", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/teaching/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const button = page.locator("#calendar-toggle-btn");
  await expect(button).toBeVisible();

  const buttonStyles = await button.evaluate((el) => {
    const computed = window.getComputedStyle(el);
    return { cursor: computed.cursor, fontSize: computed.fontSize };
  });
  expect(buttonStyles.cursor).toBe("pointer");
  expect(Number.parseFloat(buttonStyles.fontSize)).toBeGreaterThan(12);

  await button.click();
  await expect(page.locator("#calendar-container")).toBeVisible();
  await expect(button).toContainText("Hide Calendar");
});

test("toc sidebar renders with tocbot styling and data-toc-text label", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "TOC sidebar is hidden on mobile viewport");

  await preparePage(page, "light");
  await page.goto("/al-folio/blog/2023/sidebar-table-of-contents/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const tocSidebar = page.locator("#toc-sidebar");
  const tocLinks = tocSidebar.locator(".toc-link");
  await expect.poll(async () => tocLinks.count()).toBeGreaterThan(0);
  await expect(tocSidebar.getByText("Customizing")).toHaveCount(1);

  const firstLink = tocLinks.first();
  await firstLink.hover();
  const tocDecor = await firstLink.evaluate((el) => {
    const linkStyle = window.getComputedStyle(el);
    const listBorders = Array.from(document.querySelectorAll("#toc-sidebar .toc-list")).map((list) => window.getComputedStyle(list).borderLeftWidth);
    return {
      linkBorderLeftWidth: linkStyle.borderLeftWidth,
      listBorders,
    };
  });
  expect(tocDecor.linkBorderLeftWidth).toBe("0px");
  expect(tocDecor.listBorders.every((value) => value === "0px")).toBeTruthy();

  await page.getByRole("heading", { name: "Customizing Your Table of Contents" }).scrollIntoViewIfNeeded();
  await expect.poll(async () => tocSidebar.locator(".toc-link.is-active-link").count()).toBeGreaterThan(0);

  const activeDecor = await tocSidebar
    .locator(".toc-link.is-active-link")
    .first()
    .evaluate((el) => {
      const activeStyle = window.getComputedStyle(el);
      const activeMarkerStyle = window.getComputedStyle(el, "::before");
      return {
        activeColor: activeStyle.color,
        markerColor: activeMarkerStyle.backgroundColor,
      };
    });
  expect(activeDecor.markerColor).toBe(activeDecor.activeColor);
});

test("tailwind table engine provides search, pagination, and sorting in pretty tables", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/blog/2023/tables/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const interactiveTable = page.locator('table[data-search="true"]');
  await expect(interactiveTable).toBeVisible();
  await expect(interactiveTable).toHaveClass(/af-table-enhanced/);

  const searchInput = page.locator(".af-table-search").first();
  await expect(searchInput).toBeVisible();
  await searchInput.fill("Item 19");
  await expect(interactiveTable.locator("tbody tr")).toHaveCount(1);

  await searchInput.fill("");
  const sortableHeader = interactiveTable.locator('thead th[data-field="id"]');
  await sortableHeader.click();
  await sortableHeader.click();
  await expect(interactiveTable.locator("tbody tr").first().locator("td").nth(1)).toHaveText("20");
});

test("lightbox galleries open in-page modal instead of navigating away", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/blog/2024/photo-gallery/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const firstLightboxLink = page.locator("a[data-lightbox]").first();
  const firstHref = await firstLightboxLink.getAttribute("href");
  await firstLightboxLink.click();

  const overlay = page.locator(".al-lightbox-overlay");
  await expect(overlay).toHaveClass(/is-open/);
  await expect(page.locator(".al-lightbox-image")).toHaveAttribute("src", firstHref);

  const firstImageSrc = await page.locator(".al-lightbox-image").getAttribute("src");
  await page.locator(".al-lightbox-next").click();
  await expect(page.locator(".al-lightbox-image")).not.toHaveAttribute("src", firstImageSrc);

  await page.keyboard.press("Escape");
  await expect(overlay).not.toHaveClass(/is-open/);
});

test("core pages no longer emit jQuery-style runtime errors", async ({ page }) => {
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      failures.push(message.text());
    }
  });

  await preparePage(page, "light");
  const pages = ["/al-folio/", "/al-folio/projects/", "/al-folio/blog/2024/photo-gallery/", "/al-folio/blog/2023/tables/"];

  for (const target of pages) {
    await page.goto(target, { waitUntil: "networkidle" });
    await stabilizeVisuals(page);
  }

  const jqueryFailures = failures.filter((message) => /\$\s*is not defined|lightbox/i.test(message));
  expect(jqueryFailures).toEqual([]);
});

test("press kit surfaces maintain readable contrast in light and dark themes", async ({ context }, testInfo) => {
  const measurePressKitContrast = async (targetPage) =>
    targetPage.evaluate(() => {
      const parseRgba = (color) => {
        const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!match) {
          return null;
        }
        return {
          r: Number(match[1]),
          g: Number(match[2]),
          b: Number(match[3]),
          a: match[4] === undefined ? 1 : Number(match[4]),
        };
      };

      const getEffectiveBg = (el) => {
        let current = el;
        while (current) {
          const parsed = parseRgba(window.getComputedStyle(current).backgroundColor);
          if (parsed && parsed.a > 0) {
            return parsed;
          }
          current = current.parentElement;
        }
        return { r: 255, g: 255, b: 255, a: 1 };
      };

      const relativeLuminance = ({ r, g, b }) => {
        const toLinear = (channel) => {
          const s = channel / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
      };

      const contrastRatio = (fg, bg) => {
        const l1 = relativeLuminance(fg);
        const l2 = relativeLuminance(bg);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };

      const pressKit = document.querySelector("#press-kit");
      if (!pressKit) {
        return null;
      }

      const targets = [
        { name: "one-liner blockquote", el: pressKit.querySelector("blockquote") },
        ...Array.from(pressKit.querySelectorAll(":scope > .card")).map((el, idx) => ({
          name: `bio card ${idx + 1}`,
          el,
        })),
        { name: "fact sheet table", el: pressKit.querySelector("table tbody td") },
      ];

      return {
        theme: document.documentElement.getAttribute("data-theme"),
        results: targets.map(({ name, el }) => {
          if (!el) {
            return { name, missing: true, ratio: 0 };
          }
          const fg = parseRgba(window.getComputedStyle(el).color);
          const bg = getEffectiveBg(el);
          return {
            name,
            missing: false,
            fg,
            bg,
            ratio: fg && bg ? contrastRatio(fg, bg) : 0,
          };
        }),
      };
    });

  for (const theme of ["light", "dark"]) {
    const themePage = await context.newPage();
    await preparePage(themePage, theme);
    await themePage.goto("/al-folio/press/#press-kit", { waitUntil: "networkidle" });
    await stabilizeVisuals(themePage);

    const audit = await measurePressKitContrast(themePage);
    expect(audit).not.toBeNull();
    expect(audit.theme).toBe(theme);
    expect(audit.results).toHaveLength(4);
    for (const item of audit.results) {
      expect(item.missing, `${item.name} should exist in #press-kit`).toBeFalsy();
      expect(item.ratio, `${item.name} contrast in ${theme} mode`).toBeGreaterThanOrEqual(4.5);
    }
    await themePage.close();
  }

  // Verify live theme toggle updates Press Kit surfaces without reload on desktop.
  if (testInfo.project.name !== "mobile") {
    const togglePage = await context.newPage();
    await preparePage(togglePage, "light");
    await togglePage.goto("/al-folio/press/#press-kit", { waitUntil: "networkidle" });
    await stabilizeVisuals(togglePage);

    await togglePage.click("#light-toggle");
    await expect(togglePage.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(togglePage.locator("html")).not.toHaveClass(/transition/);
    const toggledAudit = await measurePressKitContrast(togglePage);
    expect(toggledAudit.theme).toBe("dark");
    for (const item of toggledAudit.results) {
      expect(item.ratio, `${item.name} contrast after live theme toggle`).toBeGreaterThanOrEqual(4.5);
    }
    await togglePage.close();
  }

  // Verify system dark mode renders dark surfaces on first load.
  const systemDarkPage = await context.newPage();
  await systemDarkPage.emulateMedia({ colorScheme: "dark" });
  await preparePage(systemDarkPage, "system");
  await systemDarkPage.goto("/al-folio/press/#press-kit", { waitUntil: "networkidle" });
  await stabilizeVisuals(systemDarkPage);

  const systemDarkAudit = await measurePressKitContrast(systemDarkPage);
  expect(systemDarkAudit.theme).toBe("dark");
  for (const item of systemDarkAudit.results) {
    expect(item.ratio, `${item.name} contrast in system dark mode`).toBeGreaterThanOrEqual(4.5);
  }
  await systemDarkPage.close();
});

test("localized 404 page disables auto-redirect, opens search modal, and lists quick links", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/404.html", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  await expect(page.locator('meta[http-equiv="refresh"]')).toHaveCount(0);
  await expect(page.locator("h1.post-title")).toContainText("页面未找到");
  await expect(page.getByText(/Page not found\./)).toBeVisible();

  await page.evaluate(() => {
    const ninjaKeys = document.querySelector("ninja-keys");
    if (!ninjaKeys || typeof ninjaKeys.open !== "function") {
      return;
    }
    ninjaKeys.__openCalled = false;
    const originalOpen = ninjaKeys.open.bind(ninjaKeys);
    ninjaKeys.open = () => {
      ninjaKeys.__openCalled = true;
      return originalOpen();
    };
  });

  const searchButton = page.locator("#not-found-search-btn");
  await expect(searchButton).toBeVisible();
  await searchButton.click();

  const modalOpened = await page.evaluate(() => Boolean(document.querySelector("ninja-keys")?.__openCalled));
  expect(modalOpened).toBeTruthy();

  const expectedLinks = [
    { label: "关于", href: "/al-folio/" },
    { label: "项目", href: "/al-folio/projects/" },
    { label: "演讲", href: "/al-folio/talks/" },
    { label: "媒体", href: "/al-folio/press/" },
    { label: "简历", href: "/al-folio/cv/" },
    { label: "日志", href: "/al-folio/blog/" },
  ];

  const linkContainer = page.locator("[data-not-found-links]");
  await expect(linkContainer.locator("a")).toHaveCount(expectedLinks.length);
  for (const item of expectedLinks) {
    const link = linkContainer.locator(`a[href="${item.href}"]`);
    await expect(link).toBeVisible();
    await expect(link).toContainText(item.label);
  }
});

test("press kit copy uses Clipboard API and falls back to selectable box without document.execCommand", async ({ context }) => {
  // 1. Clipboard API resolves -> button enters copied state without execCommand.
  const successPage = await context.newPage();
  await preparePage(successPage, "light");
  await successPage.addInitScript(() => {
    window.__copiedTexts = [];
    window.__execCommandCalls = 0;
    document.execCommand = () => {
      window.__execCommandCalls += 1;
      return true;
    };
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text) => {
          window.__copiedTexts.push(text);
          return Promise.resolve();
        },
      },
      configurable: true,
    });
  });

  await successPage.goto("/al-folio/press/#press-kit", { waitUntil: "networkidle" });
  await stabilizeVisuals(successPage);

  const expectedText = await successPage.locator("#press-kit-oneliner").evaluate((el) => (el.innerText || el.textContent || "").trim());
  const copyBtn = successPage.locator('.pk-copy-btn[data-copy-target="press-kit-oneliner"]');
  await expect(copyBtn).toBeVisible();
  await copyBtn.click();

  await expect(copyBtn).toHaveClass(/is-copied/);
  await expect(successPage.locator(".pk-copy-fallback")).toHaveCount(0);
  expect(await successPage.evaluate(() => window.__copiedTexts)).toEqual([expectedText]);
  expect(await successPage.evaluate(() => window.__execCommandCalls)).toBe(0);
  await successPage.close();

  // 2. Clipboard API rejects -> accessible selectable fallback opens without execCommand.
  const rejectPage = await context.newPage();
  await preparePage(rejectPage, "light");
  await rejectPage.addInitScript(() => {
    window.__execCommandCalls = 0;
    document.execCommand = () => {
      window.__execCommandCalls += 1;
      return true;
    };
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: () => Promise.reject(new Error("Clipboard permission denied")),
      },
      configurable: true,
    });
  });

  await rejectPage.goto("/al-folio/press/#press-kit", { waitUntil: "networkidle" });
  await stabilizeVisuals(rejectPage);

  await rejectPage.locator('.pk-copy-btn[data-copy-target="press-kit-oneliner"]').click();
  const rejectFallback = rejectPage.locator(".pk-copy-fallback");
  await expect(rejectFallback).toBeVisible();
  await expect(rejectFallback.locator(".pk-copy-fallback-field")).toHaveValue(expectedText);
  expect(await rejectPage.evaluate(() => window.__execCommandCalls)).toBe(0);
  await rejectPage.close();

  // 3. Non-secure context -> accessible selectable fallback opens without execCommand.
  const insecurePage = await context.newPage();
  await preparePage(insecurePage, "light");
  await insecurePage.addInitScript(() => {
    window.__execCommandCalls = 0;
    document.execCommand = () => {
      window.__execCommandCalls += 1;
      return true;
    };
    Object.defineProperty(window, "isSecureContext", {
      value: false,
      configurable: true,
    });
  });

  await insecurePage.goto("/al-folio/press/#press-kit", { waitUntil: "networkidle" });
  await stabilizeVisuals(insecurePage);

  await insecurePage.locator('.pk-copy-btn[data-copy-target="press-kit-oneliner"]').click();
  const insecureFallback = insecurePage.locator(".pk-copy-fallback");
  await expect(insecureFallback).toBeVisible();
  await expect(insecureFallback.locator(".pk-copy-fallback-field")).toHaveValue(expectedText);
  expect(await insecurePage.evaluate(() => window.__execCommandCalls)).toBe(0);
  await insecurePage.close();
});

test("search shortcut hint uses userAgentData.platform with userAgent fallback instead of navigator.platform", async ({ context }) => {
  const cases = [
    {
      name: "Apple via userAgentData.platform",
      userAgentData: { platform: "macOS" },
      userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36",
      platform: "Linux x86_64",
      expected: "⌘k",
    },
    {
      name: "Apple via userAgent fallback when userAgentData is missing",
      userAgentData: undefined,
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      platform: "Linux x86_64",
      expected: "⌘k",
    },
    {
      name: "Non-Apple when userAgentData.platform is empty",
      userAgentData: { platform: "" },
      userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36",
      platform: "MacIntel",
      expected: "ctrl k",
    },
    {
      name: "Non-Apple via userAgentData.platform Windows",
      userAgentData: { platform: "Windows" },
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      platform: "MacIntel",
      expected: "ctrl k",
    },
  ];

  for (const tc of cases) {
    const testPage = await context.newPage();
    await preparePage(testPage, "light");
    await testPage.addInitScript(({ userAgentData, userAgent, platform }) => {
      Object.defineProperty(navigator, "userAgentData", {
        get: () => userAgentData,
        configurable: true,
      });
      Object.defineProperty(navigator, "userAgent", {
        get: () => userAgent,
        configurable: true,
      });
      Object.defineProperty(navigator, "platform", {
        get: () => platform,
        configurable: true,
      });
    }, tc);

    await testPage.goto("/al-folio/", { waitUntil: "networkidle" });
    await expect(testPage.locator("#search-shortcut-hint"), tc.name).toHaveText(tc.expected);
    await testPage.close();
  }
});
