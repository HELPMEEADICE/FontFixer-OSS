import { observe, read, save } from "./store";
import { resolve, type Config } from "./config";
import { compile, icon } from "./css";
const host =
  location.hostname ||
  (self.origin === "null" ? "" : new URL(self.origin).hostname);
const mark = "data-ffx-" + crypto.getRandomValues(new Uint32Array(1))[0];
let config: Config,
  frame = 0,
  overlay: HTMLElement | undefined,
  original = false;
const sheets = new Map<
  Document | ShadowRoot,
  CSSStyleSheet | HTMLStyleElement
>();
const tracked = new Set<Element>();
let link: HTMLLinkElement | undefined;
function clear(reset = true) {
  for (const [root, s] of sheets) {
    if (s instanceof HTMLStyleElement) s.remove();
    else
      root.adoptedStyleSheets = root.adoptedStyleSheets.filter((x) => x !== s);
  }
  sheets.clear();
  if (reset) {
    for (const e of tracked) e.removeAttribute(mark);
    tracked.clear();
  }
}
function inject(root: Document | ShadowRoot, css: string) {
  try {
    const s = new CSSStyleSheet();
    s.replaceSync(css);
    root.adoptedStyleSheets.push(s);
    sheets.set(root, s);
  } catch {
    const s = document.createElement("style");
    s.textContent = css;
    (root === document ? document.documentElement : root).appendChild(s);
    sheets.set(root, s);
  }
}
function queue() {
  if (!frame && config) frame = requestAnimationFrame(render);
}
let lastRender = 0,
  delay = 0;
const observer = new MutationObserver((records) => {
  if (
    records.every(
      (r) =>
        r.type === "characterData" &&
        !/[\uE000-\uF8FF]/.test(r.target.textContent || ""),
    )
  )
    return;
  if (!delay)
    delay = window.setTimeout(
      () => {
        delay = 0;
        queue();
      },
      Math.max(0, Math.min(250, lastRender * 5)),
    );
});
function render() {
  frame = 0;
  if (!document.documentElement) {
    observer.observe(document, { childList: true });
    return;
  }
  const started = performance.now();
  observer.disconnect();
  const { style: s, enabled } = resolve(config, host);
  clear(!enabled || original);
  const url = enabled && !original ? s.url : "";
  if (
    (link?.getAttribute("href") || "") !== url ||
    (link && !link.isConnected)
  ) {
    link?.remove();
    link = undefined;
    if (url) {
      link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = url;
      link.referrerPolicy = "no-referrer";
      link.onload = queue;
      document.documentElement.appendChild(link);
    }
  }
  if (!enabled || original) return;
  const { stack, face, props } = compile(s);
  const excludes = s.exclude.split("\n").filter((x) => x.trim());
  const assignments = new Map<Element, string>();
  const pending = new Map<Document | ShadowRoot, string>();
  function scan(root: Document | ShadowRoot) {
    const groups = new Map<string, number>();
    let css = face;
    const skip = new Set<Element>();
    for (const e of root.querySelectorAll("*")) {
      if (
        e === overlay ||
        !(
          e instanceof HTMLElement ||
          e instanceof SVGSVGElement ||
          e instanceof MathMLElement
        ) ||
        e.matches("head,script,style,link,meta,noscript,template")
      )
        continue;
      const parent = e.parentElement;
      if (parent && skip.has(parent)) {
        skip.add(e);
        continue;
      }
      const cs = getComputedStyle(e),
        family = cs.fontFamily;
      const protect =
        icon((e.getAttribute("class") || "") + " " + family) ||
        e.matches("svg") ||
        e.matches('math,[role="img"],[contenteditable=true]') ||
        excludes.some((x) => {
          try {
            return e.matches(x);
          } catch {
            return false;
          }
        }) ||
        /^[\uE000-\uF8FF]+$/u.test(e.firstChild?.nodeValue?.trim() || "");
      const code =
        e.matches("code,pre,kbd,samp,tt") ||
        /monospace|consolas|courier|menlo|monaco|\bmono\b/i.test(family);
      const generic =
        /^(sans-serif|serif|system-ui|monospace|ui-\w+|Times New Roman|Arial|"Times New Roman")$/i.test(
          family,
        );
      const replace =
        s.mode === 2 ||
        generic ||
        (s.mode === 1 &&
          (code ||
            e.matches(
              "body,p,h1,h2,h3,h4,h5,h6,div,span,a,article,section,main,li,td,th,label,button,input,textarea,select,blockquote,small,strong,b,em,figcaption,summary",
            )));
      if (protect) skip.add(e);
      else if (e.shadowRoot) scan(e.shadowRoot);
      if (!protect && !replace) continue;
      const declarations: Record<string, string> = protect
        ? {
            "font-family": family,
            "font-size": cs.fontSize,
            "font-weight": cs.fontWeight,
            "line-height": cs.lineHeight,
            "letter-spacing": cs.letterSpacing,
            "text-shadow": cs.textShadow,
            "-webkit-text-stroke": cs.webkitTextStroke,
            "font-variation-settings": cs.fontVariationSettings,
            "text-rendering": cs.textRendering,
          }
        : {
            ...props,
            "font-family": stack(
              code
                ? "mono"
                : /(^|,\s*)serif$|georgia|times new roman|songti|simsun/i.test(
                      family,
                    )
                  ? "serif"
                  : "sans",
            ),
          };
      if (!protect && s.weight)
        declarations["font-weight"] = String(
          Math.max(1, Math.min(1000, Number(cs.fontWeight) + s.weight)),
        );
      if (!protect && s.size !== 100)
        declarations["font-size"] =
          (parseFloat(cs.fontSize) * s.size) / 100 + "px";
      const body = Object.entries(declarations)
        .map(([k, v]) => k + ":" + v + "!important")
        .join(";");
      if (!groups.has(body)) {
        const id = groups.size;
        groups.set(body, id);
        css +=
          (s.mode === 2 ? ":is(#" + mark + ",*)".repeat(3) : "") +
          "[" +
          mark +
          '="' +
          id +
          '"][' +
          mark +
          "]{" +
          body +
          "}";
      }
      assignments.set(e, String(groups.get(body)));
    }
    pending.set(root, css);
    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "style", "id", "role"],
    });
  }
  scan(document);
  for (const e of tracked) if (!assignments.has(e)) e.removeAttribute(mark);
  tracked.clear();
  for (const [e, id] of assignments) {
    if (e.getAttribute(mark) !== id) e.setAttribute(mark, id);
    tracked.add(e);
  }
  for (const [root, css] of pending) inject(root, css);
  lastRender = performance.now() - started;
}
function update(c: Config) {
  config = c;
  if (frame) cancelAnimationFrame(frame);
  render();
}
observe(update);
void read().then(update);
document.addEventListener("DOMContentLoaded", queue);
document.addEventListener(
  "load",
  (ev) => {
    if (ev.target instanceof HTMLLinkElement && ev.target.rel === "stylesheet")
      queue();
  },
  true,
);
window.addEventListener("load", queue);
window.addEventListener("resize", queue);
function selector(e: Element): string {
  if (e.id) return "#" + CSS.escape(e.id);
  const tag = e.localName;
  if (e.classList.length)
    return tag + Array.from(e.classList, (c) => "." + CSS.escape(c)).join("");
  return e.parentElement
    ? selector(e.parentElement) +
        " > " +
        tag +
        ":nth-child(" +
        (Array.from(e.parentElement.children).indexOf(e) + 1) +
        ")"
    : tag;
}
// Compare fallback advances for the hovered text. Chrome does not expose per-glyph faces to content scripts.
function estimate(e: Element, cs: CSSStyleDeclaration) {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return "";
  const sample = (e.textContent || "").trim().slice(0, 32) || "Aa09";
  const candidates = cs.fontFamily.match(/"[^"]+"|'[^']+'|[^,]+/g) || [];
  function measure(name: string) {
    ctx!.font = cs.fontStyle + " " + cs.fontWeight + " 48px " + name;
    return ctx!.measureText(sample).width;
  }
  for (const name of candidates) {
    const font = name.trim();
    if (!font) continue;
    if (
      ["serif", "sans-serif", "monospace"].some(
        (f) => measure(font + "," + f) !== measure(f),
      )
    )
      return font;
  }
  return "";
}
function inspect() {
  if (overlay || !config) return;
  const en = config.lang === "en";
  overlay = document.createElement("div");
  overlay.style.cssText =
    "all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important";
  const root = overlay.attachShadow({ mode: "closed" }),
    box = document.createElement("div"),
    tip = document.createElement("div");
  box.style.cssText =
    "position:absolute;outline:2px solid #986aff;background:#986aff20";
  tip.style.cssText =
    "position:absolute;background:#231d35;color:white;padding:14px;border-radius:16px;font:14px/1.6 system-ui;max-width:min(420px,85vw);overflow-wrap:anywhere;white-space:pre-line";
  root.append(box, tip);
  document.documentElement.append(overlay);
  let hovered: Element | undefined,
    found = "",
    last: MouseEvent | undefined;
  function move(ev: MouseEvent) {
    last = ev;
    const e = ev.composedPath()[0] || hovered;
    if (!(e instanceof Element)) return;
    const b = e.getBoundingClientRect(),
      cs = getComputedStyle(e);
    Object.assign(box.style, {
      left: b.x + "px",
      top: b.y + "px",
      width: b.width + "px",
      height: b.height + "px",
    });
    if (hovered !== e) {
      found = estimate(e, cs);
      hovered = e;
    }
    tip.textContent =
      (found ? (en ? "Estimated face · " : "推测字体 · ") + found + "\n" : "") +
      selector(e) +
      "\n" +
      cs.fontFamily +
      "\n" +
      cs.fontSize +
      " / " +
      cs.lineHeight +
      " · " +
      cs.fontWeight +
      " · " +
      cs.letterSpacing +
      "\n" +
      (en
        ? "Click to exclude · Hold Alt for original · Esc"
        : "点击排除 · 按住 Alt 对比原始字体 · Esc 退出");
    tip.style.left =
      Math.max(0, Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth)) +
      "px";
    tip.style.top =
      (ev.clientY + tip.offsetHeight + 20 > innerHeight
        ? Math.max(0, ev.clientY - tip.offsetHeight - 14)
        : ev.clientY + 14) + "px";
  }
  function end() {
    overlay?.remove();
    overlay = undefined;
    original = false;
    queue();
    removeEventListener("mousemove", move, true);
    removeEventListener("click", click, true);
    removeEventListener("keydown", key, true);
    removeEventListener("keyup", key, true);
    removeEventListener("blur", end);
  }
  function key(ev: KeyboardEvent) {
    if (ev.key === "Escape") end();
    else if (ev.key === "Alt") {
      ev.preventDefault();
      original = ev.type === "keydown";
      queue();
      requestAnimationFrame(() => {
        if (last && hovered) {
          found = estimate(hovered, getComputedStyle(hovered));
          move(last);
        }
      });
    }
  }
  function click(ev: MouseEvent) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const e = ev.composedPath()[0];
    if (e instanceof Element && host) {
      const c = structuredClone(config);
      let r = c.rules.findLast((r) => r.pattern === host);
      if (!r) {
        r = { pattern: host, enabled: resolve(c, host).site, style: {} };
        c.rules.push(r);
      }
      r.style.exclude = [resolve(c, host).style.exclude, selector(e)]
        .filter(Boolean)
        .join("\n");
      void save(c);
    }
    end();
  }
  addEventListener("mousemove", move, true);
  addEventListener("click", click, true);
  addEventListener("keydown", key, true);
  addEventListener("keyup", key, true);
  addEventListener("blur", end);
}
chrome.runtime.onMessage.addListener((msg, _, reply) => {
  if (msg === "host") reply(host);
  if (msg === "inspect") {
    inspect();
    reply(!!overlay);
  }
});
