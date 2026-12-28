import {
  Hct,
  TonalPalette,
  argbFromHex,
  hexFromArgb,
} from "@material/material-color-utilities";
export function palette(seed: string, dark: boolean) {
  const { hue, chroma } = Hct.fromInt(argbFromHex(seed)),
    out: Record<string, string> = {};
  function tone(h: number, c: number) {
    const p = TonalPalette.fromHueAndChroma(h, c);
    return (l: number, d: number) => hexFromArgb(p.tone(dark ? d : l));
  }
  for (const [key, color] of Object.entries({
    primary: tone(hue, chroma),
    secondary: tone(hue + 18, chroma * 0.42),
    tertiary: tone(hue + 105, chroma * 0.78),
    error: tone(25, 84),
  })) {
    out["--" + key] = color(38, 82);
    out["--on-" + key] = color(100, 18);
    out["--" + key + "-container"] = color(90, 30);
    out["--on-" + key + "-container"] = color(16, 94);
  }
  const n = tone(hue, Math.min(chroma, 10));
  out["--surface"] = n(97, 6);
  out["--on-surface"] = n(12, 94);
  out["--inverse-surface"] = n(20, 90);
  out["--inverse-on-surface"] = n(95, 20);
  out["--muted"] = n(37, 77);
  ["-lowest", "-low", "", "-high", "-highest"].forEach(
    (s, i) => (out["--surface-container" + s] = n(100 - i * 2.5, 4 + i * 5)),
  );
  return out;
}
