import { initial, parse, type Config } from "./config";
export async function read() {
  const { ff } = await chrome.storage.local.get("ff");
  if (ff) return parse(ff);
  const remote = await chrome.storage.sync.get("ff").then(
    (data) => data.ff,
    () => undefined,
  );
  return remote ? parse(remote) : initial;
}
export function observe(fn: (c: Config) => void) {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (area === "local" && changes.ff?.newValue)
      fn(parse(changes.ff.newValue));
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
export function save(c: Config): Promise<string> {
  return chrome.runtime.sendMessage({ save: parse(c) });
}
