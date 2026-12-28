import { posix } from "node:path";
import { readFileSync as read, readdirSync } from "node:fs";
const get = (p) => {
  const data = read("dist/" + p);
  if (!data.length) throw Error(p);
  return data.toString();
};
const m = JSON.parse(get("manifest.json"));
for (const p of [
  ...Object.values(m.icons),
  "icon.svg",
  m.background.service_worker,
  ...m.content_scripts.flatMap((s) => [...s.js, ...(s.css || [])]),
])
  get(p);
for (const p of [m.action.default_popup, m.options_page])
  for (const [, u] of get(p).matchAll(/(?:src|href)="([^"]+)"/g)) get(u);
for (const file of readdirSync("dist", { recursive: true })) {
  const path = file.replaceAll("\\", "/");
  if (path.endsWith(".js")) {
    const src = get(path);
    if (/\beval\s*\(|new Function\s*\(/.test(src)) throw Error("CSP " + path);
    for (const [, url] of src.matchAll(/(?:from|import)\s*["'](\.[^"']+)["']/g))
      get(posix.join(posix.dirname(path), url));
  }
  if (path.endsWith(".css"))
    for (const [, url] of get(path).matchAll(/url\(["']?(\.[^"')]+)["']?\)/g))
      get(posix.join(posix.dirname(path), url));
}
console.log("Manifest and HTML references verified");
