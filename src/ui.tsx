import { useEffect, useLayoutEffect, useState, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  Type,
  SlidersHorizontal,
  Globe,
  Palette,
  Sparkles,
  Database,
  ScanSearch,
  Settings,
  ArrowUpRight,
  Trash2,
  Plus,
  Check,
  Languages,
} from "lucide-react";
import { ZodError } from "zod";
import {
  initial,
  defaults,
  parse,
  presets,
  resolve,
  validPattern,
  type Config,
  type Style,
} from "./config";
import { read, save, observe } from "./store";
import { palette } from "./color";
import { Row, Segment, Slider, Switch, Preview } from "./components";
import "@fontsource/material-icons";
import "./ui.css";
const popup = location.pathname.endsWith("popup.html");
const media = matchMedia("(prefers-color-scheme: dark)");
const fonts = [
  "Arial",
  "Segoe UI",
  "Verdana",
  "Tahoma",
  "Inter",
  "Roboto",
  "Helvetica Neue",
  "Georgia",
  "Times New Roman",
  "Consolas",
  "Courier New",
  "JetBrains Mono",
  "Monaco",
  "Menlo",
  "Microsoft YaHei",
  "微软雅黑",
  "宋体",
  "黑体",
  "楷体",
  "PingFang SC",
  "Source Han Sans SC",
  "Source Han Serif SC",
  "Noto Sans CJK SC",
  "Noto Serif CJK SC",
  "Yu Gothic",
  "Malgun Gothic",
];
const seeds = ["#6950ce", "#007f80", "#d54d49", "#497451", "#777777"];
const tab = popup
  ? (await chrome.tabs.query({ active: true, currentWindow: true }))[0]
  : undefined;
const host: string = tab?.id
  ? await chrome.tabs
      .sendMessage(tab.id, "host", { frameId: 0 })
      .catch(() => "")
  : "";
const start = await read();
function App() {
  const [c, set] = useState(start),
    [page, go] = useState(0),
    [system, dark] = useState(media.matches),
    [list, fill] = useState(fonts),
    [pattern, edit] = useState(""),
    [scope, select] = useState(""),
    [msg, show] = useState(""),
    [action, ask] = useState<{ name: string; run: () => void }>();
  const dialog = useRef<HTMLDialogElement>(null),
    undo = useRef<Config | undefined>(undefined),
    timer = useRef(0),
    draft = useRef<Config | undefined>(undefined),
    hide = useRef(0);
  const en = c.lang === "en",
    t = (zh: string, eng: string) => (en ? eng : zh);
  const isDark = c.theme === 2 || (!c.theme && system);
  const colors = useMemo(() => palette(c.seed, isDark), [c.seed, isDark]);
  function toast(text: string) {
    show(text);
    clearTimeout(hide.current);
    hide.current = window.setTimeout(() => show(""), 3500);
  }
  function flush() {
    const next = draft.current;
    if (!next) return;
    draft.current = undefined;
    void save(next)
      .then((status) =>
        toast(
          status === "saved"
            ? next.lang === "en"
              ? "Saved"
              : "已保存"
            : status === "local"
              ? t("已保存到本机，云同步失败", "Saved locally only")
              : t("保存失败", "Save failed"),
        ),
      )
      .catch(() => toast(t("保存失败", "Save failed")));
  }
  useEffect(() => {
    const off = observe((x) => {
      if (!draft.current) set(x);
    });
    const sync = () => dark(media.matches);
    media.addEventListener("change", sync);
    window.addEventListener("pagehide", flush);
    return () => {
      off();
      media.removeEventListener("change", sync);
      window.removeEventListener("pagehide", flush);
    };
  }, []);
  useLayoutEffect(() => {
    document.documentElement.lang = en ? "en" : "zh-CN";
    Object.assign(document.body.style, {
      colorScheme: isDark ? "dark" : "light",
    });
    for (const [key, val] of Object.entries(colors))
      document.body.style.setProperty(key, val);
  }, [colors, en, isDark]);
  useEffect(() => {
    if (action) dialog.current?.showModal();
  }, [action]);
  function change(p: Partial<Config>) {
    const next = { ...c, ...p };
    clearTimeout(timer.current);
    if (!draft.current) {
      try {
        undo.current = parse(c);
      } catch {
        /* Retain the last valid snapshot while editing. */
      }
    }
    set(next);
    draft.current = undefined;
    try {
      parse(next);
    } catch (e) {
      toast(
        t("格式无效，未保存 ", "Invalid, unsaved ") +
          (e instanceof ZodError ? e.issues[0].path.join(".") : " JSON"),
      );
      return;
    }
    draft.current = next;
    timer.current = window.setTimeout(flush, popup ? 60 : 240);
  }
  const state = resolve(c, host),
    target = popup && host ? host : scope;
  const match = c.rules.findLast((x) => x.pattern === target);
  const s = popup && host ? state.style : { ...c.global, ...match?.style };
  function site(name: string, enabled: boolean, style: Partial<Style> = {}) {
    const idx = c.rules.findLastIndex((x) => x.pattern === name);
    const rules = c.rules.slice();
    rules[idx < 0 ? rules.length : idx] = {
      pattern: name,
      enabled,
      style: { ...rules[idx]?.style, ...style },
    };
    change({ rules });
  }
  function apply(v: Partial<Style>) {
    if (target) site(target, match?.enabled ?? state.site, v);
    else change({ global: { ...s, ...v } });
  }
  const main = (
    <Switch
      label={t("全局启用", "Enable globally")}
      on={c.enabled}
      change={(enabled) => change({ enabled })}
    />
  );
  const nav = en
    ? ["Fonts", "Rendering", "Presets", "Sites", "Appearance", "Backup"]
    : ["字体设置", "渲染微调", "精选预设", "站点规则", "界面外观", "配置管理"];
  const names = en
    ? [
        "Windows clarity",
        "macOS soft edges",
        "Chinese reading",
        "Developer mono",
        "Large print",
      ]
    : [
        "Windows 清晰锐化",
        "类 macOS 润泽渲染",
        "中文阅读优化",
        "极客代码等宽增强",
        "护眼大字号",
      ];
  const brand = (
    <header className="brand">
      <img width="36" src="icon.svg" alt="" />
      FontFixer<small>OSS</small>
    </header>
  );
  const quick = (
    <>
      <Slider
        label={t("字重偏移", "Weight offset")}
        n={s.weight}
        min={-300}
        max={300}
        step={10}
        set={(weight) => apply({ weight })}
      />
      <Slider
        label={t(
          "平滑度 · 原始 / 优化 / 精细",
          "Smoothing · Off / Auto / Fine",
        )}
        n={s.smooth}
        min={0}
        max={2}
        step={1}
        set={(smooth) => apply({ smooth })}
      />
    </>
  );
  function preset(i: number) {
    apply({
      ...defaults,
      ...presets[i],
      exclude: s.exclude,
      url: s.url,
      face: s.face,
    });
  }
  async function scan() {
    try {
      const local = await (
        window as Window & {
          queryLocalFonts?: () => Promise<
            { family: string; fullName: string }[]
          >;
        }
      ).queryLocalFonts?.();
      if (!local?.length) throw Error();
      const all = [
        ...new Set([...fonts, ...local.flatMap((f) => [f.family, f.fullName])]),
      ].sort();
      fill(all);
      toast(t("可选字体 ", "Font names ") + all.length);
    } catch {
      toast(
        t(
          "无法读取本机字体，可使用内置列表或手动输入",
          "Scan unavailable. Use the list or type a name.",
        ),
      );
    }
  }
  function backup(rulesOnly: boolean) {
    try {
      parse(c);
    } catch {
      return toast(t("请先修正配置格式", "Fix invalid fields first"));
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            rulesOnly ? { version: 2, rules: c.rules } : parse(c),
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download = rulesOnly ? "FontFixer-rules.json" : "FontFixer.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function restore(file: File) {
    try {
      const data = JSON.parse(await file.text());
      const next = parse(
        Object.keys(data).sort().join() === "rules,version"
          ? { ...c, ...data }
          : data,
      );
      ask({
        name: t("覆盖现有配置？", "Replace current settings?"),
        run: () => {
          select("");
          change(next);
        },
      });
    } catch (e) {
      toast(
        t("导入失败，请检查 ", "Import failed. Check ") +
          (e instanceof ZodError ? e.issues[0].path.join(".") : "JSON"),
      );
    }
  }
  const snack = msg && (
    <div role="status">
      {msg}
      {undo.current && (
        <button
          onClick={() => {
            change(undo.current!);
            undo.current = undefined;
          }}
        >
          {t("撤销", "Undo")}
        </button>
      )}
    </div>
  );
  if (popup)
    return (
      <div className="popup">
        {brand}
        <section>
          {main}
          {host && (
            <Switch
              label={host}
              on={state.site}
              change={(on) => site(host, on)}
            />
          )}
        </section>
        <p>
          {!host
            ? t("此页面不支持注入", "Unsupported page")
            : !state.enabled
              ? t("已暂停", "Paused")
              : t("生效中 · ", "Active · ") +
                (state.pattern || t("全局默认", "Global"))}
        </p>
        <select
          aria-label={nav[2]}
          value=""
          onChange={(e) => preset(+e.target.value)}
        >
          <option value="" disabled>
            {nav[2]}
          </option>
          {names.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </select>
        <section>{quick}</section>
        <header>
          <button
            className="primary"
            disabled={!host}
            onClick={async () => {
              try {
                flush();
                if (
                  !(await chrome.tabs.sendMessage(tab!.id!, "inspect", {
                    frameId: 0,
                  }))
                )
                  throw Error();
                window.close();
              } catch {
                toast(t("请刷新网页后重试", "Reload the page and retry"));
              }
            }}
          >
            <ScanSearch />
            {t("检视字体", "Inspect")}
          </button>
          <button onClick={() => chrome.runtime.openOptionsPage()}>
            <Settings />
            {t("完整设置", "Settings")}
          </button>
        </header>
        {snack}
      </div>
    );
  return (
    <div className="shell">
      <nav>
        {brand}
        <button className="fab" onClick={scan}>
          <ScanSearch />
          {t("扫描本机字体", "Scan local fonts")}
        </button>
        {[Type, SlidersHorizontal, Sparkles, Globe, Palette, Database].map(
          (Icon, i) => (
            <button
              key={i}
              aria-pressed={page === i}
              onClick={() => {
                go(i);
                scrollTo(0, 0);
              }}
            >
              <Icon />
              {nav[i]}
            </button>
          ),
        )}
        <div className="bottom">{main}</div>
      </nav>
      <main>
        <header>
          <h1>{nav[page]}</h1>
          <button onClick={() => change({ lang: en ? "zh" : "en" })}>
            <Languages />
            {en ? "中文" : "English"}
          </button>
        </header>
        <div className="grid">
          <div className="editor">
            {page < 3 && (
              <>
                <header className="scope">
                  <Globe size={18} />
                  <select
                    aria-label={nav[3]}
                    value={scope}
                    onChange={(e) => select(e.target.value)}
                  >
                    <option value="">{t("全局默认", "Global defaults")}</option>
                    {c.rules.map((r) => (
                      <option key={r.pattern}>{r.pattern}</option>
                    ))}
                  </select>
                </header>
                {scope && (
                  <button
                    onClick={() =>
                      change({
                        rules: c.rules.map((r) =>
                          r.pattern === scope ? { ...r, style: {} } : r,
                        ),
                      })
                    }
                  >
                    {t("恢复继承", "Clear overrides")}
                  </button>
                )}
              </>
            )}
            {page === 0 && (
              <>
                <h2>{t("替换策略", "Replacement strategy")}</h2>
                <Segment
                  names={
                    en
                      ? ["Gentle", "Balanced", "Strong"]
                      : ["温和", "平衡", "强力"]
                  }
                  value={s.mode}
                  change={(mode) => apply({ mode })}
                />
                <p>
                  {
                    (en
                      ? [
                          "Generic and default families only",
                          "Text and headings, with a separate code font",
                          "All text except protected elements",
                        ]
                      : [
                          "仅替换通用字体和默认回退字体",
                          "覆盖正文与标题，代码使用独立等宽字体",
                          "全局覆盖，保留图标及排除项",
                        ])[s.mode]
                  }
                </p>
                <h2>{t("字体家族", "Font families")}</h2>
                <section>
                  {(["sans", "serif", "mono", "latin", "cjk"] as const).map(
                    (k, i) => {
                      const label = (
                        en
                          ? [
                              "Sans-serif",
                              "Serif",
                              "Monospace",
                              "Latin first",
                              "CJK fallback",
                            ]
                          : [
                              "无衬线",
                              "衬线",
                              "等宽 / 代码",
                              "西文优先",
                              "中日韩回退",
                            ]
                      )[i];
                      return (
                        <Row label={label} key={k}>
                          <input
                            aria-label={label}
                            list="fonts"
                            placeholder={t("自动", "Auto")}
                            value={s[k]}
                            style={{ fontFamily: s[k] }}
                            onChange={(e) => apply({ [k]: e.target.value })}
                          />
                        </Row>
                      );
                    },
                  )}
                </section>
                <datalist id="fonts">
                  {list.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </datalist>
                <button className="mobile" onClick={scan}>
                  <ScanSearch />
                  {t("扫描本机字体", "Scan local fonts")}
                </button>
                <h2>{t("高级字体来源", "Advanced sources")}</h2>
                <section>
                  {(["range", "url", "face", "exclude"] as const).map(
                    (k, i) => (
                      <label className="row field" key={k}>
                        {
                          [
                            t("中日韩分流范围", "CJK unicode range"),
                            t(
                              "Google Fonts 或 CSS 链接",
                              "Google Fonts or CSS URL",
                            ),
                            "@font-face",
                            t(
                              "排除选择器，每行一个",
                              "Excluded selectors, one per line",
                            ),
                          ][i]
                        }
                        <textarea
                          rows={i < 2 ? 1 : 3}
                          value={s[k]}
                          placeholder={
                            [
                              "U+4E00-9FFF",
                              "https://fonts.googleapis.com/css2?family=Inter",
                              '@font-face { font-family: Demo; src: local("Arial"); }',
                              ".logo",
                            ][i]
                          }
                          onChange={(e) => apply({ [k]: e.target.value })}
                        />
                      </label>
                    ),
                  )}
                </section>
              </>
            )}
            {page === 1 && (
              <>
                <h2>{t("笔画与平滑", "Weight and smoothing")}</h2>
                <section>
                  {quick}
                  {(
                    [
                      "axis",
                      "stroke",
                      "shadow",
                      "opacity",
                      "size",
                      "line",
                      "spacing",
                    ] as const
                  ).map((k, i) => (
                    <Slider
                      key={k}
                      label={
                        (en
                          ? [
                              "Variable wght · 0 off",
                              "Stroke px",
                              "Shadow px",
                              "Opacity %",
                              "Scale %",
                              "Line height · 0 auto",
                              "Tracking px",
                            ]
                          : [
                              "可变字重轴 · 0 关闭",
                              "描边 px",
                              "阴影 px",
                              "不透明度 %",
                              "字号缩放 %",
                              "行高倍率 · 0 自动",
                              "字间距 px",
                            ])[i]
                      }
                      n={s[k]}
                      min={[0, 0, 0, 0, 60, 0, -2][i]}
                      max={[1000, 1, 3, 100, 200, 3, 6][i]}
                      step={[10, 0.01, 0.1, 1, 1, 0.05, 0.1][i]}
                      set={(v) => apply({ [k]: v })}
                    />
                  ))}
                </section>
              </>
            )}
            {page === 2 && (
              <section>
                {names.map((n, i) => (
                  <button
                    className="row preset"
                    key={n}
                    onClick={() => preset(i)}
                  >
                    <b
                      style={{
                        fontFamily: [
                          "Segoe UI",
                          "Georgia",
                          "serif",
                          "monospace",
                          "Arial",
                        ][i],
                      }}
                    >
                      {["Aa", "Ag", "文", "{}", "A+"][i]}
                    </b>
                    {n}
                    <ArrowUpRight />
                  </button>
                ))}
              </section>
            )}
            {page === 3 && (
              <>
                <Segment
                  names={en ? ["Blocklist", "Allowlist"] : ["黑名单", "白名单"]}
                  value={+c.allow}
                  change={(i) => change({ allow: !!i })}
                />
                <p>
                  {t(
                    "优先级从高到低为精确域名、通配符、正则。打开开关允许该站点。",
                    "Exact domains override wildcards, then regular expressions. Switch on to allow.",
                  )}
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      !validPattern(pattern) ||
                      c.rules.some((r) => r.pattern === pattern)
                    )
                      return toast(
                        t("规则无效或重复", "Invalid or duplicate pattern"),
                      );
                    site(pattern, c.allow);
                    edit("");
                  }}
                >
                  <input
                    aria-label={nav[3]}
                    placeholder="example.com, *.example.com, /news$/"
                    value={pattern}
                    onChange={(e) => edit(e.target.value.trim())}
                  />
                  <button className="primary" aria-label={t("添加", "Add")}>
                    <Plus />
                  </button>
                </form>
                <section>
                  {c.rules.map((r) => (
                    <div className="rule row" key={r.pattern}>
                      <Switch
                        label={r.pattern}
                        on={r.enabled}
                        change={(v) => site(r.pattern, v)}
                      />
                      <button
                        onClick={() => {
                          select(r.pattern);
                          go(0);
                        }}
                      >
                        {t("编辑", "Edit")}
                      </button>
                      <button
                        aria-label={t("删除", "Delete")}
                        onClick={() => {
                          if (scope === r.pattern) select("");
                          change({ rules: c.rules.filter((x) => x !== r) });
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                </section>
              </>
            )}
            {page === 4 && (
              <>
                <h2>{t("明暗模式", "Theme")}</h2>
                <Segment
                  names={
                    en
                      ? ["System", "Light", "Dark"]
                      : ["跟随系统", "浅色", "深色"]
                  }
                  value={c.theme}
                  change={(theme) => change({ theme })}
                />
                <h2>{t("动态色彩", "Dynamic color")}</h2>
                <section>
                  {seeds.map((seed, i) => (
                    <button
                      key={seed}
                      className="row"
                      onClick={() => change({ seed })}
                    >
                      <b className="swatch" style={{ background: seed }} />
                      {
                        [
                          "Expressive Violet",
                          "Tonal Teal",
                          "Coral Pulse",
                          "Forest Sage",
                          "Monochrome",
                        ][i]
                      }
                      {seed === c.seed && <Check />}
                    </button>
                  ))}
                  <Row label={t("自定义", "Custom")}>
                    <input
                      type="color"
                      aria-label={t("自定义", "Custom")}
                      value={c.seed}
                      onChange={(e) => change({ seed: e.target.value })}
                    />
                  </Row>
                </section>
              </>
            )}
            {page === 5 && (
              <>
                <section>
                  {main}
                  <button className="row" onClick={() => backup(false)}>
                    {t("导出完整配置", "Export settings")}
                  </button>
                  <button className="row" onClick={() => backup(true)}>
                    {t("备份站点规则", "Back up rules")}
                  </button>
                  <label className="row field">
                    {t("导入配置或规则", "Import settings or rules")}
                    <input
                      type="file"
                      accept=".json"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void restore(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <button
                    className="row danger"
                    onClick={() =>
                      ask({
                        name: t(
                          "恢复默认并删除所有站点规则？",
                          "Reset settings and remove all rules?",
                        ),
                        run: () => {
                          select("");
                          change(initial);
                        },
                      })
                    }
                  >
                    {t("恢复默认", "Reset defaults")}
                  </button>
                </section>
              </>
            )}
          </div>
          <Preview s={s} en={en} />
        </div>
      </main>
      {snack}
      <dialog ref={dialog} onClose={() => ask(undefined)}>
        <h2>{action?.name}</h2>
        <header>
          <button onClick={() => dialog.current?.close()}>
            {t("取消", "Cancel")}
          </button>
          <button
            className="primary"
            onClick={() => {
              action?.run();
              dialog.current?.close();
            }}
          >
            {t("确认", "Confirm")}
          </button>
        </header>
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
