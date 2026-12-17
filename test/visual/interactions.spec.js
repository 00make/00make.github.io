const { test, expect } = require("@playwright/test");
const { preparePage, stabilizeVisuals } = require("./helpers");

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

  const page1PrevLink = pagination.first().locator(".af-page-item").first().locator(".af-page-link");
  await expect(page1PrevLink).toHaveAttribute("role", "link");
  await expect(page1PrevLink).toHaveAttribute("aria-disabled", "true");
  expect(await page1PrevLink.getAttribute("href")).toBeNull();
  expect(await page1PrevLink.getAttribute("tabindex")).toBeNull();

  const page1Current = pagination.first().locator('.af-page-link[aria-current="page"]');
  await expect(page1Current).toHaveCount(1);
  await expect(page1Current).toHaveText("1");
  await expect(pagination.first().locator(".af-page-item.active .af-page-link")).toHaveAttribute("aria-current", "page");

  const page1NextLink = pagination.first().locator(".af-page-item").last().locator(".af-page-link");
  expect(await page1NextLink.getAttribute("href")).toBeTruthy();
  expect(await page1NextLink.getAttribute("aria-disabled")).toBeNull();
  expect(await page1NextLink.getAttribute("tabindex")).toBeNull();

  await page.goto("/al-folio/blog/page/2/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const page2Pagination = page.locator(".af-pagination").first();
  await expect(page2Pagination).toBeVisible();

  const page2PrevLink = page2Pagination.locator(".af-page-item").first().locator(".af-page-link");
  expect(await page2PrevLink.getAttribute("href")).toBeTruthy();
  expect(await page2PrevLink.getAttribute("aria-disabled")).toBeNull();
  expect(await page2PrevLink.getAttribute("tabindex")).toBeNull();
  expect(await page2PrevLink.evaluate((node) => node.tabIndex)).toBe(0);
  await page2PrevLink.focus();
  await expect(page2PrevLink).toBeFocused();

  const page2Current = page2Pagination.locator('.af-page-link[aria-current="page"]');
  await expect(page2Current).toHaveCount(1);
  await expect(page2Current).toHaveText("2");
  await expect(page2Pagination.locator(".af-page-item.active .af-page-link")).toHaveAttribute("aria-current", "page");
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

test("localized 404 page disables auto-redirect, renders inline search form, opens search modal, and lists quick links", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/404.html", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  await expect(page.locator('meta[http-equiv="refresh"]')).toHaveCount(0);
  await expect(page.locator("h1.post-title")).toContainText("页面未找到");
  await expect(page.getByText(/Page not found\./)).toBeVisible();

  const searchForm = page.locator('.not-found-actions form[method="get"]');
  await expect(searchForm).toBeVisible();
  await expect(searchForm).toHaveAttribute("action", "/al-folio/search/");
  await expect(searchForm.locator('input[name="q"]')).toBeVisible();
  await expect(searchForm.locator('button[type="submit"]')).toBeVisible();

  const searchButton = page.locator("#not-found-search-btn");
  await expect(searchButton).toBeVisible();
  await searchButton.click();

  const pagefindModal = page.locator("#pagefind-modal");
  await expect(pagefindModal).toBeVisible();
  await expect(pagefindModal).toHaveClass(/\bis-open\b/);

  await page.keyboard.press("Escape");
  await expect(pagefindModal).not.toHaveClass(/\bis-open\b/);

  const expectedLinks = [
    { label: "关于", href: "/al-folio/" },
    { label: "项目", href: "/al-folio/projects/" },
    { label: "演讲", href: "/al-folio/talks/" },
    { label: "荣誉", href: "/al-folio/awards/" },
    { label: "媒体", href: "/al-folio/press/" },
    { label: "简历", href: "/al-folio/cv/" },
    { label: "日志", href: "/al-folio/blog/" },
    { label: "全站搜索", href: "/al-folio/search/" },
    { label: "English Overview", href: "/al-folio/en/" },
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
