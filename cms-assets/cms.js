/* RevAlpha — blog & news: listing filters, search, pages, share link, clipping viewer.
   The clipping viewer carries its own styles, so it never depends on a stylesheet. */
(function () {
  "use strict";
  if (window.__rvCms) return;
  window.__rvCms = true;
  const doc = document;
  const $ = (s, c) => (c || doc).querySelector(s);
  const $$ = (s, c) => Array.prototype.slice.call((c || doc).querySelectorAll(s));

  /* ------------------------------------------------------------------
   * Listing pages: category / type filters (?category= / ?type=), search (?q=), pages (?page=)
   * ------------------------------------------------------------------ */
  function initListing(tools) {
    // the posts come after the tools: in one grid, or in several rows
    const holders = [];
    for (let n = tools.nextElementSibling; n; n = n.nextElementSibling) {
      if (n.hasAttribute("data-rv-tools") || n.querySelector("[data-rv-tools]")) break;
      if (n.querySelector("[data-rv-item]")) holders.push(n);
    }
    if (!holders.length) return;
    const cards = holders.reduce((all, g) => all.concat($$("[data-rv-item]", g)), []).filter((c) => !c.parentElement.closest("[data-rv-item]"));
    let root = tools.parentElement;
    while (root && root !== doc.body && !$("[data-rv-pager]", root)) root = root.parentElement;
    root = root || tools.parentElement;
    const chips = $$(".rv-chip", tools);
    const input = $("[data-rv-search]", tools);
    const form = $("[data-rv-search-form]", tools);
    const empty = $("[data-rv-empty]", root);
    const pager = $("[data-rv-pager]", root);
    const perPage = parseInt(tools.getAttribute("data-per-page"), 10) || 9;
    const texts = cards.map((c) => (c.textContent || "").toLowerCase().replace(/\s+/g, " "));
    const display = cards.map((c) => c.style.display);
    const params = new URLSearchParams(location.search);
    const state = {
      filter: params.get("category") ? "category:" + params.get("category") : (params.get("type") ? "type:" + params.get("type") : ""),
      q: params.get("q") || "",
      page: Math.max(1, parseInt(params.get("page"), 10) || 1)
    };
    if (state.filter && !chips.some((c) => c.getAttribute("data-filter") === state.filter)) state.filter = "";
    if (input) input.value = state.q;
    function matches(card, i) {
      if (state.filter) {
        const parts = state.filter.split(":");
        if (card.getAttribute(parts[0] === "category" ? "data-cat" : "data-type") !== parts[1]) return false;
      }
      const words = state.q.toLowerCase().trim().split(/\s+/).filter(Boolean);
      return words.every((w) => texts[i].indexOf(w) !== -1);
    }
    function syncUrl() {
      const p = new URLSearchParams(location.search);
      ["category", "type", "q", "page"].forEach((k) => p.delete(k));
      if (state.filter) { const parts = state.filter.split(":"); p.set(parts[0], parts[1]); }
      if (state.q.trim()) p.set("q", state.q.trim());
      if (state.page > 1) p.set("page", String(state.page));
      const qs = p.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    }
    function renderPager(pages) {
      if (!pager) return;
      pager.innerHTML = "";
      if (pages <= 1) { pager.hidden = true; return; }
      pager.hidden = false;
      const add = (label, page, opts) => {
        const b = doc.createElement("button");
        b.type = "button"; b.textContent = label;
        if (opts.aria) b.setAttribute("aria-label", opts.aria);
        if (opts.current) b.setAttribute("aria-current", "page");
        if (opts.disabled) b.disabled = true;
        b.addEventListener("click", () => { state.page = page; apply(); tools.scrollIntoView({ behavior: "smooth", block: "start" }); });
        pager.appendChild(b);
      };
      add("←", state.page - 1, { aria: "Previous page", disabled: state.page === 1 });
      for (let i = 1; i <= pages; i++) add(String(i), i, { aria: "Page " + i, current: i === state.page });
      add("→", state.page + 1, { aria: "Next page", disabled: state.page === pages });
    }
    function apply() {
      const list = cards.filter((c, i) => matches(c, i));
      const pages = Math.max(1, Math.ceil(list.length / perPage));
      if (state.page > pages) state.page = pages;
      const start = (state.page - 1) * perPage;
      const visible = new Set(list.slice(start, start + perPage));
      cards.forEach((c, i) => { const on = visible.has(c); c.hidden = !on; c.style.display = on ? display[i] : "none"; });
      if (empty) empty.hidden = list.length > 0;
      chips.forEach((c) => {
        const on = (c.getAttribute("data-filter") || "") === state.filter;
        c.classList.toggle("is-active", on);
        if (on) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current");
      });
      renderPager(pages);
      syncUrl();
    }
    chips.forEach((c) => c.addEventListener("click", (e) => { e.preventDefault(); state.filter = c.getAttribute("data-filter") || ""; state.page = 1; apply(); }));
    let timer = null;
    if (input) input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { state.q = input.value; state.page = 1; apply(); }, 120); });
    if (form) form.addEventListener("submit", (e) => { e.preventDefault(); state.q = input ? input.value : ""; state.page = 1; apply(); });
    const reset = empty && $("[data-rv-reset]", empty);
    if (reset) reset.addEventListener("click", (e) => { e.preventDefault(); state.filter = ""; state.q = ""; state.page = 1; if (input) input.value = ""; apply(); });
    apply();
  }

  /* ------------------------------------------------------------------
   * Copy link
   * ------------------------------------------------------------------ */
  function initCopy() {
    $$("[data-rv-copy]").forEach((btn) => btn.addEventListener("click", () => {
      const url = btn.getAttribute("data-rv-copy");
      const done = () => {
        const msg = btn.parentNode && $("[data-rv-copied]", btn.parentNode);
        if (msg) { msg.hidden = false; setTimeout(() => { msg.hidden = true; }, 2200); }
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(done, () => fallbackCopy(url, done));
      } else fallbackCopy(url, done);
    }));
  }
  function fallbackCopy(text, done) {
    const t = doc.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    doc.body.appendChild(t); t.select();
    try { doc.execCommand("copy"); done(); } catch (e) { window.prompt("Copy this link:", text); }
    doc.body.removeChild(t);
  }

  /* ------------------------------------------------------------------
   * Contents list: highlight the section being read
   * ------------------------------------------------------------------ */
  function initToc() {
    const links = $$(".rv-toc a");
    if (!links.length || !("IntersectionObserver" in window)) return;
    const map = new Map();
    links.forEach((a) => { const t = doc.getElementById(decodeURIComponent(a.getAttribute("href").slice(1))); if (t) map.set(t, a); });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { links.forEach((l) => l.classList.remove("is-current")); const a = map.get(en.target); if (a) a.classList.add("is-current"); }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    map.forEach((a, t) => io.observe(t));
  }

  /* ------------------------------------------------------------------
   * Clipping viewer (images and PDFs): zoom buttons, wheel, double-click,
   * drag, pinch, page arrows, "Open original", close with X or Esc.
   * ------------------------------------------------------------------ */
  const VIEWER_CSS = [
    ".rvv{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:rgba(7,22,43,.94);color:#f7f8fa;font-family:Manrope,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}",
    ".rvv *{box-sizing:border-box}",
    ".rvv__bar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.12);flex:none}",
    ".rvv__title{min-width:0;font-size:15px;font-weight:600;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".rvv__sub{display:block;font-size:12px;font-weight:500;opacity:.7;margin-top:2px}",
    ".rvv__tools{display:flex;align-items:center;gap:8px;flex:none}",
    ".rvv__btn{appearance:none;-webkit-appearance:none;margin:0;font:inherit;cursor:pointer;min-width:40px;height:40px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:transparent;color:#f7f8fa;display:inline-flex;align-items:center;justify-content:center;font-size:18px;line-height:1;text-decoration:none;transition:background-color .25s,border-color .25s}",
    ".rvv__btn:hover,.rvv__btn:focus-visible{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.5);outline:none}",
    ".rvv__btn--text{font-size:13px;font-weight:700;letter-spacing:.04em}",
    ".rvv__btn--gold{background:#d9b85c;border-color:#d9b85c;color:#0b1f3a}",
    ".rvv__btn--gold:hover{background:#f1e3b3;border-color:#f1e3b3}",
    ".rvv__btn[disabled]{opacity:.3;cursor:default}",
    ".rvv__zoom{min-width:48px;text-align:center;font-size:12.5px;font-variant-numeric:tabular-nums;opacity:.85}",
    ".rvv__stage{position:relative;flex:1;overflow:hidden;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}",
    ".rvv__stage.is-drag{cursor:grabbing}",
    ".rvv__page{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform;box-shadow:0 30px 80px -20px rgba(0,0,0,.6);background:#fff}",
    ".rvv__page img,.rvv__page canvas{display:block;max-width:none;width:100%;height:100%;pointer-events:none}",
    ".rvv__nav{position:absolute;top:50%;transform:translateY(-50%);width:52px;height:52px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(7,22,43,.6);color:#fff;font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2}",
    ".rvv__nav:hover{background:rgba(7,22,43,.9)}",
    ".rvv__nav[hidden]{display:none}",
    ".rvv__prev{left:14px}.rvv__next{right:14px}",
    ".rvv__foot{flex:none;display:flex;justify-content:center;align-items:center;gap:12px;padding:10px 16px;font-size:13px;opacity:.85;border-top:1px solid rgba(255,255,255,.12)}",
    ".rvv__msg{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;padding:24px;font-size:15px}",
    ".rvv__frame{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}",
    "@media (max-width:640px){.rvv__bar{flex-wrap:wrap}.rvv__tools{width:100%;justify-content:space-between}.rvv__hide-sm{display:none}.rvv__nav{width:44px;height:44px;font-size:22px}.rvv__prev{left:8px}.rvv__next{right:8px}}"
  ].join("");

  function injectViewerCss() {
    if (doc.getElementById("rv-viewer-css")) return;
    const s = doc.createElement("style");
    s.id = "rv-viewer-css";
    s.textContent = VIEWER_CSS;
    doc.head.appendChild(s);
  }

  let pdfLibPromise = null;
  let PDFJS_BASE = "cms-assets/pdfjs/";
  function loadPdfLib() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfLibPromise) return pdfLibPromise;
    pdfLibPromise = new Promise((resolve, reject) => {
      const s = doc.createElement("script");
      s.src = PDFJS_BASE + "pdf.min.js";
      s.onload = () => {
        if (!window.pdfjsLib) { reject(new Error("pdf.js missing")); return; }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_BASE + "pdf.worker.min.js";
        resolve(window.pdfjsLib);
      };
      s.onerror = () => { pdfLibPromise = null; reject(new Error("pdf.js failed to load")); };
      doc.head.appendChild(s);
    });
    return pdfLibPromise;
  }

  function el(tag, cls, attrs) {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (attrs) Object.keys(attrs).forEach((k) => n.setAttribute(k, attrs[k]));
    return n;
  }

  function openViewer(data, opener) {
    injectViewerCss();
    const lastFocus = opener || doc.activeElement;
    const isPdf = !!data.pdf;
    if (data.pdfjs) PDFJS_BASE = data.pdfjs;
    const box = el("div", "rvv", { role: "dialog", "aria-modal": "true", "aria-label": data.title || "Newspaper clipping", "data-testid": "clip-viewer" });
    const bar = el("div", "rvv__bar");
    const title = el("div", "rvv__title");
    title.textContent = data.title || "";
    const sub = el("span", "rvv__sub");
    sub.textContent = [data.publisher, data.date].filter(Boolean).join(" · ");
    title.appendChild(sub);
    const tools = el("div", "rvv__tools");
    const bOut = el("button", "rvv__btn", { type: "button", "aria-label": "Zoom out", "data-testid": "clip-zoom-out" }); bOut.textContent = "−";
    const zoomLabel = el("span", "rvv__zoom", { "aria-live": "polite" });
    const bIn = el("button", "rvv__btn", { type: "button", "aria-label": "Zoom in", "data-testid": "clip-zoom-in" }); bIn.textContent = "+";
    const bFit = el("button", "rvv__btn rvv__btn--text rvv__hide-sm", { type: "button", "aria-label": "Fit to screen" }); bFit.textContent = "Fit";
    const orig = el("a", "rvv__btn rvv__btn--text rvv__btn--gold", { target: "_blank", rel: "noopener", "data-testid": "clip-open-original" }); orig.textContent = "Open original";
    const bClose = el("button", "rvv__btn", { type: "button", "aria-label": "Close", "data-testid": "clip-close" }); bClose.textContent = "×";
    [bOut, zoomLabel, bIn, bFit, orig, bClose].forEach((n) => tools.appendChild(n));
    bar.appendChild(title); bar.appendChild(tools);
    const stage = el("div", "rvv__stage");
    const prev = el("button", "rvv__nav rvv__prev", { type: "button", "aria-label": "Previous page", "data-testid": "clip-prev" }); prev.textContent = "‹";
    const next = el("button", "rvv__nav rvv__next", { type: "button", "aria-label": "Next page", "data-testid": "clip-next" }); next.textContent = "›";
    stage.appendChild(prev); stage.appendChild(next);
    const foot = el("div", "rvv__foot");
    const count = el("span", "", { "data-testid": "clip-count" });
    foot.appendChild(count);
    box.appendChild(bar); box.appendChild(stage); box.appendChild(foot);
    doc.body.appendChild(box);
    doc.body.classList.add("is-locked");

    let pages = isPdf ? [] : (data.pages || []);
    let total = pages.length;
    let index = 0;
    let pageEl = null, natW = 1, natH = 1;
    let scale = 1, fit = 1, x = 0, y = 0;
    let pdfDoc = null;
    let closed = false;
    const MIN = () => fit * 0.5, MAX = () => Math.max(fit * 6, 3);

    function setTransform() {
      if (!pageEl) return;
      pageEl.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale + ")";
      zoomLabel.textContent = Math.round((scale / fit) * 100) + "%";
    }
    function clampPan() {
      const sw = stage.clientWidth, sh = stage.clientHeight, w = natW * scale, h = natH * scale;
      x = w <= sw ? (sw - w) / 2 : Math.min(0, Math.max(sw - w, x));
      y = h <= sh ? (sh - h) / 2 : Math.min(0, Math.max(sh - h, y));
    }
    function fitPage() {
      const sw = stage.clientWidth, sh = stage.clientHeight;
      fit = Math.min((sw - 32) / natW, (sh - 32) / natH);
      if (!isFinite(fit) || fit <= 0) fit = 1;
      scale = fit; clampPan(); setTransform();
    }
    function zoomAt(newScale, cx, cy) {
      newScale = Math.min(MAX(), Math.max(MIN(), newScale));
      const r = stage.getBoundingClientRect();
      const px = (cx === undefined ? r.width / 2 : cx - r.left), py = (cy === undefined ? r.height / 2 : cy - r.top);
      x = px - ((px - x) * newScale) / scale;
      y = py - ((py - y) * newScale) / scale;
      scale = newScale; clampPan(); setTransform();
    }
    function updateNav() {
      prev.hidden = next.hidden = total <= 1;
      prev.disabled = index <= 0; next.disabled = index >= total - 1;
      count.textContent = total ? "Page " + (index + 1) + " of " + total : "";
      orig.href = isPdf ? data.pdf : pages[index];
    }
    function mount(node, w, h) {
      if (pageEl) pageEl.remove();
      pageEl = el("div", "rvv__page");
      pageEl.appendChild(node);
      natW = w; natH = h;
      pageEl.style.width = w + "px"; pageEl.style.height = h + "px";
      stage.insertBefore(pageEl, prev);
      fitPage();
    }
    function message(text, withLink) {
      if (pageEl) pageEl.remove();
      pageEl = null;
      const m = el("div", "rvv__msg");
      const p = el("p"); p.textContent = text; m.appendChild(p);
      if (withLink) { const a = el("a", "rvv__btn rvv__btn--text rvv__btn--gold", { href: withLink, target: "_blank", rel: "noopener" }); a.textContent = "Open original"; m.appendChild(a); }
      stage.insertBefore(m, prev);
      return m;
    }
    function showImage(i) {
      index = i; updateNav();
      const img = new Image();
      img.alt = (data.title || "Clipping") + " — page " + (i + 1);
      img.decoding = "async";
      img.onload = () => { if (!closed && index === i) mount(img, img.naturalWidth || 1000, img.naturalHeight || 1400); };
      img.onerror = () => { if (!closed) message("This page could not be loaded.", pages[i]); };
      img.src = pages[i];
    }
    function showPdfPage(i) {
      index = i; updateNav();
      pdfDoc.getPage(i + 1).then((page) => {
        if (closed || index !== i) return;
        const base = page.getViewport({ scale: 1 });
        const target = Math.min(4096, Math.max(stage.clientWidth, 800) * Math.min(window.devicePixelRatio || 1, 2) * 1.6);
        const vp = page.getViewport({ scale: target / base.width });
        const canvas = el("canvas");
        canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
        canvas.setAttribute("aria-label", (data.title || "Clipping") + " — page " + (i + 1));
        return page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise.then(() => {
          if (!closed && index === i) mount(canvas, base.width * 1.5, base.height * 1.5);
        });
      }).catch(() => { if (!closed) message("This page could not be shown.", data.pdf); });
    }
    function go(i) {
      if (i < 0 || i >= total) return;
      if (isPdf) showPdfPage(i); else showImage(i);
    }
    function close() {
      if (closed) return;
      closed = true;
      box.remove();
      doc.body.classList.remove("is-locked");
      doc.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", fitPage);
      if (pdfDoc) pdfDoc.destroy();
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomAt(scale * 1.25); }
      else if (e.key === "-") { e.preventDefault(); zoomAt(scale / 1.25); }
      else if (e.key === "Tab") {
        const f = $$("button:not([disabled]):not([hidden]), a[href]", box);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }

    bIn.addEventListener("click", () => zoomAt(scale * 1.25));
    bOut.addEventListener("click", () => zoomAt(scale / 1.25));
    bFit.addEventListener("click", fitPage);
    bClose.addEventListener("click", close);
    prev.addEventListener("click", () => go(index - 1));
    next.addEventListener("click", () => go(index + 1));
    doc.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", fitPage);
    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015));
      zoomAt(scale * factor, e.clientX, e.clientY);
    }, { passive: false });
    stage.addEventListener("dblclick", (e) => {
      if (e.target.closest(".rvv__nav")) return;
      if (scale > fit * 1.05) fitPage(); else zoomAt(fit * 2.5, e.clientX, e.clientY);
    });

    // Drag with one pointer, pinch with two.
    const pts = new Map();
    let last = null, pinch = null;
    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".rvv__nav, .rvv__msg a")) return;
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* not every pointer can be captured */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { last = { x: e.clientX, y: e.clientY }; stage.classList.add("is-drag"); }
      if (pts.size === 2) {
        const [a, b] = Array.from(pts.values());
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: scale };
      }
    });
    stage.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2 && pinch) {
        const [a, b] = Array.from(pts.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        zoomAt(pinch.s * (d / (pinch.d || 1)), (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else if (last) {
        x += e.clientX - last.x; y += e.clientY - last.y;
        last = { x: e.clientX, y: e.clientY };
        clampPan(); setTransform();
      }
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 1) { const p = Array.from(pts.values())[0]; last = { x: p.x, y: p.y }; }
      if (pts.size === 0) { last = null; stage.classList.remove("is-drag"); }
    };
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);

    bClose.focus();
    if (isPdf) {
      updateNav();
      const loading = message("Loading the clipping…");
      loadPdfLib().then((lib) => lib.getDocument({ url: data.pdf, isEvalSupported: false, enableXfa: false }).promise).then((d) => {
        if (closed) { d.destroy(); return; }
        loading.remove();
        pdfDoc = d; total = d.numPages; go(0);
      }).catch(() => {
        if (closed) return;
        loading.remove();
        // Fallback: the browser's own PDF viewer, with a link to the original file.
        const m = message("", data.pdf);
        m.innerHTML = "";
        const fr = el("iframe", "rvv__frame", { src: data.pdf, title: data.title || "Clipping" });
        m.appendChild(fr);
      });
    } else if (total) {
      go(0);
    } else {
      message("This clipping has no pages yet.");
    }
  }

  function initClips() {
    doc.addEventListener("click", (e) => {
      const a = e.target.closest && e.target.closest("[data-rv-clip]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      let data = null;
      try { data = JSON.parse(a.getAttribute("data-rv-clip")); } catch (err) { return; }
      e.preventDefault();
      openViewer(data, a);
    });
    // A link to news.html#clipping-name opens that clipping.
    if (location.hash.length > 1) {
      const target = doc.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target && target.hasAttribute("data-rv-clip")) {
        try { openViewer(JSON.parse(target.getAttribute("data-rv-clip")), target); } catch (err) { /* ignore */ }
      }
    }
  }

  function boot() {
    $$("[data-rv-tools]").forEach(initListing);
    initCopy();
    initToc();
    initClips();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})();
