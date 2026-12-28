import { z } from "zod";
const str = z.string().max(200);
const number = (a: number, b: number) => z.number().min(a).max(b);
export const defaults = {
  sans: "Segoe UI",
  serif: "Georgia",
  mono: "Consolas",
  latin: "",
  cjk: "Microsoft YaHei",
  range: "",
  mode: 1,
  weight: 0,
  axis: 0,
  smooth: 1,
  stroke: 0,
  shadow: 0,
  opacity: 18,
  size: 100,
  line: 0,
  spacing: 0,
  exclude: "",
  url: "",
  face: "",
};
export type Style = typeof defaults;
export function validPattern(p: string) {
  if (p.startsWith("/")) {
    try {
      return (
        p.length > 2 && p.endsWith("/") && !!new RegExp(p.slice(1, -1), "i")
      );
    } catch {
      return false;
    }
  }
  return /^(\*\.)?[\w-]+(?:\.[\w-]+)*$/.test(p) || /^\[[\da-f:]+\]$/i.test(p);
}
export const styleSchema = z.strictObject({
  sans: str,
  serif: str,
  mono: str,
  latin: str,
  cjk: str,
  range: str.regex(
    /^(?:U\+[a-f\d?]{1,6}(?:-[a-f\d]{1,6})?(?:,\s*U\+[a-f\d?]{1,6}(?:-[a-f\d]{1,6})?)*)?$/i,
  ),
  mode: number(0, 2).int(),
  weight: number(-300, 300),
  axis: number(0, 1000),
  smooth: number(0, 2).int(),
  stroke: number(0, 1),
  shadow: number(0, 3),
  opacity: number(0, 100),
  size: number(60, 200),
  line: number(0, 3),
  spacing: number(-2, 6),
  exclude: z
    .string()
    .max(5000)
    .refine(
      (s) =>
        typeof CSS === "undefined" ||
        s
          .split("\n")
          .every(
            (x) => !x.trim() || CSS.supports("selector(" + x.trim() + ")"),
          ),
    ),
  url: z.union([z.literal(""), z.url({ protocol: /^https$/ })]),
  face: z
    .string()
    .max(10000)
    .regex(/^(?:\s*@font-face\s*\{[^{}]*\})*\s*$/i),
});
export const rule = z.strictObject({
  pattern: str.refine(validPattern),
  enabled: z.boolean(),
  style: styleSchema.partial(),
});
const schema = z.strictObject({
  version: z.literal(2),
  enabled: z.boolean(),
  lang: z.enum(["zh", "en"]),
  theme: number(0, 2).int(),
  seed: str.regex(/^#[\da-f]{6}$/i),
  allow: z.boolean(),
  global: styleSchema,
  rules: z
    .array(rule)
    .max(500)
    .refine((rs) => new Set(rs.map((r) => r.pattern)).size === rs.length),
});
export type Config = z.infer<typeof schema>;
export const initial: Config = {
  version: 2,
  enabled: true,
  lang: "zh",
  theme: 0,
  seed: "#6950ce",
  allow: false,
  global: defaults,
  rules: [],
};
export function parse(raw: unknown): Config {
  const old = z
    .object({ version: z.literal(1), global: z.object({}).loose() })
    .loose()
    .safeParse(raw);
  return schema.parse(
    old.success
      ? {
          ...initial,
          ...old.data,
          version: 2,
          global: { ...defaults, ...old.data.global },
        }
      : raw,
  );
}
export function resolve(c: Config, h: string) {
  let enabled = !c.allow,
    style = c.global,
    pattern = "";
  for (const rank of [0, 1, 2])
    for (const r of c.rules) {
      const p = r.pattern,
        l = p.toLowerCase();
      if ((p.startsWith("/") ? 0 : p.startsWith("*.") ? 1 : 2) !== rank)
        continue;
      if (
        rank === 0
          ? new RegExp(p.slice(1, -1), "i").test(h)
          : rank === 1
            ? h.endsWith(l.slice(1))
            : h === l
      ) {
        style = { ...style, ...r.style };
        enabled = r.enabled;
        pattern = p;
      }
    }
  return { enabled: c.enabled && enabled, site: enabled, style, pattern };
}
export const presets: Partial<Style>[] = [
  { weight: 50, stroke: 0.16, smooth: 2 },
  { sans: "Helvetica Neue", cjk: "PingFang SC", smooth: 2, shadow: 0.5 },
  { cjk: "Source Han Serif SC", line: 1.85, spacing: 0.6, size: 110 },
  { mono: "JetBrains Mono", weight: 30, spacing: 0.2 },
  { size: 130, line: 1.8, weight: 20 },
];
