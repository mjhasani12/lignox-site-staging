/* LignoX 3.0 — shared motion system (preview)
   Exposes window.LX. Auto-inits [data-reveal], [data-count], [data-progress], .sd-* fallbacks.
   Rules: content is always in the DOM; motion only explains relations; one shared rAF loop;
   everything pauses off-screen and when the tab is hidden; reduced-motion = final states.
   Public API (stable — other preview pages use it):
     LX.reduced()                     -> boolean (system setting or footer toggle)
     LX.setReduced(bool)              -> persist toggle (localStorage "lx-reduce")
     LX.fa(n, digits)                 -> Persian digits
     LX.reveal(root?)                 -> observe [data-reveal] inside root
     LX.countUp(el)                   -> animate el[data-count] (final value already in DOM)
     LX.onVisible(el, cb, opts)       -> cb(true|false) when el enters/leaves viewport
     LX.stickySteps(container, onStep)-> activates .story-step children, onStep(index, el)
     LX.progress(el, cb)              -> cb(p 0..1) as el scrolls through viewport (shared rAF)
     LX.loop(fn)                      -> add per-frame fn(t); returns remove()
     LX.tabs(tablistEl, onChange)     -> accessible tabs with sliding indicator
*/
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  root.classList.add("js");
  var mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  try { if (localStorage.getItem("lx-reduce") === "1") root.classList.add("lx-reduce"); } catch (e) {}

  var LX = window.LX = window.LX || {};
  LX.reduced = function () { return mq.matches || root.classList.contains("lx-reduce"); };
  LX.setReduced = function (on) {
    root.classList.toggle("lx-reduce", !!on);
    try { localStorage.setItem("lx-reduce", on ? "1" : "0"); } catch (e) {}
    doc.dispatchEvent(new CustomEvent("lx:motion", { detail: { reduced: LX.reduced() } }));
  };
  LX.fa = function (n, d) {
    return Number(n).toLocaleString("fa-IR", { maximumFractionDigits: d == null ? 0 : d, useGrouping: true });
  };

  /* ---------- shared rAF loop ---------- */
  var fns = [], running = false;
  function tick(t) {
    if (!fns.length || doc.hidden) { running = false; return; }
    for (var i = 0; i < fns.length; i++) { try { fns[i](t); } catch (e) {} }
    requestAnimationFrame(tick);
  }
  function kick() { if (!running && fns.length && !doc.hidden) { running = true; requestAnimationFrame(tick); } }
  LX.loop = function (fn) { fns.push(fn); kick(); return function () { var i = fns.indexOf(fn); if (i > -1) fns.splice(i, 1); }; };
  doc.addEventListener("visibilitychange", kick);

  /* ---------- visibility ---------- */
  LX.onVisible = function (el, cb, opts) {
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting, e); }); }, opts || { rootMargin: "80px 0px" });
    io.observe(el); return io;
  };

  /* ---------- P1 reveal ---------- */
  var revIO = ("IntersectionObserver" in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); revIO.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }) : null;
  LX.reveal = function (scope) {
    var els = (scope || doc).querySelectorAll("[data-reveal]:not(.is-in)");
    els.forEach(function (el) {
      if (!revIO || LX.reduced()) { el.classList.add("is-in"); return; }
      var r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.9 && r.bottom > 0) { el.classList.add("is-in"); return; } // above the fold: no reveal
      revIO.observe(el);
    });
  };

  /* ---------- P5 count-up (final value is in DOM from the start) ---------- */
  LX.countUp = function (el) {
    var to = parseFloat(el.getAttribute("data-count")), dec = parseInt(el.getAttribute("data-dec") || "0", 10);
    var suf = el.getAttribute("data-suffix") || "";
    var final = LX.fa(to, dec) + suf;
    if (LX.reduced() || isNaN(to)) { el.textContent = final; return; }
    var t0 = null, dur = 900;
    el.setAttribute("aria-label", final);
    var stop = LX.loop(function (t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = LX.fa(to * e, dec) + suf;
      if (k >= 1) { el.textContent = final; stop(); }
    });
  };
  function initCounts(scope) {
    (scope || doc).querySelectorAll("[data-count]").forEach(function (el) {
      if (el.__lxc) return; el.__lxc = 1;
      var io = LX.onVisible(el, function (v) { if (v) { LX.countUp(el); if (io && io.disconnect) io.disconnect(); } }, { threshold: 0.4 });
    });
  }

  /* ---------- P3 progress (fallback for animation-timeline) ---------- */
  var progs = [];
  LX.progress = function (el, cb) { progs.push({ el: el, cb: cb, last: -1 }); ensureScroll(); measure(); };
  var scrollBound = false, dirty = true, stopScroll = null;
  function ensureScroll() {
    if (scrollBound) return; scrollBound = true;
    addEventListener("scroll", function () { dirty = true; if (!stopScroll) stopScroll = LX.loop(frame); }, { passive: true });
    addEventListener("resize", function () { dirty = true; measure(); }, { passive: true });
  }
  var idle = 0;
  function frame() {
    if (!dirty) { if (++idle > 30) { stopScroll(); stopScroll = null; idle = 0; } return; }
    idle = 0; dirty = false; measure();
  }
  function measure() {
    var vh = innerHeight;
    for (var i = 0; i < progs.length; i++) {
      var p = progs[i], r = p.el.getBoundingClientRect();
      var v = (vh - r.top) / (r.height + vh); v = v < 0 ? 0 : v > 1 ? 1 : v;
      if (LX.reduced()) v = 1;
      if (Math.abs(v - p.last) > 0.001) { p.last = v; p.cb(v); }
    }
  }
  var nativeSD = window.CSS && CSS.supports && CSS.supports("animation-timeline: view()");
  function initProgress(scope) {
    (scope || doc).querySelectorAll("[data-progress]").forEach(function (el) {
      if (el.__lxp) return; el.__lxp = 1;
      var target = el.getAttribute("data-progress") === "self" ? el : (el.querySelector(el.getAttribute("data-progress")) || el);
      LX.progress(el, function (p) { target.style.setProperty("--p", p.toFixed(3)); });
    });
    if (!nativeSD) {
      (scope || doc).querySelectorAll(".sd-fill").forEach(function (el) {
        if (el.__lxs) return; el.__lxs = 1;
        LX.progress(el, function (p) { el.style.setProperty("--p", Math.min(1, Math.max(0, (p - .15) / .5)).toFixed(3)); });
      });
    }
  }

  /* ---------- P2 sticky storytelling ---------- */
  LX.stickySteps = function (container, onStep) {
    var steps = [].slice.call(container.querySelectorAll(".story-step")), cur = -1;
    function set(i) {
      if (i === cur) return; cur = i;
      steps.forEach(function (s, k) { s.classList.toggle("is-active", k === i); });
      if (onStep) onStep(i, steps[i]);
    }
    if (!("IntersectionObserver" in window)) { set(0); return set; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) set(steps.indexOf(e.target)); });
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach(function (s) { io.observe(s); });
    set(0);
    return set;
  };

  /* ---------- accessible tabs with sliding indicator ---------- */
  LX.tabs = function (list, onChange) {
    var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
    var ind = list.querySelector(".tab-ind");
    if (!ind) { ind = doc.createElement("span"); ind.className = "tab-ind"; ind.setAttribute("aria-hidden", "true"); list.appendChild(ind); }
    function place(t) {
      ind.style.width = t.offsetWidth + "px";
      ind.style.left = "0px";
      ind.style.transform = "translateX(" + t.offsetLeft + "px)";
    }
    function sel(t, focus) {
      tabs.forEach(function (x) {
        var on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1;
        var p = x.getAttribute("aria-controls"); if (p && doc.getElementById(p)) doc.getElementById(p).hidden = !on;
      });
      place(t); if (focus) t.focus(); if (onChange) onChange(t, tabs.indexOf(t));
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { sel(t); });
      t.addEventListener("keydown", function (e) {
        var j = null, n = tabs.length;
        if (e.key === "ArrowLeft") j = (i + 1) % n;        // RTL: left = next
        if (e.key === "ArrowRight") j = (i - 1 + n) % n;
        if (e.key === "Home") j = 0; if (e.key === "End") j = n - 1;
        if (j !== null) { e.preventDefault(); sel(tabs[j], true); }
      });
    });
    var start = tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0];
    sel(start);
    addEventListener("resize", function () { var a = list.querySelector('[aria-selected="true"]'); if (a) place(a); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { var a = list.querySelector('[aria-selected="true"]'); if (a) place(a); });
    return sel;
  };

  LX.init = function (scope) { LX.reveal(scope); initCounts(scope); initProgress(scope); };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", function () { LX.init(); });
  else LX.init();
  if (mq.addEventListener) mq.addEventListener("change", function () { doc.dispatchEvent(new CustomEvent("lx:motion", { detail: { reduced: LX.reduced() } })); });
})();
