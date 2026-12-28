import type { Style } from "./config";
export const icon = (s: string) =>
  /icon|font.?awesome|material[-_ ]|(?:^|\s)(?:fa[brsldt]?|bi|ri|mdi|anticon|fi|glyphicon|symbol|lucide|ph)(?:-|\s|$)|wingdings|webdings|dingbat|symbol|bootstrap-icons|remix|octicon|codicon|icomoon|feather|glyph|fluent.?system/i.test(
    s,
  );
const quote = (s: string) => JSON.stringify(s);
export function compile(s: Style) {
  const split = !!(s.range && s.cjk);
  const face =
    s.face +
    (split
      ? "@font-face{font-family:FFXCJK;src:local(" +
        quote(s.cjk) +
        ");unicode-range:" +
        s.range +
        "}"
      : "");
  function stack(kind: "sans" | "serif" | "mono") {
    return [
      ...new Set(
        [
          split ? "FFXCJK" : "",
          kind === "mono" ? "" : s.latin,
          s[kind],
          ...(kind === "mono"
            ? ["Menlo", "Liberation Mono"]
            : kind === "sans"
              ? ["Roboto", "Helvetica Neue"]
              : ["Noto Serif"]),
          ...(split ? [] : [s.cjk, "PingFang SC", "Noto Sans CJK SC"]),
          kind === "mono"
            ? "Courier New"
            : kind === "sans"
              ? "Arial"
              : "Times New Roman",
        ].filter(Boolean),
      ),
    ]
      .map(quote)
      .concat(
        kind === "mono"
          ? "monospace"
          : kind === "sans"
            ? "sans-serif"
            : "serif",
      )
      .join(",");
  }
  const props: Record<string, string> = {};
  if (s.axis) props["font-variation-settings"] = '"wght" ' + s.axis;
  if (s.smooth) {
    props["-webkit-font-smoothing"] = s.smooth === 2 ? "antialiased" : "auto";
    props["-moz-osx-font-smoothing"] = "grayscale";
    props["text-rendering"] =
      s.smooth === 2 ? "geometricPrecision" : "optimizeLegibility";
  }
  if (s.spacing) props["letter-spacing"] = s.spacing + "px";
  if (s.line) props["line-height"] = String(s.line);
  const color =
    "color-mix(in srgb,currentColor " + s.opacity + "%,transparent)";
  if (s.shadow) props["text-shadow"] = "0 0 " + s.shadow + "px " + color;
  if (s.stroke) props["-webkit-text-stroke"] = s.stroke + "px " + color;
  return { face, stack, props };
}
