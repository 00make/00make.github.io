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

  const searchButton = page.locator("#search-toggle");
  const visibleSearchText = (await searchButton.locator(".nav-link").innerText()).trim();
  expect(visibleSearchText.length).toBeGreaterThan(0);
  await expect(searchButton).toHaveAccessibleName(/(Open search|打开站内搜索)/i);

  await searchButton.click();
  await expect(page.locator("#pagefind-modal")).toHaveClass(/\bis-open\b/);

  const searchCursor = await searchButton.evaluate((el) => window.getComputedStyle(el).cursor);
  const themeCursor = await page.locator("#light-toggle").evaluate((el) => window.getComputedStyle(el).cursor);
  expect(searchCursor).toBe("pointer");
  expect(themeCursor).toBe("pointer");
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
