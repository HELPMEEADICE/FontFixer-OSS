import { parse } from "./config";
chrome.runtime.onMessage.addListener((msg, _, reply) => {
  if (!msg.save) return;
  const ff = parse(msg.save);
  void (async () => {
    await chrome.storage.local.set({ ff });
    try {
      await chrome.storage.sync.set({ ff });
      reply("saved");
    } catch {
      reply("local");
    }
  })().catch(() => reply("failed"));
  return true;
});
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area === "sync" && changes.ff?.newValue) {
    const ff = parse(changes.ff.newValue);
    if (
      JSON.stringify(ff) !==
      JSON.stringify((await chrome.storage.local.get("ff")).ff)
    )
      await chrome.storage.local.set({ ff });
  }
});
