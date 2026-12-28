import { useState, type CSSProperties, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { compile } from "./css";
import type { Style } from "./config";
export function Row({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="row">
      <span>{label}</span>
      {children}
    </div>
  );
}
export function Switch({
  label,
  on,
  change,
}: {
  label: string;
  on: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <Row label={label}>
      <button
        role="switch"
        aria-label={label}
        aria-checked={on}
        className={"switch " + (on ? "on" : "")}
        onClick={() => change(!on)}
      >
        <i>{on ? <Check size={14} /> : <X size={14} />}</i>
      </button>
    </Row>
  );
}
export function Segment({
  names,
  value,
  change,
}: {
  names: string[];
  value: number;
  change: (i: number) => void;
}) {
  return (
    <div className="segments">
      {names.map((n, i) => (
        <button key={n} aria-pressed={i === value} onClick={() => change(i)}>
          {i === value && <Check size={16} />}
          {n}
        </button>
      ))}
    </div>
  );
}
export function Slider({
  label,
  n,
  min,
  max,
  step,
  set,
}: {
  label: string;
  n: number;
  min: number;
  max: number;
  step: number;
  set: (v: number) => void;
}) {
  const ratio = (n - min) / (max - min);
  const steps = (max - min) / step;
  const discrete = Number.isInteger(steps) && steps <= 10;
  return (
    <div className="row slide" data-near-label={ratio < 0.55}>
      <label>
        <span className="slider-title">
          {label}
          <span>{n}</span>
        </span>
        <span className="track" style={{ "--ratio": ratio } as CSSProperties}>
          <input
            type="range"
            aria-label={label}
            min={min}
            max={max}
            step={step}
            value={n}
            onChange={(e) => set(e.currentTarget.valueAsNumber)}
          />
          <span className="rail" aria-hidden="true">
            <span className="filled" />
            <span className={discrete ? "remaining" : "remaining continuous"} />
            {Array.from({ length: discrete ? steps + 1 : 0 }, (_, i) => {
              const at = i / steps;
              return at === ratio ? null : (
                <span
                  className={at < ratio ? "tick passed" : "tick"}
                  key={i}
                  style={{ "--at": at } as CSSProperties}
                />
              );
            })}
            <span className="handle" />
            <span className="indicator">{n}</span>
          </span>
        </span>
      </label>
    </div>
  );
}
export function Preview({ s, en }: { s: Style; en: boolean }) {
  const [before, compare] = useState(false),
    [alignment, align] = useState(0);
  const { stack, props, face } = compile(s);
  const style = before
    ? {}
    : {
        ...Object.fromEntries(
          Object.entries(props).map(([k, v]) => [
            k.replace(/-([a-z])/g, (_, x) => x.toUpperCase()),
            v,
          ]),
        ),
        fontFamily: stack("sans"),
        fontSize: s.size + "%",
        fontWeight: 400 + s.weight,
      };
  return (
    <aside>
      <div className="preview">
        <style>{before ? "" : face}</style>
        {s.url && (
          <link rel="stylesheet" href={s.url} referrerPolicy="no-referrer" />
        )}
        <header>
          <strong>
            <span className="dot" />
            {en ? "Live preview" : "实时预览"}
          </strong>
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              compare(true);
            }}
            onLostPointerCapture={() => compare(false)}
            onKeyDown={(e) => {
              if (e.key === " ") compare(true);
            }}
            onKeyUp={() => compare(false)}
            onBlur={() => compare(false)}
          >
            {en ? "Hold to compare" : "按住对比"}
          </button>
        </header>
        <div style={style}>
          <div
            className="specimen"
            style={{ fontFamily: before ? "serif" : stack("serif") }}
          >
            Aa<span>字</span>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              {Array.from({ length: 12 }, (_, i) => (
                <ellipse
                  key={i}
                  cx="50"
                  cy="26"
                  rx="10"
                  ry="26"
                  transform={"rotate(" + i * 30 + " 50 50)"}
                />
              ))}
            </svg>
          </div>
          <article
            style={{
              textAlign:
                alignment === 0
                  ? "left"
                  : alignment === 1
                    ? "center"
                    : "justify",
            }}
          >
            <h3>字里行间，见天地。</h3>
            清晨的光穿过树梢，落在摊开的书页上。文字有了呼吸的间隙，阅读也变得轻快起来。
            <p>The quick brown fox jumps over the lazy dog. 0123456789</p>
            <code style={{ fontFamily: before ? "monospace" : stack("mono") }}>
              const scale = {s.size} / 100
            </code>
          </article>
        </div>
        <footer>
          <span>Material Icons</span>
          <i>home favorite search settings</i>
        </footer>
        <Segment
          names={
            en ? ["Left", "Center", "Justify"] : ["左对齐", "居中", "两端对齐"]
          }
          value={alignment}
          change={align}
        />
      </div>
    </aside>
  );
}
