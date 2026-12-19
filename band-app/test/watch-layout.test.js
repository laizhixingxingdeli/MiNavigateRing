"use strict";

// Redmi Watch 5/6 (432x514 rectangular) layout check.
//
// manifest.json keeps designWidth 192 for the Xiaomi Smart Band 9 (192x490).
// On a 432 px wide screen the Vela px unit scales by 432/192 = 2.25, leaving
// only 514/2.25 = 228.44 design px of height. This test pins the
// @media (shape: rect) overrides in pages/index/index.ux so the stacked rows
// cannot outgrow that viewport, and keeps the Band 9 base sizes intact.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const INDEX_UX = path.resolve(__dirname, "..", "src", "pages", "index", "index.ux");
const MANIFEST = path.resolve(__dirname, "..", "src", "manifest.json");

const DESIGN_WIDTH = 192;
const WATCH_WIDTH_PX = 432;
const WATCH_HEIGHT_PX = 514;
const LINE_HEIGHT = 1.5;
const WATCH_DESIGN_HEIGHT = (DESIGN_WIDTH * WATCH_HEIGHT_PX) / WATCH_WIDTH_PX;

function styleText() {
  const text = fs.readFileSync(INDEX_UX, "utf8");
  const match = text.match(/<style>([\s\S]*?)<\/style>/);
  assert.ok(match, "index.ux must contain a <style> block");
  return match[1];
}

// Returns the body of the media block and the CSS that remains outside it.
function takeMediaBlock(css, header) {
  const start = css.indexOf(header);
  assert.ok(start !== -1, "missing " + header + " block in index.ux");
  const open = css.indexOf("{", start);
  assert.ok(open !== -1, header + " has no opening brace");
  let depth = 0;
  let end = -1;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") {
      depth += 1;
    } else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  assert.notStrictEqual(end, -1, header + " block is not closed");
  return {
    body: css.slice(open + 1, end),
    rest: css.slice(0, start) + css.slice(end + 1)
  };
}

function rule(block, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(new RegExp(escaped + "\\s*\\{([^}]*)\\}"));
  assert.ok(match, "missing rule " + selector);
  return match[1];
}

function px(declarations, property) {
  const match = declarations.match(new RegExp("(?:^|;)\\s*" + property + "\\s*:\\s*([0-9.]+)px"));
  assert.ok(match, "missing " + property + " in rule: " + declarations);
  return Number(match[1]);
}

test("manifest keeps designWidth 192 shared with Band 9", () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  assert.strictEqual(manifest.config.designWidth, DESIGN_WIDTH);
});

test("@media (shape: rect) shrinks the page to fit a 432x514 watch", () => {
  const style = styleText();
  const media = takeMediaBlock(style, "@media (shape: rect)");
  const base = media.rest;

  // Band 9 (pill-shaped) base sizes stay untouched.
  assert.strictEqual(px(rule(base, ".nav-icon"), "width"), 140);
  assert.strictEqual(px(rule(base, ".nav-icon"), "height"), 140);
  assert.strictEqual(px(rule(base, ".title"), "font-size"), 42);
  assert.strictEqual(px(rule(base, ".distance"), "font-size"), 52);
  assert.strictEqual(px(rule(base, ".distance-short"), "font-size"), 64);
  assert.strictEqual(px(rule(base, ".road"), "font-size"), 34);
  assert.strictEqual(px(rule(base, ".exit"), "font-size"), 26);

  // Redmi Watch 5/6 overrides.
  const iconWidth = px(rule(media.body, ".nav-icon"), "width");
  const iconHeight = px(rule(media.body, ".nav-icon"), "height");
  assert.strictEqual(iconWidth, iconHeight, "the icon must stay square");
  const title = px(rule(media.body, ".title"), "font-size");
  const distance = px(rule(media.body, ".distance"), "font-size");
  const distanceShort = px(rule(media.body, ".distance-short"), "font-size");
  const road = px(rule(media.body, ".road"), "font-size");
  const exit = px(rule(media.body, ".exit"), "font-size");

  // Both classes are applied together; .distance-short must stay the larger tier.
  assert.ok(distanceShort > distance, ".distance-short must override .distance in the rect block");
  assert.ok(title > 0 && distance > 0 && road > 0 && exit > 0);

  // Worst case: every row visible, short distance, line-height 1.5.
  const total = iconHeight + (title + distanceShort + road + exit) * LINE_HEIGHT;
  assert.ok(
    total <= WATCH_DESIGN_HEIGHT,
    "rect layout needs " + total.toFixed(1) + " design px, viewport is " +
      WATCH_DESIGN_HEIGHT.toFixed(1)
  );
});
