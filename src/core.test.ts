import { test, expect } from "vitest";
import { initial, defaults, resolve, parse } from "./config";
import { compile, icon } from "./css";
import { palette } from "./color";
test("scope", () => {
  const c = {
    ...initial,
    allow: true,
    rules: ["a.test", "*.test", "/test$/"].map((pattern, i) => ({
      pattern,
      enabled: i !== 1,
      style: { size: 100 + i },
    })),
  };
  expect(resolve(c, "a.test").style.size).toBe(100);
  expect(resolve(c, "b.test").enabled).toBe(false);
  expect(resolve(c, "test").enabled).toBe(true);
  expect(resolve(c, "other").enabled).toBe(false);
});
test.each([
  "fa-solid",
  "bi-box",
  "material-symbols-rounded",
  "anticon",
  "el-icon",
  "codicon",
  "Font Awesome 6",
  "ri-home",
  "octicon",
  "iconfont",
])("protect %s", (s) => expect(icon(s)).toBe(true));
test("stack", () => {
  const css = compile({
    ...defaults,
    range: "U+4E00-9FFF",
    latin: "Inter",
    axis: 500,
  });
  expect(css.stack("sans")).toMatch(/^"FFXCJK","Inter"/);
  expect(css.face).toContain("unicode-range");
  expect(css.props["font-variation-settings"]).toContain("500");
});
test("roundtrip", () => {
  expect(parse(JSON.parse(JSON.stringify(initial)))).toEqual(initial);
  expect(parse({ version: 1, global: { size: 110 } }).global.size).toBe(110);
});
test.each([
  { version: 3 },
  { global: { ...defaults, face: "body{}" } },
  { rules: [{ pattern: "/(/", enabled: true, style: {} }] },
  { seed: "red" },
])("reject %j", (v) => expect(() => parse({ ...initial, ...v })).toThrow());
test.each([true, false])("contrast %s", (dark) => {
  for (const seed of ["#6950ce", "#808080", "#00ff00", "#ffff00"]) {
    const p = palette(seed, dark);
    function lum(hex: string) {
      return hex
        .slice(1)
        .match(/../g)!
        .reduce((sum, x, i) => {
          const v = parseInt(x, 16) / 255;
          return (
            sum +
            [0.2126, 0.7152, 0.0722][i] *
              (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          );
        }, 0.05);
    }
    for (const k of Object.keys(p).filter((k) => k.startsWith("--on-"))) {
      const r = lum(p[k]) / lum(p[k.replace("on-", "")]);
      expect(Math.max(r, 1 / r)).toBeGreaterThan(4.5);
    }
  }
});
test("global switch overrides an allowed site", () => {
  expect(
    resolve(
      {
        ...initial,
        enabled: false,
        rules: [{ pattern: "a.test", enabled: true, style: {} }],
      },
      "a.test",
    ).enabled,
  ).toBe(false);
});
test("wildcard boundary and partial inheritance", () => {
  const c = {
    ...initial,
    allow: true,
    rules: [
      { pattern: "*.example.com", enabled: true, style: { weight: 80 } },
      { pattern: "www.example.com", enabled: true, style: { size: 125 } },
    ],
  };
  expect(resolve(c, "www.example.com").style).toMatchObject({
    weight: 80,
    size: 125,
  });
  for (const h of ["example.com", "fakeexample.com", "example.com.org"])
    expect(resolve(c, h).enabled).toBe(false);
});
test("font name escaping, code isolation and text color", () => {
  const { stack, props } = compile({
    ...defaults,
    latin: "Custom Latin",
    mono: 'A"B',
    stroke: 0.2,
    opacity: 25,
  });
  expect(stack("mono")).not.toContain("Custom Latin");
  expect(stack("mono")).toContain(JSON.stringify('A"B'));
  expect(props["-webkit-text-stroke"]).toContain("currentColor 25%");
});
test.each(["http://fonts.example", "javascript:void(0)", "file:///fonts"])(
  "reject stylesheet %s",
  (url) => {
    expect(() => parse({ ...initial, global: { ...defaults, url } })).toThrow();
  },
);
