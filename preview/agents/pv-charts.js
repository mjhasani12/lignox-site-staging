/* LignoX 3.0 preview — tiny dependency-free SVG charts (RTL-aware, accessible).
   Every chart returns an <svg> string with role="img" + aria-label. Values are drawn by the
   caller-provided data only. Motion: bars/areas grow once via CSS class .pvc-anim (disabled
   under reduced motion by pv-base.css). */
export const fa = (n, d = 0) => {
  if (n === null || n === undefined || n === "") return "—";
  const s = typeof n === "number" ? n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 }) : String(n);
  return s.replace(/[0-9]/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]).replace(/,/g, "٬").replace(/\./g, "٫");
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const wrapSvg = (w, h, label, inner, cls = "") =>
  `<svg class="pvc ${cls}" viewBox="0 0 ${w} ${h}" width="100%" direction="rtl" role="img" aria-label="${esc(label)}" preserveAspectRatio="xMidYMid meet" font-family="Vazirmatn, Tahoma, sans-serif">${inner}</svg>`;

/* NOTE: svg is direction=rtl → text-anchor "start" = right edge at x, "end" = left edge at x.
   palette resolves from CSS so dark/light both work */
export const C = {
  gold: "#BD9055", gold7: "#86622F", g3: "#D9B98A", d2: "#4F7385", d3: "#8FA9B5", d4: "#7A8F6A", d6: "#3A4A54",
  ok: "#2E8B62", warn: "#C68A1E", risk: "#B4442E", info: "#3F6E86"
};

/** Vertical grouped bars. Categories laid out right→left (RTL).
 *  opts: {labels[], series:[{name,values[],color}], unit, max, threshold:{value,label}, dark, h} */
export function bars(opts) {
  const W = 560, H = opts.h || 250, pt = 18, pb = 46, pl = 14, pr = 40;
  const dark = !!opts.dark, txt = dark ? "#C9D0D3" : "#2C363C", mut = dark ? "#98A4AA" : "#5D6870", grid = dark ? "rgba(255,255,255,.09)" : "rgba(13,19,22,.09)";
  const all = opts.series.flatMap(s => s.values).concat(opts.threshold ? [opts.threshold.value] : []);
  const max = opts.max || niceMax(Math.max(...all, 1));
  const n = opts.labels.length, cw = (W - pl - pr) / n, gs = opts.series.length;
  const bw = Math.min(30, (cw * 0.7) / gs);
  const y = v => pt + (H - pt - pb) * (1 - v / max);
  let g = "";
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i, yy = y(v);
    g += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="${grid}"/>`;
    g += `<text x="${W - pr + 6}" y="${yy + 4}" font-size="11" fill="${mut}" text-anchor="end">${fa(Math.round(v))}</text>`;
  }
  opts.labels.forEach((lab, i) => {
    const cx = W - pr - cw * (i + 0.5); // RTL: first category at right
    opts.series.forEach((s, j) => {
      const v = s.values[i];
      const xx = gs === 1 ? cx - bw / 2 : cx + bw * (gs / 2 - 1 - j);
      const over = opts.threshold && v > opts.threshold.value && opts.overColor;
      g += `<rect class="pvc-bar" style="--i:${i * gs + j}" x="${xx.toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(v)).toFixed(1)}" rx="3" fill="${over ? opts.overColor : s.color}"><title>${esc(lab)} — ${esc(s.name)}: ${fa(v)} ${esc(opts.unit || "")}</title></rect>`;
      if (opts.showValues !== false) g += `<text x="${(xx + bw / 2).toFixed(1)}" y="${(y(v) - 5).toFixed(1)}" font-size="10.5" fill="${txt}" text-anchor="middle">${fa(v)}</text>`;
    });
    g += `<text x="${cx.toFixed(1)}" y="${H - pb + 18}" font-size="11.5" fill="${txt}" text-anchor="middle">${esc(lab)}</text>`;
  });
  if (opts.threshold) {
    const ty = y(opts.threshold.value);
    g += `<line class="pvc-draw" pathLength="1" x1="${W - pr}" x2="${pl}" y1="${ty}" y2="${ty}" stroke="${C.risk}" stroke-width="1.5"/>`;
    g += `<text x="${pl + 2}" y="${ty - 6}" font-size="11" fill="${dark ? "#F4C9BE" : C.risk}" text-anchor="end">${esc(opts.threshold.label)}</text>`;
  }
  // legend
  if (gs > 1) {
    let lx = W - pr;
    opts.series.forEach(s => {
      g += `<rect x="${lx - 10}" y="${H - 16}" width="10" height="10" rx="2" fill="${s.color}"/><text x="${lx - 15}" y="${H - 7}" font-size="11" fill="${txt}" text-anchor="start">${esc(s.name)}</text>`;
      lx -= 22 + s.name.length * 6.2;
    });
  }
  return wrapSvg(W, H, opts.label || "نمودار", g, "pvc-anim");
}

/** Horizontal bars growing right→left. rows:[{label,value,color,target}] */
export function hbars(opts) {
  const rows = opts.rows, W = 560, rh = opts.rowH || 34, lw = opts.labelW || 150, pr = 8, pl = 46;
  const H = rows.length * rh + 12;
  const dark = !!opts.dark, txt = dark ? "#C9D0D3" : "#2C363C", mut = dark ? "#98A4AA" : "#5D6870", track = dark ? "rgba(255,255,255,.06)" : "rgba(13,19,22,.06)";
  const max = opts.max || niceMax(Math.max(...rows.map(r => Math.max(r.value, r.target || 0)), 1));
  const x0 = W - lw - pr, span = x0 - pl;
  let g = "";
  rows.forEach((r, i) => {
    const yy = 6 + i * rh, bh = Math.min(16, rh - 14), w = span * (r.value / max);
    g += `<text x="${W - pr}" y="${yy + rh / 2 + 4}" font-size="12" fill="${txt}" text-anchor="start">${esc(r.label)}</text>`;
    g += `<rect x="${pl}" y="${yy + (rh - bh) / 2}" width="${span}" height="${bh}" rx="${bh / 2}" fill="${track}"/>`;
    g += `<rect class="pvc-hbar" data-i="${i}" x="${(x0 - w).toFixed(1)}" y="${yy + (rh - bh) / 2}" width="${w.toFixed(1)}" height="${bh}" rx="${bh / 2}" fill="${r.color || C.gold}" style="--i:${i}"><title>${esc(r.label)}: ${fa(r.value)}${esc(opts.unit || "")}</title></rect>`;
    if (r.target != null) {
      const tx = x0 - span * (r.target / max);
      g += `<line x1="${tx}" x2="${tx}" y1="${yy + 4}" y2="${yy + rh - 4}" stroke="${dark ? "#EEF0F0" : "#0D1316"}" stroke-width="2"/>`;
    }
    g += `<text x="${(x0 - w - 6).toFixed(1)}" y="${yy + rh / 2 + 4}" font-size="11.5" fill="${mut}" text-anchor="start">${fa(r.value)}${esc(opts.unit || "")}</text>`;
  });
  return wrapSvg(W, H, opts.label || "نمودار میله‌ای", g, "pvc-anim");
}

/** Radar. axes:[{label,value(0-100),target}] */
export function radar(opts) {
  const axes = opts.axes, n = axes.length, W = 460, H = 400, cx = W / 2, cy = H / 2 + 4, R = 138;
  const ang = i => -Math.PI / 2 - (2 * Math.PI * i) / n; // counter-clockwise from top → RTL reading
  const pt = (i, v) => [cx + Math.cos(ang(i)) * R * v / 100, cy + Math.sin(ang(i)) * R * v / 100];
  let g = "";
  [25, 50, 75, 100].forEach(l => {
    g += `<polygon points="${axes.map((_, i) => pt(i, l).join(",")).join(" ")}" fill="none" stroke="rgba(13,19,22,.10)"/>`;
  });
  axes.forEach((a, i) => {
    const [x, y] = pt(i, 100);
    g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(13,19,22,.10)"/>`;
    const [lx, ly] = pt(i, 120);
    const anchor = Math.abs(lx - cx) < 12 ? "middle" : lx > cx ? "end" : "start";
    g += `<g class="pvc-ax" data-i="${i}" tabindex="0" role="button" aria-label="${esc(a.label)}: ${fa(a.value)} از ۱۰۰"><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" font-size="12" fill="#2C363C" text-anchor="${anchor}">${esc(a.label)}</text><circle cx="${pt(i, a.value)[0].toFixed(1)}" cy="${pt(i, a.value)[1].toFixed(1)}" r="5" fill="${a.value < 45 ? C.risk : a.value < 65 ? C.warn : C.gold}" stroke="#fff" stroke-width="1.5"/></g>`;
  });
  if (axes[0].target != null) g = `<polygon points="${axes.map((a, i) => pt(i, a.target).join(",")).join(" ")}" fill="none" stroke="${C.d2}" stroke-dasharray="5 4" stroke-width="1.5"/>` + g;
  const poly = `<polygon class="pvc-radar" points="${axes.map((a, i) => pt(i, a.value).map(v => v.toFixed(1)).join(",")).join(" ")}" fill="rgba(189,144,85,.22)" stroke="${C.gold}" stroke-width="2" style="transform-origin:${cx}px ${cy}px"/>`;
  // poly before axes groups so dots stay on top
  const idx = g.indexOf('<g class="pvc-ax"');
  g = g.slice(0, idx) + poly + g.slice(idx);
  return wrapSvg(W, H, opts.label || "نمودار رادار", g, "pvc-anim");
}

/** Pareto: items:[{label,value}] sorted desc, bars + cumulative line (RTL) */
export function pareto(opts) {
  const items = [...opts.items].sort((a, b) => b.value - a.value);
  const W = 560, H = 270, pt = 20, pb = 64, pl = 34, pr = 34;
  const total = items.reduce((s, i) => s + i.value, 0) || 1, max = niceMax(items[0]?.value || 1);
  const n = items.length, cw = (W - pl - pr) / n, bw = Math.min(46, cw * .62);
  const y = v => pt + (H - pt - pb) * (1 - v / max), yc = p => pt + (H - pt - pb) * (1 - p / 100);
  let g = "", cum = 0, pts = [];
  [0, 50, 80, 100].forEach(p => { g += `<text x="${pl - 6}" y="${yc(p) + 4}" font-size="10.5" fill="#5D6870" text-anchor="start">${fa(p)}٪</text>`; });
  g += `<line x1="${pl}" x2="${W - pr}" y1="${yc(80)}" y2="${yc(80)}" stroke="${C.d2}" stroke-dasharray="4 4"/>`;
  items.forEach((it, i) => {
    const cx = W - pr - cw * (i + .5);
    cum += it.value; const p = cum / total * 100; pts.push([cx, yc(p)]);
    g += `<rect class="pvc-bar" style="--i:${i}" x="${cx - bw / 2}" y="${y(it.value)}" width="${bw}" height="${y(0) - y(it.value)}" rx="3" fill="${p <= 80.5 || i === 0 ? C.gold : C.d3}"><title>${esc(it.label)}: ${fa(it.value)}</title></rect>`;
    g += `<foreignObject x="${cx - cw / 2}" y="${H - pb + 6}" width="${cw}" height="${pb - 6}"><div xmlns="http://www.w3.org/1999/xhtml" style="font:11px/1.45 Vazirmatn,Tahoma;color:#2C363C;text-align:center;direction:rtl">${esc(it.label)}</div></foreignObject>`;
  });
  g += `<polyline class="pvc-draw" pathLength="1" points="${pts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${C.d6}" stroke-width="2"/>`;
  pts.forEach(p => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${C.d6}"/>`; });
  return wrapSvg(W, H, opts.label || "نمودار پارتو", g, "pvc-anim");
}

export function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}
export { esc };
