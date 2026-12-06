/* LignoX Agent Playground — scripted sandbox (no network, fictional data). */
import { AGENTS, SCENARIOS, CUSTOMERS } from "./scenarios.js";
import { bars, hbars, esc, C } from "./pv-charts.js";

const $ = s => document.querySelector(s);
const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("lx-reduce");
const sleep = ms => new Promise(r => setTimeout(r, RM() ? 0 : ms));
const ICONS = {
  sales: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>',
  production: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
  warehouse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l9-5 9 5v11H3z"/><path d="M7 20v-7h10v7M7 16h10"/></svg>',
  procurement: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11h10.2L20 7H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/></svg>'
};
const av = (a, sm) => `<span class="ag-av${sm ? " ag-av--sm" : ""}" style="--acc:${a.accent}">${ICONS[a.id]}</span>`;
const stc = a => `<span class="st st-${a.status}">${a.statusLabel}</span>`;
const nowFa = () => new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

let agent = AGENTS[0];
let run = 0;            // cancellation token
let busy = false;
const log = $("#log");

/* ───────── rendering ───────── */
function renderTabs() {
  $("#agentTabs").innerHTML = AGENTS.map(a => `
    <button class="ag-tab" role="tab" id="tab-${a.id}" aria-selected="${a.id === agent.id}" aria-controls="log" data-agent="${a.id}" tabindex="${a.id === agent.id ? 0 : -1}">
      ${av(a)}<span class="ag-tab__t"><b>${a.name}</b>${stc(a)}</span>
    </button>`).join("");
}
function renderSuggestions() {
  const list = SCENARIOS.filter(s => s.agent === agent.id);
  $("#suggestions").innerHTML = list.map(s => `<button class="ag-sp${s.primary ? " is-primary" : ""}" data-s="${s.id}">${s.primary ? "<small>سناریوی اصلی</small>" : ""}${esc(s.prompt)}</button>`).join("");
}
function renderHead() {
  renderFlow();
  $("#chatHead").innerHTML = `${av(agent)}<div><b>${agent.name}</b><p>${agent.role}</p></div>${stc(agent)}`;
  $("#sources").innerHTML = agent.sources.map(s => `<span>${esc(s)}</span>`).join("");
}
function renderCards() {
  $("#agentCards").innerHTML = AGENTS.map(a => `
    <article class="ag-card" data-reveal style="--i:${AGENTS.indexOf(a)}">
      <div class="ag-card__h">${av(a)}<div><b>${a.name}</b><div>${stc(a)}</div></div></div>
      <dl>
        <dt>دامنه</dt><dd>${a.card.scope}</dd>
        <dt>ورودی</dt><dd>${a.card.input}</dd>
        <dt>خروجی</dt><dd>${a.card.output}</dd>
        <dt>محدودیت</dt><dd>${a.card.limit}</dd>
        <dt>نظارت انسانی</dt><dd>${a.card.human}</dd>
      </dl>
      <button class="btn btn-ghost btn-sm" data-try="${a.id}">امتحان در Playground <span class="arr" aria-hidden="true">←</span></button>
    </article>`).join("");
}
function welcome() {
  log.innerHTML = "";
  addMsg("sys", `<p>شما با <b>${agent.name}</b> در محیط نمایشی گفتگو می‌کنید. همه سفارش‌ها، مشتری‌ها و تأمین‌کننده‌ها فرضی‌اند.</p>`);
  addMsg("agent", `<p>سلام. من ${agent.name} هستم (${agent.statusLabel}). یکی از پرسش‌های پیشنهادی را انتخاب کنید یا پرسش خود را بنویسید.</p>`);
  setSteps(null);
}
function addMsg(kind, html) {
  const el = document.createElement("div");
  el.className = `msg msg--${kind}`;
  el.innerHTML = (kind === "agent" ? av(agent, true) : "") + `<div class="bub">${html}</div>`;
  log.appendChild(el);
  scrollLog(el);
  return el;
}
function scrollLog(el) {
  if (matchMedia("(max-width:1099px)").matches) { el.scrollIntoView({ block: "nearest", behavior: RM() ? "auto" : "smooth" }); }
  else log.scrollTop = log.scrollHeight;
}

/* live process panel (desktop) + compact strip (mobile) */
let curSteps = [];
function setSteps(steps, state = []) {
  curSteps = steps || [];
  const ol = $("#steps");
  if (!steps) { ol.innerHTML = '<li class="idle">پرسشی ارسال نشده است.</li>'; $("#procMobile").innerHTML = ""; return; }
  ol.innerHTML = steps.map((s, i) => `<li class="${state[i] || ""}">${esc(s.t)}</li>`).join("");
  const done = state.filter(x => x === "done").length;
  $("#procMobile").innerHTML = `<details><summary><span>فرایند: ${done.toLocaleString("fa-IR")} از ${steps.length.toLocaleString("fa-IR")}</span><span class="bar">${steps.map((_, i) => `<i class="${state[i] || ""}"></i>`).join("")}</span></summary><ol class="ag-steps">${steps.map((s, i) => `<li class="${state[i] || ""}">${esc(s.t)}</li>`).join("")}</ol></details>`;
}


/* ───────── data-flow diagram: packets travel from data sources into the agent ───────── */
function renderFlow() {
  const src = agent.sources.slice(0, 3);
  const ys = [26, 75, 124];
  const paths = src.map((_, i) => `M170 ${ys[i]} C 128 ${ys[i]}, 118 75, 76 75`);
  const svg = `<svg viewBox="0 0 280 150" role="presentation">
    ${paths.map((d, i) => `<path class="fpath" data-p="${i}" d="${d}"/>`).join("")}
    ${src.map((t, i) => `<g class="fnode" data-n="${i}"><rect x="170" y="${ys[i] - 17}" width="106" height="34" rx="10"/><text x="268" y="${ys[i] + 4.5}" font-size="12" fill="#C9D0D3" text-anchor="start" font-family="Vazirmatn,Tahoma">${esc(t.split(" — ")[0].slice(0, 13))}</text></g>`).join("")}
    <circle class="fring" cx="52" cy="75" r="26"/>
    <g class="fcore"><circle cx="52" cy="75" r="24" fill="${agent.accent}" fill-opacity=".25" stroke="${agent.accent}" stroke-width="1.5"/>
    <g transform="translate(40 63)" color="#fff">${ICONS[agent.id].replace('<svg ', '<svg width="24" height="24" ')}</g></g>
  </svg>`;
  ["#flow", "#flowM"].forEach(s => { const el = $(s); if (el) el.innerHTML = svg; });
}
function flowBusy(on) { document.querySelectorAll(".ag-flow").forEach(f => f.classList.toggle("busy", on)); }
function pulse(i) {
  document.querySelectorAll(".ag-flow").forEach(f => {
    const p = f.querySelector(`[data-p="${i}"]`), n = f.querySelector(`[data-n="${i}"]`), core = f.querySelector(".fcore");
    if (!p) return;
    p.classList.add("hot"); n?.classList.add("hot");
    if (RM()) { setTimeout(() => { p.classList.remove("hot"); n?.classList.remove("hot"); }, 300); return; }
    const L = p.getTotalLength();
    const dots = [0, 120, 240].map(() => { const c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.setAttribute("r", "3.2"); c.setAttribute("fill", "#D9B98A"); p.parentNode.appendChild(c); return c; });
    const t0 = performance.now(), D = 620;
    (function frame(t) {
      let alive = false;
      dots.forEach((c, k) => {
        const q = (t - t0 - k * 120) / D;
        if (q < 0) { c.setAttribute("opacity", 0); alive = true; return; }
        if (q > 1) { c.remove(); return; }
        alive = true; const pt = p.getPointAtLength(L * q);
        c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y); c.setAttribute("opacity", 1 - q * .3);
      });
      if (alive) requestAnimationFrame(frame);
      else { p.classList.remove("hot"); n?.classList.remove("hot"); core.classList.remove("beat"); void core.getBBox(); core.classList.add("beat"); }
    })(t0);
  });
}
/* typing into the composer before sending (visible "user typing") */
async function typeInto(text) {
  const inp = $("#q");
  if (RM()) return;
  inp.value = "";
  const step = Math.max(12, Math.min(28, 900 / text.length));
  for (const ch of text) { inp.value += ch; await new Promise(r => setTimeout(r, step)); }
  await new Promise(r => setTimeout(r, 160));
  inp.value = "";
}
async function stream(el) {
  const words = el.dataset.text.split(" ");
  if (RM()) { el.textContent = el.dataset.text; el.classList.add("done"); return; }
  el.textContent = "";
  for (let i = 0; i < words.length; i++) { el.textContent += (i ? " " : "") + words[i]; if (i % 2) scrollLog(el); await new Promise(r => setTimeout(r, 34)); }
  el.classList.add("done");
}

/* ───────── scenario run ───────── */
async function runScenario(sc, ctx, userText) {
  if (busy) return;
  if (sc.agent !== agent.id) selectAgent(sc.agent, true);
  const my = ++run; busy = true; toggleInput(false);
  addMsg("user", esc(userText || sc.prompt));

  if (sc.clarify && !ctx) {
    await sleep(350);
    const m = addMsg("agent", `<p>${esc(sc.clarify.text)}</p><div class="qopts">${sc.clarify.options.map(o => `<button class="pv-chip" data-clar="${o.id}">${esc(o.label)}</button>`).join("")}</div>`);
    m.querySelectorAll("[data-clar]").forEach(b => b.addEventListener("click", () => {
      m.querySelectorAll("[data-clar]").forEach(x => { x.disabled = true; x.setAttribute("aria-pressed", x === b); });
      busy = false;
      runScenario(sc, CUSTOMERS[b.dataset.clar], b.textContent);
    }, { once: true }));
    busy = false; toggleInput(true);
    m.querySelector("[data-clar]").focus({ preventScroll: true });
    return;
  }
  const steps = [...sc.steps(ctx || {}), { t: "ساخت پاسخ ساختاریافته", d: "جدول، نمودار و اقدام پیشنهادی" }, { t: "انتظار تأیید انسان", d: "" }];
  const state = steps.map(() => "");
  setSteps(steps, state); flowBusy(true);
  const th = addMsg("agent", `<div class="thinking" role="status"><b style="font-size:.9rem">در حال تحلیل…</b></div><button class="skip" type="button">نمایش فوری نتیجه</button>`);
  const box = th.querySelector(".thinking");
  let skip = false;
  th.querySelector(".skip").addEventListener("click", () => { skip = true; });
  for (let i = 0; i < steps.length - 1; i++) {
    if (my !== run) return;
    state[i] = "run"; setSteps(steps, state);
    const row = document.createElement("div");
    row.className = "thinking__row run";
    row.innerHTML = `<span class="ic" aria-hidden="true"></span><span>${esc(steps[i].t)}…</span>`;
    box.appendChild(row); scrollLog(th);
    if (i < steps.length - 2) { pulse(i % Math.min(3, agent.sources.length)); if (i % 2) setTimeout(() => pulse((i + 1) % Math.min(3, agent.sources.length)), 200); }
    if (!skip) await sleep(560 + Math.random() * 240);
    row.className = "thinking__row done";
    row.innerHTML = `<span class="ic" aria-hidden="true"></span><span>${esc(steps[i].t)} <small>— ${esc(steps[i].d)}</small></span>`;
    state[i] = "done";
  }
  state[steps.length - 1] = "wait"; setSteps(steps, state);
  th.querySelector(".skip")?.remove();
  box.querySelector("b").textContent = "تحلیل انجام شد";
  if (my !== run) return;
  await sleep(200);
  flowBusy(false);
  await renderAnswer(sc, ctx || {});
  busy = false; toggleInput(true);
}

async function renderAnswer(sc, ctx) {
  const blocks = sc.answer(ctx);
  const html = blocks.map(b => {
    if (b.type === "text") return `<p class="stream" data-text="${esc(b.v)}">${esc(b.v)}</p>`;
    if (b.type === "table") return `<div class="blk"><h4>${esc(b.title)}</h4><div class="pv-tablewrap"><table class="pv-table"><thead><tr>${b.cols.map(c => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r, i) => `<tr style="--i:${i}" class="${b.flag && b.flag[i] ? "flag" : ""}">${r.map((c, j) => `<td${j === 0 ? ' class="n"' : ""}>${esc(c)}${j === 0 && b.flag && b.flag[i] ? '<span class="sr-only"> (در خطر)</span>' : ""}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div>`;
    if (b.type === "chart") {
      const svg = b.kind === "hbars" ? hbars({ rows: b.rows, unit: b.unit, max: b.max, dark: true, label: b.title }) :
        bars({ labels: b.labels, series: b.series, unit: b.unit, threshold: b.threshold, overColor: b.overColor, dark: true, label: b.title, h: 230 });
      return `<div class="blk"><h4>${esc(b.title)}</h4>${svg}</div>`;
    }
    if (b.type === "draft") return `<div class="blk"><h4>${esc(b.title)}</h4><p class="draft">${esc(b.v)}</p></div>`;
    if (b.type === "actions") return `<div class="blk"><h4>اقدام پیشنهادی — نیازمند تأیید انسانی</h4>${b.items.map(a => `
      <div class="act" data-act="${a.id}"><div class="act__t">${esc(a.title)}</div><div class="act__m">مسئول پیشنهادی: ${esc(a.owner)}</div>
      <div class="act__b"><button class="btn btn-primary btn-sm" data-do="approve">تأیید (نمایشی)</button><button class="btn btn-ghost btn-sm" data-do="edit">ویرایش</button><button class="btn btn-ghost btn-sm" data-do="reject">رد</button></div></div>`).join("")}</div>`;
    return "";
  }).join("");
  const m = addMsg("agent", html + `<p style="font-size:.8rem;color:var(--pv-d-faint)">منابع (نمایشی): ${sc.sources.map(esc).join("، ")}</p>`);
  const blks = [...m.querySelectorAll(".blk")];
  if (!RM()) blks.forEach(b => { b.style.display = "none"; });
  for (const p of m.querySelectorAll(".stream")) await stream(p);
  for (const b of blks) { b.style.display = ""; scrollLog(b); if (!RM()) await new Promise(r => setTimeout(r, 380)); }
  const acts = blocks.find(b => b.type === "actions");
  if (acts) m.querySelectorAll(".act").forEach(el => {
    const a = acts.items.find(x => x.id === el.dataset.act);
    a._vals = Object.fromEntries((a.fields || []).map(f => [f.k, f.v]));
    el.querySelectorAll("[data-do]").forEach(btn => btn.addEventListener("click", () => openShared(a, btn.dataset.do, el, btn)));
  });
}

/* ───────── approval modal (shared-element transition: action card → modal) ───────── */
function openShared(a, mode, el, btn) {
  if (RM()) return openModal(a, mode, el, btn);
  if (document.startViewTransition) {
    el.style.viewTransitionName = "lx-act";
    const vt = document.startViewTransition(() => { el.style.viewTransitionName = ""; openModal(a, mode, el, btn); $("#mBox").style.viewTransitionName = "lx-act"; });
    vt.finished.finally(() => { $("#mBox").style.viewTransitionName = ""; });
    return;
  }
  const r0 = el.getBoundingClientRect();
  openModal(a, mode, el, btn);
  const box = $("#mBox"), r1 = box.getBoundingClientRect();
  box.animate([{ transform: `translate(${r0.left - r1.left}px,${r0.top - r1.top}px) scale(${r0.width / r1.width},${r0.height / r1.height})`, transformOrigin: "0 0", opacity: .6 }, { transform: "none", transformOrigin: "0 0", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.3,0,0,1)" });
}
let lastFocus = null;
function openModal(a, mode, el, opener) {
  lastFocus = opener;
  const box = $("#mBox");
  const fieldsHtml = (editable) => (a.fields || []).map(f => {
    const v = a._vals[f.k];
    if (!editable) return `<div><b style="font-size:.85rem">${esc(f.label)}:</b> ${esc(v === "" ? "—" : String(v).replace(/[0-9]/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]))}</div>`;
    if (f.type === "select") return `<label>${esc(f.label)}<select data-k="${f.k}">${f.options.map(o => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
    return `<label>${esc(f.label)}<input data-k="${f.k}" type="${f.type === "number" ? "number" : "text"}" value="${esc(v)}" ${f.type === "number" ? 'min="0" inputmode="numeric"' : 'maxlength="80"'}></label>`;
  }).join("");
  if (mode === "reject") {
    box.innerHTML = `<button class="m-close" data-x aria-label="بستن">×</button><h3 id="mTitle">رد اقدام پیشنهادی</h3><div class="m-meta">${esc(a.title)}</div>
      <div class="m-fields"><label>دلیل رد<select id="rReason"><option>داده یا فرض پیشنهاد درست نیست</option><option>اولویت فعلی سازمان نیست</option><option>نیاز به بررسی بیشتر دارد</option></select></label></div>
      <div class="m-note">رد کردن هم ثبت می‌شود تا ایجنت در پیشنهادهای بعدی آن را در نظر بگیرد (در Sandbox فقط شبیه‌سازی).</div>
      <div class="m-btns"><button class="btn btn-ink" data-confirm-reject>ثبت رد</button><button class="btn btn-ghost" data-x>انصراف</button></div>`;
  } else {
    const editable = mode === "edit";
    box.innerHTML = `<button class="m-close" data-x aria-label="بستن">×</button><h3 id="mTitle">${editable ? "ویرایش و تأیید اقدام" : "تأیید انسانی اقدام"}</h3>
      <div class="m-meta">مسئول پیشنهادی: ${esc(a.owner)} · <span class="st st-demo">نمایشی</span></div>
      <div class="m-detail">${esc(a.title)}<br><span style="color:var(--pv-muted);font-size:.88rem">${esc(a.detail)}</span></div>
      <div class="m-fields">${fieldsHtml(editable)}</div>
      <div class="m-note">در نسخه واقعی این اقدام به کارتابل مسئول می‌رود و تا تأیید او اجرا نمی‌شود. در Sandbox هیچ داده‌ای تغییر نمی‌کند.</div>
      <div class="m-btns"><button class="btn btn-primary" data-approve>${editable ? "ذخیره و تأیید (نمایشی)" : "تأیید (نمایشی)"}</button>${editable ? "" : '<button class="btn btn-ghost" data-edit>ویرایش</button>'}<button class="btn btn-ghost" data-reject>رد</button><button class="btn btn-ghost" data-x>انصراف</button></div>`;
  }
  const modal = $("#modal");
  modal.hidden = false; document.body.style.overflow = "hidden";
  const focusables = () => [...box.querySelectorAll("button,input,select")];
  (box.querySelector("input,select") || box.querySelector("[data-approve],[data-confirm-reject]")).focus();
  box.onclick = e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.hasAttribute("data-x")) return closeModal();
    if (t.hasAttribute("data-edit")) return openModal(a, "edit", el, opener);
    if (t.hasAttribute("data-reject")) return openModal(a, "reject", el, opener);
    if (t.hasAttribute("data-approve")) {
      box.querySelectorAll("[data-k]").forEach(i => { a._vals[i.dataset.k] = i.value; });
      closeModal(); decide(a, el, true, mode === "edit");
    }
    if (t.hasAttribute("data-confirm-reject")) { const r = $("#rReason").value; closeModal(); decide(a, el, false, false, r); }
  };
  modal.onkeydown = e => {
    if (e.key === "Escape") closeModal();
    if (e.key === "Tab") { const f = focusables(); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
  };
  modal.onclick = e => { if (e.target === modal) closeModal(); };
}
function closeModal() {
  const card = lastFocus?.closest?.(".act");
  const done = () => { $("#modal").hidden = true; document.body.style.overflow = ""; };
  if (document.startViewTransition && card && !RM()) {
    $("#mBox").style.viewTransitionName = "lx-act";
    const vt = document.startViewTransition(() => { $("#mBox").style.viewTransitionName = ""; done(); card.style.viewTransitionName = "lx-act"; });
    vt.finished.finally(() => { card.style.viewTransitionName = ""; lastFocus?.focus?.({ preventScroll: true }); });
  } else { done(); lastFocus?.focus?.({ preventScroll: true }); }
}

async function decide(a, el, ok, edited, reason) {
  el.classList.add("is-done");
  const vals = (a.fields || []).map(f => `${f.label}: ${a._vals[f.k] === "" ? "—" : a._vals[f.k]}`).join(" · ");
  el.querySelector(".act__b").innerHTML = ok ? `<span class="act__state ok">✓ تأیید شد${edited ? " (با ویرایش)" : ""} — شبیه‌سازی</span>` : `<span class="act__state no">✕ رد شد — ${esc(reason)}</span>`;
  const st = curSteps.map(() => "done"); setSteps(curSteps, st);
  const lines = ok ? [
    `تأیید انسانی ثبت شد${edited ? " (مقادیر ویرایش شد)" : ""}`,
    `پیش‌نویس «${a.title}» در کارتابل «${a._vals.owner || a.owner}» قرار گرفت`,
    vals ? `مقادیر: ${vals}` : null,
    "وضعیت: منتظر اقدام مسئول — اجرای خودکار انجام نمی‌شود",
    "هیچ داده واقعی تغییر نکرد (Sandbox)"
  ].filter(Boolean) : [`اقدام رد شد: ${reason}`, "بازخورد برای پیشنهادهای بعدی ثبت شد (شبیه‌سازی)", "هیچ داده واقعی تغییر نکرد (Sandbox)"];
  const m = addMsg("agent", `<div class="blk"><h4>${ok ? "نتیجه اجرای شبیه‌سازی‌شده" : "ثبت رد"}</h4><ol class="ag-actlog" style="margin:0" id="r-${Date.now()}"></ol></div>`);
  const ol = m.querySelector("ol");
  for (const l of lines) { const li = document.createElement("li"); li.innerHTML = `<time>${nowFa()}</time>${esc(l)}`; ol.appendChild(li); scrollLog(m); await sleep(260); }
  const side = $("#actlog"); side.querySelector(".idle")?.remove();
  const li = document.createElement("li"); li.innerHTML = `<time>${nowFa()} · ${agent.short}</time>${ok ? "✓ تأیید" : "✕ رد"}: ${esc(a.title)}`; side.prepend(li);
}

/* ───────── free text matching ───────── */
const norm = s => s.replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\u200f]/g, " ").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[؟?.!،,]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
function match(text) {
  const q = norm(text);
  if (q.length < 3) return [];
  const toks = q.split(" ").filter(t => t.length > 1);
  return SCENARIOS.map(sc => {
    let s = 0;
    sc.kw.forEach(k => { if (q.includes(norm(k))) s += 2; });
    const pt = norm(sc.prompt).split(" ");
    toks.forEach(t => { if (t.length > 2 && pt.includes(t)) s += 1; });
    if (sc.agent === agent.id) s += 0.5;
    return { sc, s };
  }).filter(x => x.s >= 2).sort((a, b) => b.s - a.s);
}
function handleFree(text) {
  const m = match(text);
  if (m.length && m[0].s >= 3.5) {
    const best = m[0].sc;
    if (best.agent !== agent.id) {
      const a = AGENTS.find(x => x.id === best.agent);
      addMsg("user", esc(text));
      const mm = addMsg("agent", `<p>این پرسش به <b>${a.name}</b> نزدیک‌تر است. نزدیک‌ترین سناریوی نمایشی: «${esc(best.prompt)}»</p><div class="qopts"><button class="pv-chip" data-go>اجرا با ${a.name}</button></div>`);
      mm.querySelector("[data-go]").addEventListener("click", e => { e.target.disabled = true; runScenario(best, null, best.prompt); }, { once: true });
      return;
    }
    return runScenario(best, null, text);
  }
  addMsg("user", esc(text));
  const opts = (m.length ? m.slice(0, 2).map(x => x.sc) : SCENARIOS.filter(s => s.agent === agent.id).slice(0, 3));
  const mm = addMsg("agent", `<p>${m.length ? "منظورتان یکی از این‌هاست؟" : "این Sandbox فقط سناریوهای نمایشی را پاسخ می‌دهد و به داده واقعی دسترسی ندارد. می‌توانید یکی از این پرسش‌ها را امتحان کنید:"}</p><div class="qopts">${opts.map(s => `<button class="pv-chip" data-s="${s.id}">${esc(s.prompt)}</button>`).join("")}</div>`);
  mm.querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => runScenario(SCENARIOS.find(s => s.id === b.dataset.s))));
}

/* ───────── wiring ───────── */
function toggleInput(on) { $("#send").disabled = !on; }
function selectAgent(id, keepLog) {
  agent = AGENTS.find(a => a.id === id) || AGENTS[0];
  run++; busy = false; toggleInput(true);
  renderTabs(); renderSuggestions(); renderHead();
  if (!keepLog) welcome(); else { addMsg("sys", `<p>گفتگو به <b>${agent.name}</b> منتقل شد.</p>`); }
  const u = new URL(location.href); u.searchParams.set("agent", agent.id); u.searchParams.delete("s"); history.replaceState(null, "", u);
}
$("#agentTabs").addEventListener("click", e => { const b = e.target.closest("[data-agent]"); if (b && b.dataset.agent !== agent.id) selectAgent(b.dataset.agent); });
$("#agentTabs").addEventListener("keydown", e => {
  const ids = AGENTS.map(a => a.id); let i = ids.indexOf(agent.id);
  // RTL: ArrowLeft = next, ArrowRight = previous; vertical list also supports up/down
  if (["ArrowLeft", "ArrowDown"].includes(e.key)) i = (i + 1) % ids.length; else if (["ArrowRight", "ArrowUp"].includes(e.key)) i = (i - 1 + ids.length) % ids.length; else return;
  e.preventDefault(); selectAgent(ids[i]); $(`#tab-${ids[i]}`).focus();
});
$("#suggestions").addEventListener("click", async e => { const b = e.target.closest("[data-s]"); if (!b || busy) return; const sc = SCENARIOS.find(s => s.id === b.dataset.s); busy = true; await typeInto(sc.prompt); busy = false; runScenario(sc); });
$("#agentCards").addEventListener("click", e => { const b = e.target.closest("[data-try]"); if (b) { selectAgent(b.dataset.try); document.querySelector(".ag-play").scrollIntoView({ behavior: RM() ? "auto" : "smooth" }); } });
$("#form").addEventListener("submit", e => { e.preventDefault(); const v = $("#q").value.trim(); if (!v || busy) return; $("#q").value = ""; handleFree(v); });

/* chrome.js integration: hide fallback header/footer once the shared chrome is present */
function chromeCheck(n = 0) {
  const real = document.querySelector("body > header:not([data-pv-fallback]), body > nav:not([data-pv-fallback]), [data-lx-chrome], .lx-header, #lx-header");
  if (real) { document.body.classList.add("lx-chrome-ready"); return; }
  if (n < 20) setTimeout(() => chromeCheck(n + 1), 150);
}
/* cursor-aware glow + magnetic primary CTA */
document.querySelector(".ag-chat").addEventListener("pointermove", e => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); });
document.querySelectorAll(".ag-cta .btn-primary").forEach(b => { b.classList.add("magnet"); b.addEventListener("pointermove", e => { if (RM()) return; const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px,${(e.clientY - r.top - r.height / 2) * .25}px)`; }); b.addEventListener("pointerleave", () => { b.style.transform = ""; }); });
/* reveal */
const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }) : null;

const params = new URLSearchParams(location.search);
agent = AGENTS.find(a => a.id === params.get("agent")) || AGENTS[0];
renderTabs(); renderSuggestions(); renderHead(); renderCards(); welcome();
document.querySelectorAll(".pv-reveal").forEach(el => io ? io.observe(el) : el.classList.add("is-in"));
window.addEventListener("load", () => window.LX?.init?.(document.getElementById("agentCards")));
chromeCheck();
const auto = SCENARIOS.find(s => s.id === params.get("s"));
if (auto) runScenario(auto, auto.clarify ? CUSTOMERS[params.get("c") || "afra"] : null);
window.LXPlayground = { runScenario: id => runScenario(SCENARIOS.find(s => s.id === id)), selectAgent };
