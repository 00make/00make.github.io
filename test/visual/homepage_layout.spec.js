const { test, expect } = require("@playwright/test");
const { preparePage, stabilizeVisuals } = require("./helpers");

const HOME_PATH = process.env.HOME_PATH || "/al-folio/";

test("desktop homepage keeps intro blockquote and 2x2 metrics beside profile at 1280x800", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop-only layout assertion");

  await page.setViewportSize({ width: 1280, height: 800 });
  await preparePage(page, "light");
  await page.goto(HOME_PATH, { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const layout = await page.evaluate(() => {
    const profile = document.querySelector(".profile");
    const clearfix = document.querySelector("article > .clearfix");
    const blockquote = document.querySelector("article > .clearfix blockquote");
    const firstRow = document.querySelector("article > .clearfix .row");
    const table = document.querySelector("article > .clearfix table");

    if (!profile || !clearfix || !blockquote || !firstRow || !table) {
      return null;
    }

    const cards = Array.from(firstRow.querySelectorAll(".card")).map((card) => {
      const rect = card.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    });

    return {
      profileTop: profile.getBoundingClientRect().top,
      profileBottom: profile.getBoundingClientRect().bottom,
      blockquoteTop: blockquote.getBoundingClientRect().top,
      clearfixHasTableResponsive: clearfix.classList.contains("table-responsive"),
      tableParentIsTableResponsive: table.parentElement?.classList.contains("table-responsive") || false,
      tableParentIsClearfix: table.parentElement === clearfix,
      cards,
    };
  });

  expect(layout).not.toBeNull();
  expect(layout.clearfixHasTableResponsive).toBe(false);
  expect(layout.tableParentIsTableResponsive).toBe(true);
  expect(layout.tableParentIsClearfix).toBe(false);

  // Intro blockquote should align near the top of .profile, not drop below it.
  expect(Math.abs(layout.blockquoteTop - layout.profileTop)).toBeLessThanOrEqual(24);
  expect(layout.blockquoteTop).toBeLessThan(layout.profileBottom);

  // Top four metric cards should form a 2x2 grid beside the floated profile.
  expect(layout.cards).toHaveLength(4);
  expect(Math.abs(layout.cards[0].y - layout.cards[1].y)).toBeLessThanOrEqual(4);
  expect(Math.abs(layout.cards[2].y - layout.cards[3].y)).toBeLessThanOrEqual(4);
  expect(layout.cards[2].y).toBeGreaterThan(layout.cards[0].y);
});

test("homepage milestones table preserves responsive wrapper on narrow mobile viewports", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "mobile-only responsive table assertion");

  await preparePage(page, "light");
  await page.goto(HOME_PATH, { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const tableState = await page.evaluate(() => {
    const clearfix = document.querySelector("article > .clearfix");
    const table = document.querySelector("article > .clearfix table");
    if (!clearfix || !table || !table.parentElement) {
      return null;
    }
    const wrapper = table.parentElement;
    const style = window.getComputedStyle(wrapper);
    return {
      clearfixHasTableResponsive: clearfix.classList.contains("table-responsive"),
      wrapperHasTableResponsive: wrapper.classList.contains("table-responsive"),
      wrapperOverflowX: style.overflowX,
      wrapperDisplay: style.display,
      docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });

  expect(tableState).not.toBeNull();
  expect(tableState.clearfixHasTableResponsive).toBe(false);
  expect(tableState.wrapperHasTableResponsive).toBe(true);
  expect(["auto", "scroll"]).toContain(tableState.wrapperOverflowX);
  expect(tableState.wrapperDisplay).toBe("block");
  expect(tableState.docOverflow).toBe(false);
});

test("homepage milestones table receives table-dark in dark mode", async ({ page }) => {
  await preparePage(page, "dark");
  await page.goto(HOME_PATH, { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const table = page.locator("article > .clearfix table").first();
  await expect(table).toBeVisible();
  await expect(table).toHaveClass(/table-dark/);
  await expect(table).toHaveClass(/table-hover/);
  await expect(table.locator("xpath=..")).toHaveClass(/table-responsive/);
});
