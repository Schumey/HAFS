// HAFS panel: the training area. Plain web component without build step. Reads through `hafs/web/query`,
// writes settings through the normal `hafs/pref/*` commands. Colors come from the Home Assistant theme.
// With the attribute `embedded` (the app's ingress page, see app.js `trainingPanel`) it has no bar of its own:
// the page draws the tabs, sets `panel.tab` and listens for `hafs-tab` when the panel moves to another tab itself.

const version = new URL(import.meta.url).search;
const { makeT, language, makeFormat, esc, lineChart, barChart, heatmap } = await import(`./hafs-common.js${version}`);
const edit = await import(`./hafs-edit.js${version}`);
const { installEditor, EDITOR_CSS } = await import(`./hafs-editor.js${version}`);
const { installSession, SESSION_CSS } = await import(`./hafs-session.js${version}`);

const TABS = ["today", "training", "stats", "exercises", "plans", "settings"];
// muscle groups of the balance card (secondary muscles count half, as everywhere)
const BALANCE = {
  push: ["chest", "shoulders", "triceps"], pull: ["lats", "upper_back", "rear_delts", "biceps", "traps"],
  upper: ["chest", "shoulders", "triceps", "lats", "upper_back", "rear_delts", "biceps", "traps", "forearms"],
  lower: ["quads", "hamstrings", "glutes", "calves", "adductors", "abductors", "hip_flexors"],
};
const OLD_TABS = { history: "training" };
const TAB_KEY = "hafs.tab";
const WINDOWS = [4, 12, 26, 52];
const TODAY_BLOCKS = ["next", "facts", "muscles", "review", "recent"];
const REST_DEFAULTS = [0, 45, 60, 90, 120, 150, 180, 240, 300];
const MAX_CSV = 3_500_000;
const FOLD_KEY = "hafs.settingsOpen";

class HafsPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tab = "today";
    try {
      const stored = localStorage.getItem(TAB_KEY);
      if (TABS.includes(stored)) this._tab = stored; else if (OLD_TABS[stored]) this._tab = OLD_TABS[stored];
    } catch { /* storage blocked: start on Today */ }
    this._seq = 0;
    this._cache = {};        // last answer per query, shown while the next one loads
    this._catalog = null;    // muscle labels
    this._history = { list: [], more: false };
    this._detail = null;     // workout id on the history tab
    this._window = 12;
    this._exId = null;
    this._metric = "e1rm";
    this._range = "12";
    this._trendRange = "12";  // stats tab: range of the training day chart
    this._trendId = null;     // stats tab: training day shown (null = the most recently trained)
    this._planId = null;      // stats tab: program shown (null = the most recently trained)
    this._filter = "";
    this._minTimes = 0;      // exercise list: at least this many workouts with the exercise
    this._within = 0;        // exercise list: done within this many months (0 = any time)
    this._muscleFilter = ""; // exercise list: only this primary muscle group ("" = all)
    try {
      this._muscleFilter = localStorage.getItem("hafs.muscle") || "";
      this._minTimes = Number(localStorage.getItem("hafs.minTimes")) || 0;
      this._within = Number(localStorage.getItem("hafs.within")) || 0;
    } catch { /* storage blocked: no filter */ }
    this._csv = null;
    this._planImport = null;  // plans tab: {text, preview} while a pasted plan is checked
    this._edit = null;       // plan/gym editor state while one is open
    // Home Assistant may have set these on the plain element before the class was defined.
    for (const prop of ["narrow", "hass"]) {
      if (Object.prototype.hasOwnProperty.call(this, prop)) {
        const value = this[prop];
        delete this[prop];
        this[prop] = value;
      }
    }
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (this._menu) this._menu.hass = hass;
    if (first) {
      this._lang = language(hass.language);
      this._t = makeT(this._lang);
      this._f = makeFormat(hass.language);
      this._build();
      this._show();
    }
  }

  static get TABS() { return TABS; }

  get tab() { return this._tab; }

  // Open a tab from outside (embedded mode); drops open details and editors like a click on the tab does.
  set tab(tab) {
    if (!TABS.includes(tab)) return;
    this._setTab(tab, false);
  }

  _setTab(tab, notify = true) {
    this._tab = tab;
    try { localStorage.setItem(TAB_KEY, tab); } catch { /* ignore */ }
    this._detail = null;
    this._exId = null;
    this._edit = null;
    if (this._main) this._show();
    if (notify) this.dispatchEvent(new CustomEvent("hafs-tab", { detail: tab }));
  }

  set narrow(narrow) {
    this._narrow = narrow;
    if (this._menu) this._menu.narrow = narrow;
    this.toggleAttribute("narrow", !!narrow);
  }

  // ---- Frame ----------------------------------------------------------------------------

  _build() {
    const t = this._t;
    const embedded = this.hasAttribute("embedded");
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
      ${embedded ? "" : `<header class="bar"><span id="menu"></span><h1>${esc(t("title"))}</h1>
        <nav class="tabs" role="tablist">${TABS.map((k) => `<button role="tab" data-tab="${k}">${esc(t("tab_" + k))}</button>`).join("")}</nav></header>`}
      <main id="main" tabindex="-1"></main>
      <div class="toast" id="toast" role="status" hidden></div><div class="tip" id="tip" hidden></div>`;
    if (!embedded) {
      this._menu = document.createElement("ha-menu-button");
      this._menu.hass = this._hass;
      this._menu.narrow = this._narrow;
      this.shadowRoot.getElementById("menu").append(this._menu);
    }
    this._main = this.shadowRoot.getElementById("main");
    this.shadowRoot.addEventListener("click", (e) => this._onClick(e));
    this.shadowRoot.addEventListener("input", (e) => this._onInput(e));
    this.shadowRoot.addEventListener("change", (e) => this._onChange(e));
    // "toggle" does not bubble: catch it on the way down
    this.shadowRoot.addEventListener("toggle", (e) => { if (e.target.dataset?.fold) this._foldToggle(e.target); }, true);
    // chart tooltips: every hover area of a chart carries its text in data-tip
    this.shadowRoot.addEventListener("pointermove", (e) => this._tip(e));
    this.shadowRoot.addEventListener("pointerleave", () => this._tip(null), true);
    if (!this._tipScroll) {   // a scrolled page leaves the tooltip behind: hide it
      this._tipScroll = () => this._tip(null);
      window.addEventListener("scroll", this._tipScroll, { capture: true, passive: true });
    }
  }

  _tip(e) {
    const tip = this.shadowRoot.getElementById("tip");
    if (!tip) return;
    const hit = e?.target?.closest?.("[data-tip]");
    if (!hit) { tip.hidden = true; return; }
    tip.textContent = hit.dataset.tip;
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const x = Math.min(e.clientX + 14, window.innerWidth - w - 8), y = e.clientY - h - 12 < 8 ? e.clientY + 18 : e.clientY - h - 12;
    tip.style.left = `${Math.max(8, x)}px`;
    tip.style.top = `${y}px`;
  }

  _call(msg) {
    return this._hass.connection.sendMessagePromise(msg);
  }

  _query(q, params = {}) {
    return this._call({ type: "hafs/web/query", q, params });
  }

  async _loadCatalog() {
    if (!this._catalog) {
      try { this._catalog = (await this._call({ type: "hafs/catalog/info" })).muscles || {}; } catch { this._catalog = {}; }
    }
  }

  _muscle(key) {
    const m = this._catalog?.[key];
    return m ? m[this._lang] || m.en : key;
  }

  _toast(text) {
    const el = this.shadowRoot.getElementById("toast");
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
  }

  _errorHtml(err) {
    const t = this._t;
    const msg = err?.code === "not_found" ? t("not_loaded") : t("load_failed", esc(err?.message || err?.code || err));
    return `<div class="notice"><p>${msg}</p><button class="btn" data-act="reload">${esc(t("retry"))}</button></div>`;
  }

  // Run a loader and draw its result; stale answers (the user moved on) are dropped.
  async _show() {
    const seq = ++this._seq;
    this._tip(null);
    for (const b of this.shadowRoot.querySelectorAll(".tabs button")) {
      const on = b.dataset.tab === this._tab;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    }
    const t = this._t;
    const cached = this._cache[this._tab];
    if (!cached) this._main.innerHTML = `<p class="muted pad">${esc(t("loading"))}</p>`;
    try {
      await this._loadCatalog();
      const html = await this[`_view_${this._tab}`]();
      if (seq === this._seq) this._main.innerHTML = `<div class="page">${html}</div>`;
    } catch (err) {
      if (seq === this._seq) this._main.innerHTML = `<div class="page">${this._errorHtml(err)}</div>`;
    }
  }

  _redraw(html) {
    this._main.innerHTML = `<div class="page">${html}</div>`;
  }

  // ---- Events ---------------------------------------------------------------------------

  _onClick(e) {
    const tab = e.target.closest("[data-tab]");
    if (tab) { this._setTab(tab.dataset.tab); return; }
    const el = e.target.closest("[data-act]");
    if (!el) return;
    if (el.dataset.act.startsWith("e-")) { this._editClick(el); return; }
    if (el.dataset.act.startsWith("s-")) { this._sessClick(el); return; }
    const v = el.dataset.v;
    switch (el.dataset.act) {
      case "reload": this._cache = {}; this._history = { list: [], more: false }; this._show(); break;
      case "open-workout":
        if (this._tab !== "training") { this._tab = "training"; this.dispatchEvent(new CustomEvent("hafs-tab", { detail: "training" })); }
        this._detail = v; this._show(); break;
      case "close-detail": this._detail = null; this._show(); break;
      case "workout-delete": this._workoutDelete(v).catch((err) => this._sessFail(err)); break;
      case "workout-date": this._workoutMove(v).catch((err) => this._sessFail(err)); break;
      case "more-history": this._moreHistory(); break;
      case "trend-range": this._trendRange = v; this._show(); break;
      case "window": this._window = Number(v); this._show(); break;
      case "open-exercise": this._exId = v; this._metric = "e1rm"; this._show(); break;
      case "close-exercise": this._exId = null; this._show(); break;
      case "metric": this._metric = v; this._show(); break;
      case "range": this._range = v; this._show(); break;
      case "import-dry": this._import(true); break;
      case "import-run": this._import(false); break;
      case "export": this._export(); break;
      case "review-ai": this._reviewAi(); break;
      case "legacy-check": this._legacyCheck(); break;
      case "legacy-run": this._legacyRun(); break;
      case "restore-run": this._restoreRun(); break;
      case "plan-import-open": this._planImport = { text: this._planImport?.text || "", preview: null }; this._show(); break;
      case "plan-import-close": this._planImport = null; this._show(); break;
      case "plan-import-check": this._planImportCall(true); break;
      case "plan-import-run": this._planImportCall(false); break;
      case "plan-activate": this._planActivate(v); break;
    }
  }

  _onInput(e) {
    if (e.target.dataset.sf) { this._sessInput(e.target); return; }
    if (e.target.dataset.f && this._edit) { this._editInput(e.target); return; }
    if (e.target.id === "filter") {
      this._filter = e.target.value;
      const list = this.shadowRoot.getElementById("exlist");
      if (list) list.innerHTML = this._exerciseRows(this._cache.exercises?.exercises || []);
      const count = this.shadowRoot.getElementById("excount");
      if (count) count.textContent = this._exerciseCount(this._cache.exercises?.exercises || []);
    }
  }

  async _onChange(e) {
    const el = e.target;
    if (el.dataset.f && this._edit) { this._editInput(el, true); return; }
    if (el.dataset.xf) {
      const value = Number(el.value) || 0;
      if (el.dataset.xf === "muscle") this._muscleFilter = el.value;
      else if (el.dataset.xf === "minTimes") this._minTimes = value; else this._within = value;
      try { localStorage.setItem("hafs." + el.dataset.xf, el.dataset.xf === "muscle" ? el.value : String(value)); } catch { /* ignore */ }
      const list = this.shadowRoot.getElementById("exlist");
      if (list) list.innerHTML = this._exerciseRows(this._cache.exercises?.exercises || []);
      const count = this.shadowRoot.getElementById("excount");
      if (count) count.textContent = this._exerciseCount(this._cache.exercises?.exercises || []);
      return;
    }
    if (el.id === "trend-day") { this._trendId = el.value; this._show(); return; }
    if (el.id === "plan-pick") { this._planId = el.value; this._show(); return; }
    if (el.id === "restore") { this._restorePicked(el.files?.[0]); return; }
    if (el.hasAttribute("data-areas")) { this._setAreas(el); return; }
    if (el.id === "csv") {
      const file = el.files?.[0];
      this._csv = null;
      this.shadowRoot.getElementById("import-out").innerHTML = "";
      if (file) {
        if (file.size > MAX_CSV) { this._toast(this._t("import_too_big")); el.value = ""; }
        else this._csv = await file.text();
      }
      for (const b of this.shadowRoot.querySelectorAll("[data-act^=import]")) b.disabled = !this._csv;
      return;
    }
    let pref = el.dataset.pref;
    let value = el.type === "checkbox" ? (el.checked ? "1" : "0") : el.value;
    if (el.dataset.block) {  // the "Today" blocks are stored as the list of switched-off ones
      pref = "today_hidden";
      value = [...this.shadowRoot.querySelectorAll("[data-block]")].filter((b) => !b.checked).map((b) => b.dataset.block).join(",");
    }
    if (!pref) return;
    try {
      await this._call({ type: "hafs/pref/set", key: pref, value });
      this._cache = {};
      this._toast(this._t("saved"));
    } catch (err) {
      this._toast(this._t("load_failed", err?.message || err?.code));
      this._show();
    }
  }

  // ---- Heute ----------------------------------------------------------------------------

  async _view_today() {
    if (this._sess) return this._sessHtml();
    const t = this._t, f = this._f;
    const [d, hiddenPref] = await Promise.all([this._query("overview"), this._call({ type: "hafs/pref/get", key: "today_hidden" }).catch(() => ({ value: "" }))]);
    this._cache.today = d;
    const hidden = new Set(String(hiddenPref.value || "").split(",").filter(Boolean));
    // The review is a rule based look at the history; older servers do not know it (block stays empty).
    const review = hidden.has("review") ? null : await this._call({ type: "hafs/review" }).catch(() => null);
    const show = (block) => !hidden.has(block);
    const s = d.status;
    let hero;
    if (s.active) {
      hero = `<section class="card hero board"><p class="kicker">${esc(t("running_since", f.time(d.active_since) || ""))}</p><h2 class="big">${esc(s.next ? s.next.routine : t("free_workout"))}</h2>${this._sessionButtons(true)}</section>`;
    } else if (s.next) {
      const rows = (d.next_exercises || []).map((x) => this._planRow(x)).join("")
        || (s.next.exercises || []).map((n) => `<li class="prow"><span class="pname">${esc(n)}</span></li>`).join("");
      hero = `<section class="card hero board">
        ${s.state === "done" ? `<p class="done-line">✓ ${esc(t("done_line", s.last?.routine || t("free_workout")))}</p>` : ""}
        <p class="kicker">${esc(t("next_up"))}</p>
        <h2 class="big">${esc(s.next.routine)}</h2>
        <p class="muted">${esc(t("next_program", s.next.program))}</p>
        <ul class="plist">${rows}</ul>${this._sessionButtons(false, s.next.routine_id)}</section>`;
    } else {
      hero = `<section class="card hero"><h2>${esc(t("rest_day"))}</h2><p class="muted">${esc(t("no_plan"))}</p>${this._sessionButtons(false, null)}</section>`;
    }
    const phaseLabel = d.phase ? t("phase_" + d.phase) : t("phase_none");
    const phaseSource = d.phase_manual ? t("phase_manual_label") : d.phase ? t("phase_auto") : "";
    const last = s.last_workout_at ? f.date(s.last_workout_at) : t("never");
    const facts = `<dl class="facts">
      <div><dt>${esc(t("workouts_week"))}</dt><dd>${f.int(s.workouts_week)}</dd></div>
      <div><dt>${esc(t("volume_week"))}</dt><dd>${esc(f.tonnes(s.volume_week_kg))}</dd></div>
      <div><dt>${esc(t("phase"))}</dt><dd>${esc(phaseLabel)}</dd>${phaseSource ? `<small>${esc(phaseSource)}</small>` : ""}</div>
      <div><dt>${esc(t("last_workout"))}</dt><dd class="small">${esc(last)}</dd></div></dl>`;
    const recent = d.recent.length
      ? `<ul class="rows">${d.recent.map((w) => this._workoutRow({ ...w, routine: w.routine, exercises: (w.exercises || []).map((e) => e.name) })).join("")}</ul>`
      : `<p class="muted">${esc(t("empty_history"))}</p>`;
    // key figures as one strip on top; below, the plan and the muscles on the left, review and recent workouts on the right
    const top = show("facts") ? facts : "";
    const left = [show("next") ? hero : "", show("muscles") ? `<section class="card"><h2>${esc(t("sets_by_muscle"))}</h2>${this._muscleBars(d.weeks, 4)}
          <p class="hint">${esc(t("muscle_hint"))}</p></section>` : ""].join("");
    const right = [show("review") && review ? this._reviewCard(review) : "",
      show("recent") ? `<section class="card"><h2>${esc(t("recent"))}</h2>${recent}</section>` : ""].join("");
    if (!top && !left && !right) return `<p class="muted">${esc(t("today_empty"))}</p>`;
    const cols = [left, right].filter(Boolean);
    return `${top}${cols.length ? `<div class="grid ${cols.length === 2 ? "two" : "one wide"}">${cols.map((c) => `<div class="col">${c}</div>`).join("")}</div>` : ""}`;
  }

  _reviewCard(r) {
    const t = this._t, f = this._f;
    const lines = [
      ...r.stagnating.map((x) => x.unit === "reps" ? t("review_stag_reps", x.name, x.sessions, x.weeks, f.num(x.recent_volume), f.num(x.volume))
        : x.unit ? t("review_stag_kg", x.name, x.sessions, x.weeks, f.kg(x.recent_best), f.kg(Math.round(x.recent_volume)), f.kg(x.best), f.kg(Math.round(x.volume)))
        : t("review_stag", x.name, x.sessions, x.weeks, f.kg(x.best))),
      ...r.neglected.map((x) => t("review_muscle", this._muscle(x.muscle), f.num(x.recent), f.num(x.earlier))),
    ];
    // the first few lines; the rest folds open (a long stagnation list would push everything else down)
    const li = (l) => `<li>${esc(l)}</li>`;
    const body = !lines.length ? `<p class="muted">${esc(t("review_none"))}</p>`
      : `<ul class="review">${lines.slice(0, 4).map(li).join("")}</ul>${lines.length > 4
        ? `<details class="more"><summary>${esc(t("review_more", lines.length - 4))}</summary><ul class="review">${lines.slice(4).map(li).join("")}</ul></details>` : ""}`;
    const ai = lines.length ? `<p><button class="btn" data-act="review-ai"${this._reviewBusy ? " disabled" : ""}>${esc(t(this._reviewBusy ? "review_ai_busy" : "review_ai"))}</button></p>
      <p class="hint">${esc(t("review_ai_hint"))}</p>${this._reviewText ? `<p class="reviewtext">${esc(this._reviewText)}</p>` : ""}` : "";
    return `<section class="card"><h2>${esc(t("review_title"))}</h2>${body}${ai}</section>`;
  }

  async _reviewAi() {
    this._reviewBusy = true;
    this._show();
    try {
      const r = await this._call({ type: "hafs/review", ai: true, language: this._lang });
      this._reviewText = r.text || "";
    } catch (err) {
      this._toast(this._t("load_failed", err?.message || err?.code));
    } finally {
      this._reviewBusy = false;
      this._show();
    }
  }

  _planRow(x) {
    const t = this._t, f = this._f;
    const reps = x.reps_min && x.reps_max ? (x.reps_min === x.reps_max ? x.reps_min : t("reps_range", x.reps_min, x.reps_max)) : x.reps_max || x.reps_min || "";
    const sets = x.sets && reps ? t("sets_short", x.sets, reps) : x.sets ? `${x.sets}×` : reps;
    const extra = [x.warmup ? (x.warmup.weight ? t("warmup_row_kg", x.warmup.sets, x.warmup.reps, f.kg(x.warmup.weight)) : t("warmup_row", x.warmup.sets, x.warmup.reps, f.kg(x.warmup.pct)) + (x.warmup.kg != null ? ` (${f.kg(x.warmup.kg)} kg)` : "")) : "", x.rest_s != null ? (x.rest_s === 0 ? `${t("rest_label")}: ${t("rest_off")}` : t("rest_row", x.rest_s)) : ""].filter(Boolean).join(" · ");
    return `<li class="prow">${x.superset ? `<span class="ss" title="${esc(t("superset", x.superset))}">${esc(x.superset)}</span>` : ""}
      <span class="pname">${esc(x.exercise)}${extra ? `<small class="pextra">${esc(extra)}</small>` : ""}</span><span class="pnum">${esc(sets)}</span>
      <span class="pnum w">${x.target_weight != null ? esc(f.kg(x.target_weight)) + " kg" : ""}</span></li>`;
  }

  _muscleBars(weeks, win) {
    const t = this._t, f = this._f;
    const rows = Object.entries(weeks.muscles).map(([key, arr]) => {
      const cur = arr[arr.length - 1] || 0;
      const prev = arr.slice(Math.max(0, arr.length - 1 - win), arr.length - 1);
      const avg = prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : 0;
      return { key, cur, avg };
    }).filter((r) => r.cur > 0 || r.avg >= 0.5).sort((a, b) => Math.max(b.cur, b.avg) - Math.max(a.cur, a.avg));
    if (!rows.length) return `<p class="muted">${esc(t("no_sets"))}</p>`;
    const max = Math.max(1, ...rows.map((r) => Math.max(r.cur, r.avg)));
    const pct = (v) => Math.min(100, (v / max) * 100).toFixed(1);
    return `<div class="legend"><span><i class="sw fill"></i>${esc(t("this_week"))}</span><span><i class="sw avg"></i>${esc(t("average", win))}</span></div>`
      + rows.map((r) => `<div class="mrow"><span class="mname">${esc(this._muscle(r.key))}</span>
        <div class="track"><i class="fill" style="width:${pct(r.cur)}%"></i><b class="avg" style="left:${pct(r.avg)}%"></b></div>
        <span class="mnum">${f.num(r.cur)}<small>${esc(f.num(r.avg))}</small></span></div>`).join("");
  }

  _workoutRow(w) {
    const t = this._t, f = this._f;
    const d = new Date(w.started_at);
    const meta = [w.sets ? `${w.sets} ${t("sets")}` : "", w.volume_kg ? f.tonnes(w.volume_kg) : "", w.duration_min ? t("minutes", w.duration_min) : ""].filter(Boolean).join("  ");
    const name = w.routine || t("free_workout");
    return `<li><button class="wrow" data-act="open-workout" data-v="${esc(w.id || w.workout_id)}">
      <span class="wdate"><b>${isNaN(d) ? "" : d.getDate()}</b><small>${isNaN(d) ? "" : esc(d.toLocaleDateString(this._hass.language, { weekday: "short" }))}</small></span>
      <span class="wmain"><span class="wname">${esc(name)}${w.ended_at ? "" : ` <em>${esc(t("unfinished"))}</em>`}${this._openBadge(w.completion)}</span>
        <span class="wsub">${esc((w.exercises || []).slice(0, 5).join(", "))}</span></span>
      <span class="wmeta">${esc(meta)}</span></button></li>`;
  }

  // A badge "10/12 sets" when a workout did not do all the sets of its plan.
  _openBadge(c) {
    if (!c || c.done >= c.planned) return "";
    const t = this._t;
    const tip = c.missing.map((m) => t("missing_row", m.exercise, m.done, m.planned)).join("\n");
    return ` <span class="badge open" data-tip="${esc(tip)}">${esc(t("open_sets", c.done, c.planned))}</span>`;
  }

  // ---- Training (Verlauf) ---------------------------------------------------------------

  async _view_training() {
    return this._historyView();
  }

  async _historyView() {
    if (this._detail) return this._workoutDetail(this._detail);
    const t = this._t, f = this._f;
    if (!this._history.list.length) {
      const r = await this._query("workouts", { limit: 30 });
      this._history = { list: r.workouts, more: r.more };
    }
    return this._historyHtml();
  }

  _historyHtml() {
    const t = this._t, f = this._f;
    const { list, more } = this._history;
    if (!list.length) return `<p class="muted">${esc(t("empty_history"))}</p>`;
    let html = "", month = "";
    for (const w of list) {
      const m = f.monthYear(w.started_at);
      if (m !== month) { if (month) html += "</ul></section>"; html += `<section class="card"><h2>${esc(m)}</h2><ul class="rows">`; month = m; }
      html += this._workoutRow(w);
    }
    html += "</ul></section>";
    if (more) html += `<p class="center"><button class="btn" data-act="more-history">${esc(t("more"))}</button></p>`;
    return html;
  }

  async _moreHistory() {
    const last = this._history.list[this._history.list.length - 1];
    if (!last) return;
    try {
      const r = await this._query("workouts", { limit: 50, before: last.started_at });
      this._history = { list: [...this._history.list, ...r.workouts], more: r.more };
      this._redraw(this._historyHtml());
    } catch (err) { this._toast(this._t("load_failed", err?.message || err?.code)); }
  }

  async _workoutDetail(id) {
    const t = this._t, f = this._f;
    const w = await this._query("workout", { id });
    const chips = [
      w.gym ? `${t("gym")}: ${w.gym}` : "", w.sets ? `${w.sets} ${t("sets")}` : "", w.volume_kg ? f.tonnes(w.volume_kg) : "",
      w.duration_min ? t("minutes", w.duration_min) : "", w.phase ? t("phase_" + w.phase) : "", w.source ? t("imported") : "",
    ].filter(Boolean).map((c) => `<span class="chip">${esc(c)}</span>`).join("");
    const groups = w.exercises.map((g) => `<section class="card"><h3>${esc(g.name)}${g.equipment ? ` <small class="muted">${esc(g.equipment)}</small>` : ""}</h3>
      <table class="sets"><tbody>${g.sets.map((s, i) => this._setRow(s, i)).join("")}</tbody></table></section>`).join("");
    return `<p><button class="btn ghost" data-act="close-detail">← ${esc(t("back"))}</button></p>
      <h2 class="big">${esc(w.routine || t("free_workout"))}</h2><p class="muted">${esc(f.date(w.started_at))}, ${esc(f.time(w.started_at))}</p>
      <div class="chips">${chips}${this._openBadge(w.completion)}</div>${w.note ? `<p class="note">${esc(w.note)}</p>` : ""}${this._missingNote(w.completion)}<div class="grid cards">${groups}</div>
      <section class="card"><div class="efields"><label>${esc(t("workout_date"))} <input type="date" id="wdate" value="${esc((w.started_at || "").slice(0, 10))}"></label>
        <button class="btn" data-act="workout-date" data-v="${esc(w.id)}">${esc(t("workout_date_save"))}</button>
        <button class="btn danger" data-act="workout-delete" data-v="${esc(w.id)}">${esc(t("workout_delete"))}</button></div></section>`;
  }

  _missingNote(c) {
    if (!c || c.done >= c.planned) return "";
    const t = this._t;
    return `<div class="note open"><b>${esc(t("missing_title"))}</b><ul>${c.missing.map((m) =>
      `<li>${esc(t("missing_row", m.exercise, m.done, m.planned))}</li>`).join("")}</ul></div>`;
  }

  _setRow(s, i) {
    const t = this._t, f = this._f;
    let main;
    if (s.duration_s && !s.reps) main = `${Math.floor(s.duration_s / 60)}:${String(s.duration_s % 60).padStart(2, "0")} min`;
    else if (s.weight) main = `${f.kg(s.weight)} kg × ${s.reps ?? "–"}`;
    else main = `${s.reps ?? "–"}`;
    const kind = s.kind && s.kind !== "work" ? `<span class="badge">${esc(t(s.kind))}</span>` : "";
    const att = s.attachment ? `<span class="badge">${esc(t("att_" + s.attachment) !== "att_" + s.attachment ? t("att_" + s.attachment) : s.attachment)}</span>` : "";
    const target = s.target_weight || s.target_reps ? `<small class="muted">${esc(t("target"))} ${s.target_weight ? f.kg(s.target_weight) + " kg" : ""}${s.target_reps ? " × " + s.target_reps : ""}</small>` : "";
    return `<tr><td class="no">${s.no ?? i + 1}</td><td class="val">${esc(main)}</td><td>${kind}${att}${target}${s.note ? ` <span class="snote">${esc(s.note)}</span>` : ""}</td></tr>`;
  }

  // ---- Statistik -----------------------------------------------------------------------

  async _view_stats() {
    const t = this._t, f = this._f;
    const months = this._trendRange === "all" ? 0 : Number(this._trendRange);
    const [d, ins] = await Promise.all([this._query("muscles", { weeks: 53 }), this._query("insights", { months }).catch(() => null)]);
    const win = this._window;
    const wins = `<div class="seg" role="group">${WINDOWS.map((w) =>
      `<button data-act="window" data-v="${w}" aria-pressed="${w === win}">${esc(t("weeks_n_short", w))}</button>`).join("")}</div>`;
    const last12 = d.weeks.slice(-12).map((w, i) => ({ label: f.dayMonth(w), short: f.dayMonth(w), value: d.workouts.slice(-12)[i] }));
    return `${ins ? this._trendCard(ins.routines, ins.stall_after) : ""}
      ${ins ? `<div class="grid two">${this._planCard(ins.programs)}${this._durationCard(ins.durations)}</div>` : ""}
      ${ins ? this._calendarCard(ins.calendar) : ""}
      <div class="grid two">
      <section class="card"><div class="head"><h2>${esc(t("sets_by_muscle"))}</h2>${wins}</div>${this._muscleBars(d, win)}<p class="hint">${esc(t("muscle_hint"))}</p></section>
      <div class="col">${this._balanceCard(d, win)}
      <section class="card"><h2>${esc(t("workouts_per_week"))}</h2>${barChart(last12, { ariaLabel: t("workouts_per_week") })}</section></div></div>`;
  }

  _ranges() {
    const t = this._t;
    return `<div class="seg" role="group">${["3", "12", "all"].map((k) =>
      `<button data-act="trend-range" data-v="${k}" aria-pressed="${k === this._trendRange}">${esc(t("range_" + k))}</button>`).join("")}</div>`;
  }

  // Training days over time: total volume and the strength factor (heaviest set per exercise against the start of the
  // range), with records, workouts short of the plan and the nutrition phase behind; below the exercises of the day.
  _trendCard(routines, stallAfter) {
    const t = this._t, f = this._f;
    const ranges = this._ranges();
    if (!routines.length) return `<section class="card"><div class="head"><h2>${esc(t("trend_title"))}</h2>${ranges}</div><p class="muted">${esc(t("trend_none"))}</p></section>`;
    const key = (r) => r.id || "name:" + r.name;
    const day = routines.find((r) => key(r) === this._trendId) || routines[0];
    const pick = `<select id="trend-day" aria-label="${esc(t("trend_day"))}">${routines.map((r) =>
      `<option value="${esc(key(r))}"${r === day ? " selected" : ""}>${esc(r.name)} (${r.sessions.length})</option>`).join("")}</select>`;
    const ss = day.sessions;
    const pct = (v) => `${f.num(Math.round(v * 1000) / 10)} %`;
    const ms = (s) => new Date(s.date).getTime();
    const extra = (s) => [s.record ? t("tip_record") : "", s.planned && s.done < s.planned ? t("open_sets", s.done, s.planned) : "",
      s.phase ? t("phase_" + s.phase) : ""].filter(Boolean).join(" · ");
    const tip = (s, v) => `${f.date(s.date)}: ${v}, ${s.sets} ${t("sets")}${extra(s) ? "\n" + extra(s) : ""}`;
    const cls = (s) => (s.record ? "rec" : s.planned && s.done < s.planned ? "open" : "");
    const vol = ss.map((s) => ({ t: ms(s), y: s.volume, cls: cls(s), label: tip(s, f.tonnes(s.volume)) }));
    const fac = ss.filter((s) => s.factor != null).map((s) => ({ t: ms(s), y: s.factor * 100, cls: cls(s), label: tip(s, pct(s.factor)) }));
    // the nutrition phase as bands: each workout's phase reaches halfway to its neighbours
    const bands = ss.map((s, i) => ({ cls: s.phase || "", t0: i ? (ms(ss[i - 1]) + ms(s)) / 2 : ms(s), t1: i < ss.length - 1 ? (ms(s) + ms(ss[i + 1])) / 2 : ms(s) }))
      .filter((b) => b.cls);
    const first = ss[0], last = ss[ss.length - 1];
    // a short span gets day and month on the axis, otherwise all four labels would read the same month
    const short = new Date(last.date) - new Date(first.date) < 120 * 86400000;
    const x = (v) => (short ? f.dayMonth : f.shortMonth)(new Date(v).toISOString());
    const none = `<p class="muted">${esc(t("no_data"))}</p>`;
    const change = (a, b) => (a > 0 ? `${b >= a ? "+" : "−"}${f.num(Math.abs(Math.round((b / a - 1) * 1000) / 10))} %` : "");
    const facts = ss.length > 1 ? `<dl class="facts compact trio">
      <div><dt>${esc(t("sessions"))}</dt><dd>${f.int(ss.length)}</dd></div>
      <div><dt>${esc(t("trend_volume"))}</dt><dd>${esc(f.tonnes(last.volume))}</dd><small>${esc(change(first.volume, last.volume))}</small></div>
      <div><dt>${esc(t("trend_factor"))}</dt><dd>${last.factor != null ? esc(pct(last.factor)) : "–"}</dd></div></dl>` : "";
    const phases = [...new Set(bands.map((b) => b.cls))];
    const legend = `<div class="legend"><span><i class="sw dot rec"></i>${esc(t("legend_record"))}</span><span><i class="sw dot open"></i>${esc(t("legend_open"))}</span>
      ${phases.map((p) => `<span><i class="sw band ${esc(p)}"></i>${esc(t("phase_" + p))}</span>`).join("")}</div>`;
    const unit = (e, v) => (e.unit === "kg" ? `${f.kg(v)} kg` : `${f.int(v)} ${t("reps_short")}`);
    const exRows = day.exercises.map((e) => {
      const stalled = e.stalled >= stallAfter ? `<span class="badge open" data-tip="${esc(t("stalled_hint"))}">${esc(t("stalled", e.stalled))}</span>` : "";
      return `<tr><td>${esc(e.name)} ${stalled}</td><td class="num">${esc(unit(e, e.first))} → ${esc(unit(e, e.last))}</td>
        <td class="num"><b class="${e.factor > 1 ? "up" : e.factor < 1 ? "down" : ""}">${e.factor != null ? esc(pct(e.factor)) : "–"}</b></td></tr>`;
    }).join("");
    return `<section class="card"><div class="head"><h2>${esc(t("trend_title"))}</h2>${ranges}</div>
      <div class="filters one"><label class="fld"><span>${esc(t("trend_day"))}</span>${pick}</label></div>${facts}
      <div class="grid two"><div><h3>${esc(t("trend_volume"))}</h3>${lineChart(vol, { fmtX: x, fmtY: (v) => f.tonnes(v), ariaLabel: t("trend_volume"), bands }) || none}</div>
      <div><h3>${esc(t("trend_factor"))}</h3>${lineChart(fac, { fmtX: x, fmtY: (v) => `${f.int(v)} %`, ariaLabel: t("trend_factor"), bands }) || none}</div></div>
      ${legend}
      ${exRows ? `<h3>${esc(t("trend_ex_title"))}</h3><table class="extable"><thead><tr><th>${esc(t("exercise"))}</th><th class="num">${esc(t("trend_ex_change"))}</th><th class="num">${esc(t("trend_factor"))}</th></tr></thead><tbody>${exRows}</tbody></table>` : ""}
      <p class="hint">${esc(t("trend_hint"))} ${esc(t("trend_ex_hint", stallAfter))}</p></section>`;
  }

  // How a program is kept: workouts per week against its rhythm and how much of each training day's plan was done.
  _planCard(programs) {
    const t = this._t, f = this._f;
    const head = `<div class="head"><h2>${esc(t("plan_title"))}</h2></div>`;
    const used = programs.filter((p) => p.routines.length);
    if (!used.length) return `<section class="card">${head}<p class="muted">${esc(t("plan_none"))}</p></section>`;
    const p = used.find((x) => x.id === this._planId) || used[0];
    const pick = used.length > 1 ? `<div class="filters one"><label class="fld"><span>${esc(t("plan_program"))}</span><select id="plan-pick">${used.map((x) =>
      `<option value="${esc(x.id)}"${x === p ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label></div>` : `<p class="muted">${esc(p.name)}</p>`;
    const pct = (v) => (v == null ? "–" : `${f.int(Math.round(v * 100))} %`);
    const rows = p.routines.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${f.int(r.workouts)}</td><td class="num">${r.last ? esc(f.dayMonth(r.last)) : "–"}</td>
      <td class="num">${r.rated ? `<span data-tip="${esc(t("plan_complete_tip", r.complete, r.rated))}">${esc(pct(r.completion))}</span>` : "–"}</td></tr>`).join("");
    return `<section class="card">${head}${pick}<dl class="facts compact trio">
      <div><dt>${esc(t("sessions"))}</dt><dd>${f.int(p.workouts)}</dd></div>
      <div><dt>${esc(t("plan_per_week"))}</dt><dd>${esc(f.num(p.per_week))}${p.planned_per_week ? `<small> / ${p.planned_per_week}</small>` : ""}</dd></div>
      <div><dt>${esc(t("plan_completion"))}</dt><dd>${esc(pct(p.completion))}</dd>${p.rated ? `<small>${esc(t("plan_complete_tip", p.complete, p.rated))}</small>` : ""}</div></dl>
      <table class="extable"><thead><tr><th>${esc(t("trend_day"))}</th><th class="num">${esc(t("sessions"))}</th><th class="num">${esc(t("recent"))}</th><th class="num">${esc(t("plan_completion"))}</th></tr></thead>
      <tbody>${rows}</tbody></table><p class="hint">${esc(t("plan_hint"))}</p></section>`;
  }

  _durationCard(d) {
    const t = this._t, f = this._f;
    const ws = d.workouts;
    const head = `<h2>${esc(t("dur_title"))}</h2>`;
    if (!ws.length) return `<section class="card">${head}<p class="muted">${esc(t("no_data"))}</p></section>`;
    const recent = ws.slice(-10);
    const avg = recent.reduce((a, w) => a + w.minutes, 0) / recent.length;
    const rests = recent.map((w) => w.rest_s).filter((v) => v != null).sort((a, b) => a - b);
    const rest = rests.length ? rests[Math.floor(rests.length / 2)] : null;
    const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
    const pts = ws.map((w) => ({ t: new Date(w.date).getTime(), y: w.minutes,
      label: `${f.date(w.date)}: ${t("minutes", w.minutes)}${w.rest_s != null ? ", " + t("dur_rest_tip", mmss(w.rest_s)) : ""}${w.routine ? "\n" + w.routine : ""}` }));
    const short = ws.length > 1 && new Date(ws[ws.length - 1].date) - new Date(ws[0].date) < 120 * 86400000;
    const x = (v) => (short ? f.dayMonth : f.shortMonth)(new Date(v).toISOString());
    return `<section class="card">${head}<dl class="facts compact trio">
      <div><dt>${esc(t("dur_avg"))}</dt><dd>${esc(t("minutes", f.int(avg)))}</dd></div>
      <div><dt>${esc(t("dur_rest"))}</dt><dd>${rest != null ? esc(mmss(rest)) : "–"}</dd></div>
      <div><dt>${esc(t("dur_setting"))}</dt><dd>${esc(mmss(d.rest_default))}</dd></div></dl>
      ${lineChart(pts, { fmtX: x, fmtY: (v) => t("minutes", f.int(v)), ariaLabel: t("dur_title") })}
      <p class="hint">${esc(t("dur_hint"))}</p></section>`;
  }

  _calendarCard(c) {
    const t = this._t, f = this._f;
    const weekdays = [1, 2, 3, 4, 5, 6, 7].map((i) => new Date(2024, 0, i).toLocaleDateString(this._hass.language, { weekday: "short" }));
    const total = Object.values(c.days).reduce((a, b) => a + b, 0);
    return `<section class="card"><div class="head"><h2>${esc(t("cal_title"))}</h2></div>
      <dl class="facts compact trio"><div><dt>${esc(t("cal_year"))}</dt><dd>${f.int(total)}</dd></div>
      <div><dt>${esc(t("cal_current"))}</dt><dd>${esc(t("weeks_n", c.current))}</dd></div>
      <div><dt>${esc(t("cal_longest"))}</dt><dd>${esc(t("weeks_n", c.longest))}</dd></div></dl>
      <div class="heatwrap">${heatmap(c.days, { start: c.start, today: c.today, weekdays, ariaLabel: t("cal_title"),
        fmtTip: (day, n) => `${f.date(day)}: ${n ? t("cal_tip", n) : t("cal_none")}` })}</div>
      <p class="hint">${esc(t("cal_hint"))}</p></section>`;
  }

  // Push against pull and upper body against legs, from the sets per muscle of the last weeks (same window as the bars).
  _balanceCard(d, win) {
    const t = this._t, f = this._f;
    const sum = (keys) => keys.reduce((a, k) => a + (d.muscles[k] || []).slice(-1 - win, -1).reduce((x, y) => x + y, 0), 0) / win;
    const pairs = [["balance_push_pull", sum(BALANCE.push), sum(BALANCE.pull)], ["balance_upper_lower", sum(BALANCE.upper), sum(BALANCE.lower)]];
    const rows = pairs.map(([k, a, b]) => {
      if (a + b === 0) return "";
      const share = a / (a + b), ratio = b ? a / b : null;
      const off = ratio == null || ratio > 1.5 || ratio < 1 / 1.5;
      return `<div class="brow"><span>${esc(t(k))}</span><div class="split${off ? " off" : ""}" data-tip="${esc(`${f.num(a)} : ${f.num(b)} ${t("sets_per_week")}`)}">
        <i style="width:${(share * 100).toFixed(1)}%"></i></div><b>${ratio == null ? "–" : esc(`${f.num(ratio)} : 1`)}</b></div>`;
    }).join("");
    return `<section class="card"><h2>${esc(t("balance_title"))}</h2>${rows || `<p class="muted">${esc(t("no_sets"))}</p>`}
      <p class="hint">${esc(t("balance_hint", win))}</p></section>`;
  }

  // ---- Übungen --------------------------------------------------------------------------

  async _view_exercises() {
    if (this._edit) return this._editorHtml();
    return this._exId ? this._exerciseDetail() : this._exerciseList();
  }

  async _exerciseList() {
    const t = this._t;
    const d = await this._query("exercises", { all: true });
    this._cache.exercises = d;
    const opt = (v, label, cur) => `<option value="${v}"${Number(cur) === v ? " selected" : ""}>${esc(label)}</option>`;
    const times = [0, 2, 3, 5, 10, 20].map((n) => opt(n, n ? t("min_times_n", n) : t("min_times_any"), this._minTimes)).join("");
    const within = [0, 3, 6, 12, 24].map((n) => opt(n, n ? t("within_months", n) : t("within_any"), this._within)).join("");
    return `<div class="actions"><button class="btn" data-act="e-new-exercise">+ ${esc(t("new_exercise_btn"))}</button></div>
      <section class="card"><input id="filter" class="search" type="search" placeholder="${esc(t("search_exercise"))}" value="${esc(this._filter)}" autocomplete="off">
      <div class="filters one"><label class="fld"><span>${esc(t("filter_muscle"))}</span><select data-xf="muscle"><option value="">${esc(t("muscle_all"))}</option>${
        Object.keys(this._catalog || {}).map((k) => `<option value="${esc(k)}"${k === this._muscleFilter ? " selected" : ""}>${esc(this._muscle(k))}</option>`).join("")}</select></label></div>
      <div class="filters"><label class="fld"><span>${esc(t("filter_times"))}</span><select data-xf="minTimes">${times}</select></label>
        <label class="fld"><span>${esc(t("filter_last"))}</span><select data-xf="within">${within}</select></label></div>
      <p class="hint" id="excount">${esc(this._exerciseCount(d.exercises))}</p>
      <ul class="rows" id="exlist">${this._exerciseRows(d.exercises)}</ul></section>`;
  }

  // Exercises that pass the name search and the two filters (how often, how recently).
  _visibleExercises(list) {
    const q = this._filter.trim().toLowerCase();
    const cut = this._within ? new Date(Date.now() - this._within * 30.44 * 86400000).toISOString().slice(0, 10) : "";
    return list.filter((e) => (!q || e.name.toLowerCase().includes(q)) && e.times >= this._minTimes && (!cut || e.last >= cut)  // untrained: times 0, last ""
      && (!this._muscleFilter || e.muscles.includes(this._muscleFilter)));
  }

  _exerciseCount(list) {
    return this._t("shown_of", this._visibleExercises(list).length, list.length);
  }

  _exerciseRows(list) {
    const t = this._t, f = this._f;
    const rows = this._visibleExercises(list);
    if (!rows.length) return `<li class="muted pad">${esc(t("no_match"))}</li>`;
    const row = (e) => `<li><button class="wrow" data-act="open-exercise" data-v="${esc(e.id)}">
      <span class="wmain"><span class="wname">${esc(e.name)}${e.own ? ` <small class="tag">${esc(t("own_tag"))}</small>` : ""}</span><span class="wsub">${esc(e.muscles.slice(0, 2).map((m) => this._muscle(m)).join(", "))}</span></span>
      <span class="wmeta">${e.times ? `${t("times_n", e.times)}  ${esc(f.dayMonth(e.last))} ${esc(e.last.slice(0, 4))}` : ""}</span></button></li>`;
    // grouped by the first primary muscle group (in the order of the catalog), exercises without one at the end
    const order = Object.keys(this._catalog || {});
    const groups = new Map();
    for (const e of rows) {
      const key = e.muscles[0] && order.includes(e.muscles[0]) ? e.muscles[0] : "";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    }
    return [...groups.entries()].sort((a, b) => (a[0] === "" ? 1 : b[0] === "" ? -1 : order.indexOf(a[0]) - order.indexOf(b[0])))
      .map(([key, list]) => `<li class="grouphead">${esc(key ? this._muscle(key) : t("muscle_other"))} <small>${list.length}</small></li>${list.map(row).join("")}`).join("");
  }

  async _exerciseDetail() {
    const t = this._t, f = this._f;
    const [d, gearData] = await Promise.all([this._query("exercise", { id: this._exId }), this._query("plan_edit")]);
    const ex = d.exercise;
    const all = d.sessions;
    const metrics = [];
    if (all.some((s) => s.e1rm > 0)) metrics.push("e1rm");
    if (all.some((s) => s.best_weight > 0)) metrics.push("weight");
    if (all.some((s) => s.volume > 0 || s.total_reps > 0)) metrics.push(all.some((s) => s.volume > 0) ? "volume" : "reps");
    if (all.some((s) => s.total_s > 0)) metrics.push("duration");
    const metric = metrics.includes(this._metric) ? this._metric : metrics[0];
    const cut = this._range === "all" ? 0 : Date.now() - Number(this._range) * 30.5 * 86400000;
    const sessions = all.filter((s) => new Date(s.date).getTime() >= cut);
    const pick = { e1rm: (s) => s.e1rm, weight: (s) => s.best_weight, volume: (s) => s.volume, reps: (s) => s.total_reps, duration: (s) => s.total_s / 60 };
    const unit = { e1rm: " kg", weight: " kg", volume: " kg", reps: "", duration: " min" };
    const points = metric ? sessions.filter((s) => pick[metric](s) > 0).map((s) => ({
      t: new Date(s.date).getTime(), y: pick[metric](s), label: `${f.date(s.date)}: ${f.kg(Math.round(pick[metric](s) * 10) / 10)}${unit[metric]}` })) : [];
    const chart = lineChart(points, { fmtX: (ms) => f.shortMonth(new Date(ms).toISOString()), fmtY: (v) => f.kg(Math.round(v * 10) / 10), ariaLabel: ex.name })
      || `<p class="muted">${esc(t("no_data"))}</p>`;
    const btns = (items, act, current, label) => `<div class="seg" role="group">${items.map((k) =>
      `<button data-act="${act}" data-v="${k}" aria-pressed="${k === current}">${esc(label(k))}</button>`).join("")}</div>`;
    const rec = d.records;
    const recItems = [["best_weight", rec.weight, " kg"], ["best_e1rm", rec.e1rm, " kg"], ["best_volume", rec.volume, " kg"]].filter((r) => r[1] > 0)
      .concat(rec.volume > 0 ? [] : rec.reps > 0 ? [["best_reps", rec.reps, ""]] : []);
    const recHtml = recItems.length ? `<dl class="facts compact">${recItems.map(([k, v, u]) => `<div><dt>${esc(t(k))}</dt><dd>${esc(f.kg(v))}${u}</dd></div>`).join("")}</dl>` : "";
    const tg = d.target;
    const tgHtml = tg ? `<section class="card"><h3>${esc(t("suggestion"))}</h3><p class="sugg"><b>${tg.weight != null ? esc(f.kg(tg.weight)) + " kg" : ""}${tg.reps ? " × " + tg.reps : ""}</b></p>${tg.reason ? `<p class="muted">${esc(tg.reason)}</p>` : ""}</section>` : "";
    const lastRows = all.slice(-8).reverse().map((s) => `<tr><td>${esc(f.date(s.date))}</td><td class="val">${s.top && s.top.weight ? esc(f.kg(s.top.weight)) + " kg × " + s.top.reps : s.top ? s.top.reps : ""}</td><td class="muted">${s.sets} ${esc(t("sets"))}</td></tr>`).join("");
    const gyms = new Map(gearData.gyms.map((g) => [g.id, g.name]));
    const mine = gearData.links.filter((l) => l.exercise_id === ex.id).map((l) => gearData.equipment.find((q) => q.id === l.equipment_id)).filter(Boolean);
    const gearRows = mine.map((q) => {
      let steps = "";
      try { steps = this._stepsText(q.steps ? JSON.parse(q.steps) : null); } catch { /* unreadable steps: show none */ }
      return `<li class="eq">${/^data:image\//.test(q.photo || "") ? `<img class="eqphoto" alt="" src="${esc(q.photo)}">` : ""}<span>${esc(q.name)} <small class="muted">${esc(gyms.get(q.gym_id) || "")}</small></span><small class="muted">${esc(steps || t("type_" + q.type))}</small></li>`;
    }).join("");
    const gearHtml = `<section class="card"><div class="head"><h3>${esc(t("gear_title"))}</h3><button class="btn small" data-act="e-gear" data-v="${esc(ex.id)}">${esc(t("edit"))}</button></div>
      ${gearRows ? `<ul class="rows">${gearRows}</ul>` : `<p class="muted">${esc(t("gear_none"))}</p>`}</section>`;
    return `<p><button class="btn ghost" data-act="close-exercise">← ${esc(t("back"))}</button></p>
      <div class="head"><h2 class="big">${esc(ex.name)}</h2><button class="btn" data-act="e-gear" data-v="${esc(ex.id)}">${esc(t("exercise_settings"))}</button></div>
      <p class="muted">${esc(ex.muscles.map((m) => this._muscle(m)).join(", "))}</p>
      <div class="grid two"><section class="card"><div class="head">${metrics.length > 1 ? btns(metrics, "metric", metric, (k) => t("metric_" + k)) : `<h3>${esc(metric ? t("metric_" + metric) : "")}</h3>`}
        ${btns(["3", "12", "all"], "range", this._range, (k) => t("range_" + k))}</div>${chart}${metric === "e1rm" ? `<p class="hint">${esc(t("e1rm_hint"))}</p>` : ""}</section>
      <div class="col">${gearHtml}${recHtml ? `<section class="card"><h3>${esc(t("records"))}</h3>${recHtml}</section>` : ""}${tgHtml}
        <section class="card"><h3>${esc(t("last_sessions"))}</h3><table class="sets"><tbody>${lastRows}</tbody></table></section></div></div>`;
  }

  // ---- Pläne ----------------------------------------------------------------------------

  _stepsText(s) {
    const t = this._t, f = this._f;
    if (Array.isArray(s)) return s.map((n) => f.kg(n)).join(", ");
    if (!s || typeof s !== "object") return "";
    const grid = Array.isArray(s.plates) && s.limited ? t("stock_summary", f.kg(s.base || 0), s.plates.length * 2)
      : Array.isArray(s.plates) ? t("plate_summary", f.kg(s.base || 0))
      : Array.isArray(s.values) ? s.values.map((n) => f.kg(n)).join(", ") : s.step ? `${f.kg(s.min)}–${f.kg(s.max)} / ${f.kg(s.step)}` : "";
    const extras = (Array.isArray(s.extra) ? s.extra : [s.extra]).filter((e) => typeof e === "number" && e > 0);
    return extras.length ? `${grid} ${t("extra_summary", extras.map((e) => f.kg(e)).join(", "))}` : grid;
  }

  // The active plan is the one whose training day is suggested next (here, in the app and in Home Assistant).
  async _planActivate(id) {
    try {
      await this._call({ type: "hafs/plan/activate", program_id: id });
      this._cache = {};
      this._toast(this._t("plan_active_set"));
    } catch (err) {
      this._toast(this._t("load_failed", err?.message || err?.code));
    }
    this._show();
  }

  async _view_plans() {
    if (this._edit) return this._editorHtml();
    const t = this._t, f = this._f;
    const d = await this._query("plan");
    const btn = (act, label, v = "") => `<button class="btn small" data-act="${act}"${v ? ` data-v="${esc(v)}"` : ""}>${esc(label)}</button>`;
    const routine = (r) => `<div class="routine"><div class="head"><h4>${esc(r.routine)}</h4>${btn("e-edit-routine", t("edit"), r.id)}</div>
      <ul class="plist">${r.exercises.map((x) => this._planRow(x)).join("")}</ul></div>`;
    const programs = d.programs.map((p) => {
      const days = p.weekdays ? p.weekdays.map((n) => new Date(2024, 0, n).toLocaleDateString(this._hass.language, { weekday: "short" })).join(", ") : t("rotation");
      const next = d.next && d.next.program === p.program ? d.next.routine : null;
      const active = p.active ? ` <span class="tag">${esc(t("plan_active"))}</span>` : "";
      const choose = p.active || !p.routines.length ? "" : btn("plan-activate", t("plan_activate"), p.id);
      return `<section class="card"><div class="head"><h2>${esc(p.program)}${active}</h2><span class="btns">${choose}${btn("e-new-routine", t("new_routine"), p.id)}${btn("e-edit-program", t("edit"), p.id)}</span></div>
        <p class="muted">${esc(days)}${next ? ` – ${esc(t("next_up"))}: ${esc(next)}` : ""}</p>
        <div class="grid cards">${p.routines.map(routine).join("")}</div></section>`;
    }).join("");
    const loose = d.loose.length ? `<section class="card"><h2>${esc(t("loose_routines"))}</h2><div class="grid cards">${d.loose.map(routine).join("")}</div></section>` : "";
    const stepsText = (s) => this._stepsText(s);
    const gyms = d.gyms.length ? d.gyms.map((g) => `<section class="card"><div class="head"><h2>${esc(g.name)}</h2>${btn("e-edit-gym", t("edit"), g.id)}</div>
      <ul class="rows">${g.equipment.map((q) => `<li class="eq">${/^data:image\//.test(q.photo || "") ? `<img class="eqphoto" alt="" src="${esc(q.photo)}">` : ""}<span>${esc(q.name)}${q.out_of_order ? ` <em>${esc(t("out_of_order"))}</em>` : ""}</span>
        <small class="muted">${esc(stepsText(q.steps))}</small></li>`).join("") || `<li class="muted pad">${esc(t("no_equipment"))}</li>`}</ul></section>`).join("") : `<p class="muted">${esc(t("no_gyms"))}</p>`;
    return `<section class="card intro"><p>${esc(t("plans_intro_plan"))}</p><p>${esc(t("plans_intro_day"))}</p></section>
      <div class="actions">${btn("e-new-program", t("new_program"))}${btn("e-new-routine", t("new_routine"))}${btn("plan-import-open", t("plan_import"))}</div>
      ${this._planImport ? this._planImportHtml() : ""}
      ${programs || `<p class="muted">${esc(t("no_plan"))}</p>`}${loose}
      <div class="head"><h2 class="sect">${esc(t("gyms"))}</h2>${btn("e-new-gym", t("new_gym"))}</div><div class="grid cards">${gyms}</div>`;
  }

  // ---- Einstellungen --------------------------------------------------------------------

  async _view_settings() {
    const t = this._t;
    const get = async (key) => { try { return (await this._call({ type: "hafs/pref/get", key })).value || ""; } catch { return ""; } };
    const [phase, hit, drop, hiddenText, restText, countWarm, areas] = await Promise.all([get("phase"), get("hit_fraction"), get("cut_drop_set_first"), get("today_hidden"), get("rest_default"), get("count_warmups"),
      this._call({ type: "hafs/areas" }).then((r) => r.areas).catch(() => "")]);
    const hidden = new Set(hiddenText.split(",").filter(Boolean));
    const rest = restText === "" ? "90" : restText;
    const restList = [...new Set([...REST_DEFAULTS, Number(rest)])].sort((a, b) => a - b);
    const opt = (v, label, cur) => `<option value="${v}"${String(cur) === v ? " selected" : ""}>${esc(label)}</option>`;
    const hitCur = hit === "" ? "1" : String(Number(hit));
    const blocks = TODAY_BLOCKS.map((b) => `<label class="check"><input type="checkbox" data-block="${b}"${hidden.has(b) ? "" : " checked"}> ${esc(t("block_" + b))}</label>`).join("");
    // one column of cards that fold open, like the nutrition settings (which card is open is remembered)
    const card = (key, title, body) => `<details class="card fold" data-fold="${key}"${this._foldOpen(key) ? " open" : ""}><summary>${esc(title)}</summary>${body}</details>`;
    return `<div class="settings">
      ${areas ? card("areas", t("areas_title"), `<p class="hint top">${esc(t("areas_hint"))}</p>
        <select data-areas aria-label="${esc(t("areas_title"))}">${["both", "nutrition", "training"].map((a) => opt(a, t("areas_" + a), areas)).join("")}</select>`) : ""}
      ${card("today", t("today_title"), `<p class="hint top">${esc(t("today_hint"))}</p>${blocks}`)}
      ${card("rest", t("rest_title"), `<p class="hint top">${esc(t("rest_hint"))}</p>
        <select data-pref="rest_default" aria-label="${esc(t("rest_title"))}">${restList.map((n) => opt(String(n), n === 0 ? t("rest_off") : t("rest_default_opt", n), rest)).join("")}</select>`)}
      ${card("warm", t("count_warmups"), `<p class="hint top">${esc(t("count_warmups_hint"))}</p>
        <label class="check"><input type="checkbox" data-pref="count_warmups"${countWarm === "1" ? " checked" : ""}> ${esc(t("count_warmups"))}</label>`)}
      ${card("phase", t("settings_phase"), `<p class="hint top">${esc(t("settings_phase_hint"))}</p>
        <select data-pref="phase" aria-label="${esc(t("settings_phase"))}">${opt("", t("phase_auto_opt"), phase)}${["bulk", "maintain", "cut"].map((p) => opt(p, t("phase_" + p), phase)).join("")}</select>`)}
      ${card("hit", t("hit_fraction"), `<select data-pref="hit_fraction" aria-label="${esc(t("hit_fraction"))}">${opt("1", t("hit_all"), hitCur)}${opt("0.75", t("hit_75"), hitCur)}${opt("0.5", t("hit_50"), hitCur)}</select>
        <label class="check"><input type="checkbox" data-pref="cut_drop_set_first"${drop === "1" ? " checked" : ""}> ${esc(t("cut_drop_set"))}</label>`)}
      ${card("import", t("import_title"), `<p class="hint top">${esc(t("import_hint"))}</p>
        <input id="csv" type="file" accept=".csv,text/csv" aria-label="${esc(t("import_pick"))}">
        <p class="actions"><button class="btn" data-act="import-dry" disabled>${esc(t("import_dry"))}</button>
        <button class="btn primary" data-act="import-run" disabled>${esc(t("import_run"))}</button></p><div id="import-out"></div>`)}
      ${card("export", t("export_title"), `<p><button class="btn" data-act="export">${esc(t("export_json"))}</button></p>`)}
      ${card("move", t("move_title"), `<p class="hint top">${esc(t("move_hint"))}</p>
        <p class="actions"><button class="btn" data-act="legacy-check">${esc(t("legacy_check"))}</button></p><div id="legacy-out"></div>
        <label class="fld" style="margin-top:12px"><span>${esc(t("restore_pick"))}</span><input id="restore" type="file" accept=".json,application/json"></label>
        <div id="restore-out"></div>`)}</div>`;
  }

  // Settings cards: the first is open until the user folds it; afterwards each card keeps its state.
  _foldOpen(key) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(FOLD_KEY) || "{}"); } catch { /* storage blocked */ }
    return key in saved ? !!saved[key] : key === "areas";
  }

  _foldToggle(el) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(FOLD_KEY) || "{}"); } catch { /* storage blocked */ }
    saved[el.dataset.fold] = el.open;
    try { localStorage.setItem(FOLD_KEY, JSON.stringify(saved)); } catch { /* storage blocked */ }
  }

  async _setAreas(el) {
    try {
      const r = await this._call({ type: "hafs/areas", value: el.value });
      this._toast(this._t("saved"));
      this.dispatchEvent(new CustomEvent("hafs-areas", { detail: r.areas }));
    } catch (err) {
      this._toast(this._t("load_failed", err?.message || err?.code));
      this._show();
    }
  }

  // ---- Übernehmen: HAFS integration and HAFS exports ----------------------------------------

  async _legacyCheck() {
    const t = this._t, f = this._f;
    const out = this.shadowRoot.getElementById("legacy-out");
    out.innerHTML = `<p class="muted">${esc(t("loading"))}</p>`;
    try {
      const r = await this._call({ type: "hafs/legacy/preview" });
      if (!r.found || !r.users.length) { out.innerHTML = `<p class="muted">${esc(t("legacy_none"))}</p>`; return; }
      this._legacyUsers = r.users.map((u) => u.user_id);
      const rows = r.users.map((u) => `<li><span class="wmain"><span class="wname">${esc(u.name)}</span>
        <span class="wsub">${esc(t("legacy_row", u.workouts, u.sets, u.first ? f.date(u.first) : "–", u.last ? f.date(u.last) : "–"))}</span>
        ${u.in_app.workouts ? `<span class="wsub err">${esc(t("legacy_in_app", u.in_app.workouts))}</span>` : ""}</span></li>`).join("");
      out.innerHTML = `<p class="hint">${esc(t("legacy_users", r.path))}</p><ul class="rows">${rows}</ul>
        ${r.admin ? "" : `<p class="hint">${esc(t("legacy_only_you"))}</p>`}
        <p class="actions"><button class="btn primary" data-act="legacy-run">${esc(t("legacy_run"))}</button></p>`;
    } catch (err) { out.innerHTML = `<p class="err">${esc(err?.message || err?.code || err)}</p>`; }
  }

  async _legacyRun() {
    const t = this._t;
    const n = (this._legacyUsers || []).length;
    if (!n || !confirm(t("legacy_confirm", n))) return;
    const out = this.shadowRoot.getElementById("legacy-out");
    try {
      const r = await this._call({ type: "hafs/legacy/import" });
      out.innerHTML = `<p class="ok">${esc(t("legacy_done", Object.keys(r.users).length))}</p>`;
      this._cache = {}; this._history = { list: [], more: false };
    } catch (err) { out.innerHTML = `<p class="err">${esc(err?.message || err?.code || err)}</p>`; }
  }

  async _restorePicked(file) {
    const t = this._t, f = this._f;
    const out = this.shadowRoot.getElementById("restore-out");
    this._restoreData = null;
    out.innerHTML = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const r = await this._call({ type: "hafs/restore", data, dry_run: true });
      const s = r.file;
      this._restoreData = data;
      out.innerHTML = `<p class="hint">${esc(t("restore_file", s.workouts, s.sets, s.programs, s.first ? f.date(s.first) : "–", s.last ? f.date(s.last) : "–", r.current.workouts))}</p>
        <p class="actions"><button class="btn primary" data-act="restore-run">${esc(t("restore_run"))}</button></p>`;
    } catch (err) { out.innerHTML = `<p class="err">${esc(err?.message || err?.code || err)}</p>`; }
  }

  async _restoreRun() {
    const t = this._t;
    if (!this._restoreData || !confirm(t("restore_confirm"))) return;
    const out = this.shadowRoot.getElementById("restore-out");
    try {
      await this._call({ type: "hafs/restore", data: this._restoreData, dry_run: false });
      this._restoreData = null;
      out.innerHTML = `<p class="ok">${esc(t("restore_done"))}</p>`;
      this._cache = {}; this._history = { list: [], more: false };
    } catch (err) { out.innerHTML = `<p class="err">${esc(err?.message || err?.code || err)}</p>`; }
  }

  async _import(dry) {
    const t = this._t;
    const out = this.shadowRoot.getElementById("import-out");
    if (!this._csv) return;
    out.innerHTML = `<p class="muted">${esc(t("loading"))}</p>`;
    try {
      const r = await this._call({ type: "hafs/import/gymrun", csv: this._csv, dry_run: dry });
      const s = r.summary || {};
      const rows = [["sum_rows", s.rows], ["sum_workouts", s.workouts], ["sum_sets", s.sets], ["sum_exercises", s.exercises], ["sum_duplicates", s.duplicates],
        ["sum_first", s.first && this._f.date(s.first)], ["sum_last", s.last && this._f.date(s.last)]].filter((x) => x[1] != null && x[1] !== "");
      const warn = (s.warnings || []).length ? `<p class="muted">${esc(t("sum_warnings"))}: ${esc(s.warnings.slice(0, 5).join("; "))}</p>` : "";
      const done = r.added ? `<p class="ok">${esc(t("import_done", r.added.workouts ?? 0, r.added.sets ?? 0))}</p>` : "";
      out.innerHTML = `${done}<dl class="facts compact">${rows.map(([k, v]) => `<div><dt>${esc(t(k))}</dt><dd class="small">${esc(v)}</dd></div>`).join("")}</dl>${warn}`;
      if (!dry) { this._cache = {}; this._history = { list: [], more: false }; }
    } catch (err) {
      out.innerHTML = `<p class="err">${esc(err?.message || err?.code || err)}</p>`;
    }
  }

  // ---- Plan import (JSON from Claude, ChatGPT, a coach; exercises by name) ---------------------------

  _planImportHtml() {
    const t = this._t, p = this._planImport;
    const de = String(this._hass?.language || "").startsWith("de");
    const help = `https://github.com/Schumey/HAFS/blob/main/docs/${de ? "de/training.md#trainingsplan-importieren" : "en/training.md#import-a-training-plan"}`;
    const head = `<section class="card"><div class="head"><h2>${esc(t("plan_import"))}</h2><span class="btns"><a class="btn small" href="${esc(help)}" target="_blank" rel="noopener">${esc(t("help"))}</a>
      <button class="btn small" data-act="plan-import-close">${esc(t("cancel"))}</button></span></div>`;
    if (!p.preview) {
      return `${head}<p class="hint top">${esc(t("plan_import_hint"))}</p>
        <label class="field"><textarea id="plan-import-text" rows="10" spellcheck="false" placeholder='{"name": "…", "days": [{"name": "…", "exercises": [{"name": "…", "sets": 3, "reps": "8-12"}]}]}'>${esc(p.text)}</textarea></label>
        <p class="actions"><button class="btn primary" data-act="plan-import-check">${esc(t("plan_import_check"))}</button></p><div id="plan-import-out"></div></section>`;
    }
    const plan = p.preview.plan, sum = p.preview.summary;
    const days = plan.weekdays.length ? plan.weekdays.map((n) => new Date(2024, 0, n).toLocaleDateString(this._hass.language, { weekday: "short" })).join(", ") : t("rotation");
    const reps = (x) => x.reps_min === x.reps_max ? `${x.sets} × ${x.reps_min}` : `${x.sets} × ${x.reps_min}–${x.reps_max}`;
    const row = (x) => `<li><span>${esc(x.name)}${x.matched === null ? ` <em class="new">${esc(t("plan_import_new_one"))}</em>`
      : x.matched !== x.name ? ` <small class="muted">→ ${esc(x.matched)}</small>` : ""}</span><small class="muted">${esc(reps(x))}</small></li>`;
    return `${head}<p><strong>${esc(plan.name || t("plan_import_default"))}</strong> <span class="muted">– ${esc(days)}</span></p>
      <p class="hint top">${esc(t("plan_import_summary", sum.matched, sum.exercises))}${sum.new.length ? ` ${esc(t("plan_import_new", sum.new.join(", ")))}` : ""}</p>
      <div class="grid cards">${plan.days.map((d) => `<div class="routine"><h4>${esc(d.name)}</h4><ul class="planimp">${d.exercises.map(row).join("")}</ul></div>`).join("")}</div>
      <p class="actions"><button class="btn" data-act="plan-import-open">${esc(t("plan_import_back"))}</button>
      <button class="btn primary" data-act="plan-import-run">${esc(t("plan_import_take"))}</button></p><div id="plan-import-out"></div></section>`;
  }

  async _planImportCall(dry) {
    const t = this._t, p = this._planImport;
    if (!p) return;
    const area = this.shadowRoot.getElementById("plan-import-text");
    if (area) p.text = area.value;
    const out = this.shadowRoot.getElementById("plan-import-out");
    if (out) out.innerHTML = `<p class="muted">${esc(t("loading"))}</p>`;
    try {
      const r = await this._call({ type: "hafs/plan/import", text: p.text, dry_run: dry, fallback_name: t("plan_import_default") });
      if (dry) { p.preview = r; } else { this._planImport = null; this._cache = {}; this._toast(t("plan_import_done")); }
      this._show();
    } catch (err) {
      const box = this.shadowRoot.getElementById("plan-import-out");
      if (box) box.innerHTML = `<p class="err">${esc(t("plan_import_failed", err?.message || err?.code || err))}</p>`;
    }
  }

  async _export() {
    try {
      const data = await this._call({ type: "hafs/export" });
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `hafs-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) { this._toast(this._t("load_failed", err?.message || err?.code)); }
  }
}

const CSS = EDITOR_CSS + SESSION_CSS + `
:host {
  --ink: var(--primary-text-color, #212121); --muted: var(--secondary-text-color, #727272);
  --bg: var(--primary-background-color, #fafafa); --card: var(--ha-card-background, var(--card-background-color, #fff));
  --field: var(--input-fill-color, var(--secondary-background-color, #e5e5e5));
  --line: var(--divider-color, #e0e0e0); --accent: var(--primary-color, #03a9f4);
  --accent-ink: var(--text-primary-color, #fff); --warn: var(--error-color, #db4437); --ok: var(--success-color, #43a047);
  --radius: var(--ha-card-border-radius, 12px); --pill: var(--ha-button-border-radius, 18px);
  display: flex; flex-direction: column; height: calc(100vh - var(--xp-taskbar-height, 0px)); overflow: hidden; background: var(--bg); color: var(--ink);
  font-family: var(--ha-font-family-body, var(--primary-font-family, var(--paper-font-body1_-_font-family, Roboto, Noto, system-ui, sans-serif)));
  font-size: 14px; line-height: 1.4; font-variant-numeric: tabular-nums;
}
/* embedded in the app's page: the page scrolls, the panel only lays out its content */
:host([embedded]) { display: block; height: auto; overflow: visible; background: none; }
:host([embedded]) main { overflow: visible; }
:host([embedded]) .page { padding-left: 0; padding-right: 0; }
* { box-sizing: border-box; }
h1, h2, h3, h4, p, ul, dl, dd { margin: 0; padding: 0; }
/* one app bar with the tabs inside, like MyDietAssistant */
.bar { display: flex; align-items: center; gap: 4px 16px; flex-wrap: wrap; padding: 0 12px; min-height: 56px; flex: none;
  background: var(--app-header-background-color, var(--accent)); color: var(--app-header-text-color, var(--accent-ink)); }
.bar h1 { font-size: 20px; font-weight: 400; margin: 0; }
.tabs { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; }
.tabs button { flex: none; background: none; border: 0; border-bottom: 3px solid transparent; border-radius: 0; box-shadow: none; color: inherit; opacity: .78;
  padding: 17px 12px 14px; font: inherit; font-size: 15px; font-weight: 500; cursor: pointer; white-space: nowrap; }
.tabs button:hover { opacity: 1; } .tabs button[aria-selected=true] { opacity: 1; border-bottom-color: currentColor; }
.tabs button:focus-visible { outline-color: currentColor; outline-offset: -4px; }
button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
main { outline: none; flex: 1; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; }
.page { max-width: 960px; margin: 0 auto; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
.pad { padding: 16px; } .center { text-align: center; } .muted { color: var(--muted); } small { color: var(--muted); font-size: 12.5px; }
.grid { display: grid; gap: 16px; } .grid.one { grid-template-columns: minmax(0, 720px); }
.grouphead { padding: 12px 4px 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); font-weight: 500; }
.rows li.grouphead + li, .rows li.grouphead { border-top: 0; } .filters.one { grid-template-columns: 1fr; margin-bottom: 10px; }
.pextra { display: block; font-weight: 400; margin-top: 1px; } .intro p + p { margin-top: 6px; } .intro { color: var(--muted); }
.grid.two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; }
.grid.cards { grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); align-items: start; }
.col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.card { background: var(--card); border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--line)); border-radius: var(--radius); box-shadow: var(--ha-card-box-shadow, none); padding: 16px; min-width: 0; }
.card h2, .card h3 { font-size: 16px; font-weight: 500; margin-bottom: 10px; }
.card h4 { font-size: 15px; font-weight: 500; margin-bottom: 6px; }
h2.big { font-size: 28px; font-weight: 700; line-height: 1.15; letter-spacing: -0.01em; }
h2.sect { font-size: 18px; font-weight: 600; margin-top: 8px; }
.head { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; justify-content: space-between; margin-bottom: 10px; } .head h2, .head h3 { margin: 0; }
.hint { color: var(--muted); font-size: 13px; margin-top: 10px; }
.kicker { color: var(--accent); font-weight: 600; font-size: 14px; margin-bottom: 2px; }
.done-line { margin: 0 0 12px; font-size: 14px; color: var(--success-color, #43a047); font-weight: 500; }
.hero.board { padding: 20px; border-left: 6px solid var(--accent); }
.plist { list-style: none; margin-top: 14px; } .plist.compact { margin-top: 6px; }
.prow { display: flex; align-items: baseline; gap: 10px; padding: 9px 0; border-top: 1px dashed var(--line); }
.prow:first-child { border-top: 0; }
.pname { flex: 1; min-width: 0; font-weight: 500; } .pnum { font-weight: 700; min-width: 3.4em; text-align: right; } .pnum.w { min-width: 5.4em; color: var(--accent); }
.ss { flex: none; width: 20px; height: 20px; border-radius: 4px; background: var(--accent); color: var(--accent-ink); font-size: 12px; font-weight: 700; display: grid; place-items: center; align-self: center; }
.filters { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .filters select { margin: 0; }
.fld { display: flex; flex-direction: column; gap: 3px; font-size: 13px; color: var(--muted); }
.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
.facts > div { background: var(--field); border-radius: var(--radius); padding: 10px 14px; }
.col > .filters { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .filters select { margin: 0; }
.fld { display: flex; flex-direction: column; gap: 3px; font-size: 13px; color: var(--muted); }
.facts { grid-template-columns: repeat(4, minmax(0, 1fr)); } .facts.compact { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.grid.one.wide { grid-template-columns: minmax(0, 1fr); }
.facts.compact { gap: 8px; } .facts.compact > div { border: 0; background: none; padding: 4px 0; } .facts.compact.trio { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.facts dt { color: var(--muted); font-size: 12px; } .facts dd { font-size: 22px; font-weight: 500; line-height: 1.2; } .facts dd.small { font-size: 16px; font-weight: 500; }
.tip { position: fixed; z-index: 20; pointer-events: none; max-width: 280px; white-space: pre-line; background: var(--ink); color: var(--card); font-size: 12px; line-height: 1.35; padding: 6px 9px; border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
.chart .hit rect { fill: transparent; } .chart .hit .guide { stroke: var(--muted); stroke-dasharray: 3 3; visibility: hidden; } .chart .hit .focus { fill: none; stroke: var(--accent); stroke-width: 2; visibility: hidden; }
.chart .hit:hover .guide, .chart .hit:hover .focus { visibility: visible; } .chart .hit:hover .bar { opacity: .8; }
.chart .hit rect.bar { fill: color-mix(in srgb, var(--ink) 28%, transparent); } .chart .hit rect.bar.now { fill: var(--accent); }
.chart .pt.rec { fill: #e0a100; stroke: #8a6100; } .chart .pt.open { fill: var(--card); stroke: #c0392b; stroke-width: 2.5; }
.chart .band { opacity: .12; } .chart .band.cut { fill: #c0392b; } .chart .band.bulk { fill: #2e86de; } .chart .band.maintain { fill: #27ae60; }
.sw.dot { width: 10px; height: 10px; border-radius: 50%; } .sw.dot.rec { background: #e0a100; } .sw.dot.open { background: none; border: 2px solid #c0392b; box-sizing: border-box; }
.sw.band { opacity: .35; } .sw.band.cut { background: #c0392b; } .sw.band.bulk { background: #2e86de; } .sw.band.maintain { background: #27ae60; }
.badge.open { background: color-mix(in srgb, #c0392b 15%, transparent); color: #c0392b; font-weight: 600; cursor: help; }
.note.open ul { margin: 4px 0 0; padding-left: 18px; }
.extable { width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 6px; } .extable th { text-align: left; color: var(--muted); font-weight: 500; font-size: 12px; padding: 4px 6px; }
.extable td { padding: 6px; border-top: 1px solid var(--line); } .extable .num { text-align: right; white-space: nowrap; } .extable .up { color: #1e8449; } .extable .down { color: #c0392b; }
.heatwrap { overflow-x: auto; } .chart.heat { min-width: 640px; } .chart .hit rect.day { fill: color-mix(in srgb, var(--line) 70%, transparent); }
.chart .hit rect.day.l1 { fill: color-mix(in srgb, var(--accent) 55%, transparent); } .chart .hit rect.day.l2 { fill: var(--accent); }
.chart .hit:hover .day { stroke: var(--ink); stroke-width: 1.5; }
.brow { display: grid; grid-template-columns: minmax(110px, 38%) 1fr auto; gap: 10px; align-items: center; padding: 6px 0; }
.split { height: 12px; border-radius: 6px; background: color-mix(in srgb, var(--accent) 30%, transparent); overflow: hidden; } .split i { display: block; height: 100%; background: var(--accent); }
.split.off i { background: #c0392b; } .split.off { background: color-mix(in srgb, #c0392b 25%, transparent); }
.col { display: flex; flex-direction: column; gap: 16px; } .col > .card { margin: 0; }
.legend { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 13px; color: var(--muted); margin-bottom: 10px; }
.sw { display: inline-block; width: 14px; height: 8px; border-radius: 2px; margin-right: 6px; vertical-align: middle; } .sw.fill { background: var(--accent); } .sw.avg { width: 3px; height: 14px; background: var(--ink); border-radius: 1px; }
.mrow { display: grid; grid-template-columns: minmax(96px, 34%) 1fr auto; align-items: center; gap: 10px; padding: 5px 0; }
.mname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.track { position: relative; height: 12px; background: color-mix(in srgb, var(--line) 60%, transparent); border-radius: 6px; }
.track .fill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--accent); border-radius: 6px; min-width: 2px; }
.track .avg { position: absolute; top: -3px; bottom: -3px; width: 3px; margin-left: -1.5px; background: var(--ink); border-radius: 1px; }
.mnum { font-weight: 700; text-align: right; min-width: 5.2em; } .mnum small { margin-left: 6px; font-weight: 400; }
.rows { list-style: none; } .rows li + li { border-top: 1px solid var(--line); }
.wrow { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; width: 100%; text-align: left; background: none; border: 0; color: inherit; font: inherit; padding: 10px 4px; cursor: pointer; border-radius: 8px; }
.wrow:hover { background: var(--field); }
.wdate { display: flex; flex-direction: column; align-items: center; width: 40px; line-height: 1.1; } .wdate b { font-size: 20px; }
.wmain { display: flex; flex-direction: column; min-width: 0; } .wname { font-weight: 600; } .wname em { color: var(--warn); font-style: normal; font-weight: 400; font-size: 13px; }
.wsub { color: var(--muted); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wmeta { color: var(--muted); font-size: 13px; text-align: right; white-space: pre; }
#exlist .wrow { grid-template-columns: 1fr auto; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; } .chip { background: color-mix(in srgb, var(--accent) 12%, transparent); border-radius: 999px; padding: 3px 12px; font-size: 13px; }
.note { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; }
table.sets { width: 100%; border-collapse: collapse; } .sets td { padding: 6px 4px; border-top: 1px solid var(--line); vertical-align: baseline; } .sets tr:first-child td { border-top: 0; }
.sets .no { color: var(--muted); width: 2em; } .sets .val { font-weight: 700; white-space: nowrap; }
.badge { font-size: 12px; background: var(--field); border-radius: 4px; padding: 1px 6px; margin-right: 6px; } .snote { color: var(--muted); font-size: 13px; }
.tag { background: color-mix(in srgb, var(--accent) 14%, transparent); border-radius: 10px; padding: 0 7px; font-size: 11px; color: var(--ink); font-weight: 400; }
.seg { display: inline-flex; flex-wrap: wrap; gap: 6px; }
.seg button { background: none; color: var(--muted); border: 1px solid var(--line); border-radius: 16px; font: inherit; font-size: 13px; padding: 4px 12px; cursor: pointer; }
.seg button[aria-pressed=true] { background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--ink); border-color: color-mix(in srgb, var(--accent) 45%, transparent); }
a.btn { display: inline-block; text-decoration: none; }
.btn { font: inherit; font-weight: 500; padding: 8px 18px; border-radius: var(--pill); border: 0; cursor: pointer;
  background: var(--wa-color-brand-fill-loud, var(--accent)); color: var(--wa-color-brand-on-loud, var(--accent-ink)); box-shadow: var(--ha-button-box-shadow, none); }
.btn.ghost { background: var(--wa-color-brand-fill-quiet, none); color: var(--wa-color-brand-on-quiet, var(--accent)); padding-left: 10px; padding-right: 10px; }
.btn.danger { background: none; color: var(--warn); }
.btn:disabled { opacity: .45; cursor: default; }
.search, select, input[type=file] { width: 100%; font: inherit; padding: 8px 10px; border-radius: 6px 6px 0 0; border: 0; border-bottom: 2px solid var(--line); background: var(--field); color: var(--ink); margin-bottom: 10px; }
.check { display: flex; gap: 8px; align-items: center; margin-top: 12px; } .actions { display: flex; gap: 8px; margin-top: 4px; }
.sugg { font-size: 22px; } .eq { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; } .eqphoto { width: 40px; height: 40px; object-fit: cover; border-radius: 8px; flex: none; } .eq { align-items: center; } .eq span { flex: 1; } .eq em { color: var(--warn); font-style: normal; font-size: 13px; }
.routine { padding-top: 4px; }
/* side by side the training days need no separator; only when they stack in one column */
.grid.cards { container-type: inline-size; }
@container (max-width: 575px) { .routine + .routine { border-top: 1px solid var(--line); padding-top: 14px; } }
.card > h2 + p.muted { margin: -6px 0 12px; }
.chart { width: 100%; height: auto; display: block; } .chart .gl { stroke: var(--line); stroke-width: 1; } .chart .tick { fill: var(--muted); font-size: 11px; }
.chart .ln { fill: none; stroke: var(--accent); stroke-width: 2.5; stroke-linejoin: round; } .chart .pt { fill: var(--card); stroke: var(--accent); stroke-width: 2; }
.chart .bar { fill: color-mix(in srgb, var(--ink) 28%, transparent); } .chart .bar.now { fill: var(--accent); } .chart .val { fill: var(--ink); font-size: 11px; font-weight: 600; }
.notice { text-align: center; padding: 32px 16px; } .notice .btn { margin-top: 12px; }
.ok { color: var(--ok); font-weight: 600; } .err { color: var(--warn); }
em.new { color: var(--accent); font-style: normal; font-size: 12px; }
.planimp { list-style: none; margin: 6px 0 0; padding: 0; } .planimp li { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 4px 0; border-top: 1px solid var(--line); }
.planimp li small { white-space: nowrap; } .planimp li span small { white-space: normal; display: block; }
#plan-import-text { font-family: ui-monospace, Consolas, monospace; font-size: 12px; }
.toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); background: var(--ink); color: var(--bg); padding: 10px 16px; border-radius: 8px; max-width: 90vw; z-index: 5; }
/* the training half of the logo (design tokens) marks the hero card */
.hero.board { border-left-color: var(--hafs-color-training, var(--accent)); }
/* review on "Today": plain wrapping lines, the rest folds open */
.review { margin: 0 0 0 18px; color: var(--ink); } .review li { padding: 3px 0; overflow-wrap: anywhere; }
details.more > summary { cursor: pointer; color: var(--muted); font-size: 13px; padding: 4px 0; }
/* settings: one column of folding cards like the nutrition settings */
.settings { display: flex; flex-direction: column; gap: 16px; }
details.fold > summary { cursor: pointer; font-size: 16px; font-weight: 500; }
details.fold[open] > summary { margin-bottom: 12px; }
.hint.top { margin: 0 0 8px; }
.settings select { display: block; }

/* Windows 95/98 and XP look of the app's page (attribute skin="win" from app.js; the --w-* colors come from style.css) */
:host([skin=win]) { font-family: inherit; font-size: 12px; --radius: 0; --pill: 0; }
:host([skin=win]) .page, :host([skin=win]) .settings { gap: 10px; }
:host([skin=win]) details.fold > summary { font-size: 13px; font-weight: 700; }
:host([skin=win]) .card, :host([skin=win]) .note { background: var(--w-face); color: var(--w-text); border: 0; border-radius: 0; box-shadow: var(--w-etched); }
:host([skin=win]) .card h2, :host([skin=win]) .card h3 { font-size: 13px; font-weight: 700; }
:host([skin=win]) h2.big { font-size: 20px; letter-spacing: 0; }
:host([skin=win]) .hero.board { border-left: 0; box-shadow: var(--w-etched), inset 4px 0 var(--hafs-color-training, var(--primary-color)); }
:host([skin=win]) .kicker, :host([skin=win]) .pnum.w { color: var(--w-text); }
:host([skin=win]) .facts > div { background: var(--w-field); border-radius: 0; box-shadow: var(--w-sunken); }
:host([skin=win]) .facts.compact > div { background: none; box-shadow: none; }
:host([skin=win]) .btn, :host([skin=win]) .seg button, :host([skin=win]) .ib {
  background: var(--w-face); color: var(--w-text); border: 0; border-radius: 0; box-shadow: var(--w-raised); font-weight: 400; padding: 4px 14px; }
:host([skin=win]) .btn:active, :host([skin=win]) .seg button:active, :host([skin=win]) .seg button[aria-pressed=true] {
  box-shadow: var(--w-sunken); background: var(--w-field); }
:host([skin=win]) .btn.primary { font-weight: 700; outline: 1px solid var(--w-text); outline-offset: -1px; }
:host([skin=win]) .btn.ghost, :host([skin=win]) .btn.linkish, :host([skin=win]) .btn.danger { box-shadow: none; background: none; }
:host([skin=win]) .search, :host([skin=win]) select, :host([skin=win]) input[type=file], :host([skin=win]) .field input,
:host([skin=win]) .field select, :host([skin=win]) .field textarea, :host([skin=win]) .efields input.num, :host([skin=win]) .efields select,
:host([skin=win]) .eqgrid input[type=text], :host([skin=win]) .eqgrid select, :host([skin=win]) .erow input[type=text] {
  background: var(--w-field); color: var(--w-text); border: 0; border-radius: 0; box-shadow: var(--w-sunken); }
:host([skin=win]) .track { border-radius: 0; background: var(--w-field); box-shadow: var(--w-sunken); }
:host([skin=win]) .track .fill { border-radius: 0; background: var(--w-title); }
:host([skin=win]) .sw.fill, :host([skin=win]) .ss { background: var(--primary-color); } :host([skin=win]) .chart .bar.now { fill: var(--primary-color); }
:host([skin=win]) .chart .ln, :host([skin=win]) .chart .pt { stroke: var(--primary-color); }
:host([skin=win]) .chip, :host([skin=win]) .tag, :host([skin=win]) .badge { border-radius: 0; background: var(--w-field); box-shadow: var(--w-sunken); }
:host([skin=win]) .wrow { border-radius: 0; } :host([skin=win]) .wrow:hover { background: var(--w-title); color: #fff; }
:host([skin=win]) .wrow:hover .wsub, :host([skin=win]) .wrow:hover .wmeta, :host([skin=win]) .wrow:hover small { color: #fff; }
:host([skin=win]) .picker { border-radius: 0; border: 0; box-shadow: var(--w-sunken); background: var(--w-field); }
:host([skin=win]) .toast, :host([skin=win]) .tip { border-radius: 0; background: #ffffe1; color: #000; box-shadow: 1px 1px 0 #000; border: 1px solid #000; }
:host([skin=win]) .split, :host([skin=win]) .badge.open { border-radius: 0; }
:host([skin=win]) .chart .hit rect.bar.now, :host([skin=win]) .chart .hit rect.day.l2 { fill: var(--primary-color); }

@media (max-width: 760px) {
  .grid.two { grid-template-columns: minmax(0, 1fr); } .page { padding: 12px; gap: 12px; }
  .facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  h2.big { font-size: 24px; } .wmeta { display: none; } .mrow { grid-template-columns: minmax(84px, 38%) 1fr auto; }
}
`;

installEditor(HafsPanel, { edit, esc });
installSession(HafsPanel, { edit, esc });
customElements.define("hafs-panel", HafsPanel);
