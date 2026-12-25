/* ============================================================
   main.js — page wiring: content, language, scroll, reveal.
   The 3D lives in scene.js. You should not need to edit this file.
   ============================================================ */

import { CONTENT, UI } from "./content.js";
import { createStage } from "./scene.js";
import { introWanted, playIntro } from "./intro.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------
   1. content → DOM
   ------------------------------------------------------------ */

function buildContent() {
  /* stack */
  const stackList = $("#stackList");
  stackList.innerHTML = CONTENT.stack.map((group, i) => `
    <li class="stack-row reveal">
      <span class="idx">${String(i + 1).padStart(2, "0")}</span>
      <span class="name">${escapeHtml(group.name)}</span>
      <span class="tags">${group.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</span>
    </li>`).join("");

  /* projects are rendered by renderProjects() so they follow the language */
  renderProjects();
  /* socials */
  $("#socials").innerHTML = CONTENT.socials.map((s) =>
    `<li><a href="${s.href}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label)}</a></li>`
  ).join("");

  /* whatsapp — the href is used exactly as written in content.js */
  const mail = $("#mailLink");
  const wa = CONTENT.whatsapp || "";
  mail.href = wa;
  /* the words on the link are the name, not the URL: the link still opens the
     exact string above */
  $("#mailText").textContent = CONTENT.whatsappLabel || "John Latif";

  /* year */
  $("#year").textContent = String(new Date().getFullYear());

  /* swatches from the content object */
  const swatches = $("#swatches");
  const palette = CONTENT.hoodie?.palette || ["#e8e2d4"];
  const current = (CONTENT.hoodie?.color || palette[0]).toLowerCase();
  swatches.innerHTML =
    palette.map((c) => `
      <button type="button" class="swatch${c.toLowerCase() === current ? " is-active" : ""}"
        data-color="${c}" style="--c:${c}" aria-label="${c}"></button>`).join("") +
    `<label class="swatch swatch-custom" aria-label="Custom color">
       <input type="color" id="colorInput" value="${current}">
     </label>`;
}

/* projects are rebuilt whenever the language changes, so each card can show
   its Arabic title and description when the page is in Arabic */
let renderedLang = null;

function renderProjects() {
  if (lang === renderedLang) return;
  renderedLang = lang;

  const projects = $("#projects");
  if (!projects) return;

  const ar = lang === "ar";

  projects.innerHTML = CONTENT.projects.map((p, i) => {
    const link = p.link && p.link !== "#" ? p.link : "#";
    const external = /^https?:/i.test(link);
    const title = (ar && p.titleAr) || p.title || "";
    const description = (ar && p.descriptionAr) || p.description || "";
    return `
    <article class="card reveal${p.placeholder ? " is-placeholder" : ""}">
      <div class="card-top">
        <span class="card-idx">${String(i + 1).padStart(2, "0")} / ${String(CONTENT.projects.length).padStart(2, "0")}</span>
        <span class="card-year">${escapeHtml(p.year || "")}</span>
      </div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(description)}</p>
      <div class="card-foot">
        <span class="card-tags">${(p.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</span>
        <a class="card-go" href="${link}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>View</a>
      </div>
    </article>`;
  }).join("");

  /* cards rebuilt after the first paint are already on screen: show them */
  projects.querySelectorAll(".card").forEach((c) => c.classList.add("is-in"));

  /* the "swap these placeholders" note disappears once real projects are in */
  const note = document.querySelector('.note[data-i18n="work.note"]');
  if (note) note.hidden = !CONTENT.projects.some((p) => p.placeholder);
}

function escapeHtml(s = "") {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

/* ------------------------------------------------------------
   2. language (EN / AR)
   ------------------------------------------------------------ */

let lang = "en";
try { lang = localStorage.getItem("jl-lang") || "en"; } catch { lang = "en"; }

function applyLang(next) {
  lang = next === "ar" ? "ar" : "en";
  const dict = UI[lang] || UI.en;
  const fallback = UI.en;

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

  $$("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    const value = dict[key] ?? fallback[key];
    if (typeof value === "string") el.textContent = value;
  });

  const btn = $("#lang");
  if (btn) btn.innerHTML = `<span>${lang === "ar" ? "EN" : "AR"}</span>`;

  renderProjects();
  try { localStorage.setItem("jl-lang", lang); } catch { /* private mode */ }
}

/* ------------------------------------------------------------
   3. the 3D stage + scroll
   ------------------------------------------------------------ */

const stageSections = $$("[data-stage]");
let stage = null;

function measure() {
  const vh = window.innerHeight;
  const out = { active: null, hero: 0, hoodie: 0, laptop: 0 };

  for (const el of stageSections) {
    const r = el.getBoundingClientRect();
    const span = Math.max(1, r.height - vh);
    const p = clamp01(-r.top / span);
    const name = el.dataset.stage;
    out[name] = p;

    const covering = r.top <= 1 && r.bottom >= vh - 1;
    if (covering) out.active = name;
  }

  /* page-level state for the copy blocks */
  const hero = stageSections.find((s) => s.dataset.stage === "hero");
  const hr = hero.getBoundingClientRect();
  const heroP = out.hero;

  const heroCopy = $("#heroCopy");
  const burnCopy = $("#burnCopy");
  const revealCopy = $("#revealCopy");
  const cue = $("#scrollCue");

  heroCopy.classList.toggle("is-out", heroP > 0.2);
  burnCopy.classList.toggle("is-in", heroP > 0.24 && heroP < 0.62);
  revealCopy.classList.toggle("is-in", heroP > 0.68);
  cue.classList.toggle("is-out", heroP > 0.02);

  /* panels */
  $(".stage-hoodie .panel")?.classList.toggle("is-in", out.hoodie > 0.12);
  $(".stage-laptop .panel")?.classList.toggle("is-in", out.laptop > 0.08);

  /* past the last stage? stop drawing the 3D entirely */
  const pastStages = hr.bottom < 0 && $$("[data-stage]").every((s) => s.getBoundingClientRect().bottom < 0);
  document.body.classList.toggle("scene-off", pastStages);

  return out;
}

function updateScroll() {
  const state = measure();
  if (stage) stage.setState(state);

  /* rail */
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const pct = max > 0 ? clamp01(window.scrollY / max) : 0;
  const fill = $("#railFill");
  if (fill) fill.style.height = `${(pct * 100).toFixed(1)}%`;

  const label = $("#railLabel");
  if (label) {
    const current = state.active
      ? stageSections.find((s) => s.dataset.stage === state.active)
      : nearestBlock();
    const name = current?.dataset.label || "Intro";
    const index = String(
      ["Intro", "Hoodie", "Screen", "About", "Stack", "Work", "Contact"].indexOf(name) + 1
    ).padStart(2, "0");
    label.textContent = `${index} — ${name}`;
  }

  document.body.classList.toggle("scrolled", window.scrollY > 40);
}

function nearestBlock() {
  const vh = window.innerHeight;
  let best = null;
  let bestD = Infinity;
  for (const el of $$("[data-label]")) {
    const r = el.getBoundingClientRect();
    const d = Math.abs(r.top);
    if (r.top < vh * 0.6 && d < bestD) { bestD = d; best = el; }
  }
  return best;
}

/* ------------------------------------------------------------
   4. reveal on scroll
   ------------------------------------------------------------ */

function setupReveal() {
  const items = $$(".reveal, .about-left, .about-right, .block-head, .contact-title, .mail, .contact-foot");
  items.forEach((el, i) => {
    if (!el.classList.contains("reveal")) el.classList.add("reveal");
    if (i % 4 === 1) el.classList.add("reveal-d1");
    if (i % 4 === 2) el.classList.add("reveal-d2");
    if (i % 4 === 3) el.classList.add("reveal-d3");
  });

  if (reducedMotion || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-in"));
    return;
  }

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add("is-in");
        io.unobserve(e.target);
      }
    }
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

  items.forEach((el) => io.observe(el));
}

/* ------------------------------------------------------------
   5. hoodie colour + drag
   ------------------------------------------------------------ */

function setupHoodie() {
  const wrap = $("#swatches");
  if (!wrap) return;

  wrap.addEventListener("click", (e) => {
    const btn = e.target.closest(".swatch[data-color]");
    if (!btn) return;
    const hex = btn.dataset.color;
    stage?.setHoodieColor(hex);
    $$(".swatch", wrap).forEach((s) => s.classList.toggle("is-active", s === btn));
    const input = $("#colorInput");
    if (input) input.value = hex;
  });

  const input = $("#colorInput");
  input?.addEventListener("input", (e) => {
    const hex = e.target.value;
    stage?.setHoodieColor(hex);
    $$(".swatch", wrap).forEach((s) => s.classList.remove("is-active"));
    e.target.closest(".swatch")?.classList.add("is-active");
  });

  /* drag to spin */
  const canvas = $("#scene");
  if (!canvas) return;

  canvas.addEventListener("pointerdown", (e) => {
    if (!stage?.onHoodie()) return;
    document.body.classList.add("scene-drag");
    stage.startDrag(e.clientX, e.clientY);
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (stage?.isDragging()) stage.moveDrag(e.clientX, e.clientY);
  });
  const end = () => {
    document.body.classList.remove("scene-drag");
    stage?.endDrag();
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  window.addEventListener("pointerup", end);
}

/* ------------------------------------------------------------
   6. boot
   ------------------------------------------------------------ */

function boot() {
  buildContent();
  applyLang(lang);
  setupReveal();
  setupHoodie();

  $("#lang")?.addEventListener("click", () => applyLang(lang === "ar" ? "en" : "ar"));

  const canvas = $("#scene");
  try {
    stage = createStage(canvas, {
      isMobile: window.innerWidth < 900,
      reducedMotion,
      onPhotoError: () => console.warn("Hero photo failed to load — showing the robot instead.")
    });
    stage.start();
  } catch (err) {
    console.warn("3D unavailable:", err);
    document.body.classList.add("scene-off");
  }

  updateScroll();

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateScroll(); ticking = false; });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    updateScroll();
    stage?.refresh();
  });

  window.addEventListener("pointermove", (e) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    stage?.setPointer(nx, ny);
  }, { passive: true });

  /* a finger down is also a position: without this a tap would not open the
     reveal until the finger moved */
  window.addEventListener("pointerdown", (e) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    stage?.setPointer(nx, ny);
  }, { passive: true });

  /* touch: the reveal follows the finger and closes when it lifts */
  const lift = (e) => { if (e.pointerType && e.pointerType !== "mouse") stage?.setPointerActive(false); };
  window.addEventListener("pointerup", lift);
  window.addEventListener("pointercancel", lift);

  /* hide the loader once the first frame is up. If the tiled intro is due, it
     owns the screen first and calls this when it is done. */
  let readyStarted = false;
  let readyDone = false;
  const finishReady = () => {
    if (readyDone) return;
    readyDone = true;
    document.body.classList.add("ready");
    updateScroll();
  };
  const ready = () => {
    if (readyStarted) return;
    readyStarted = true;
    if (introWanted()) {
      try {
        playIntro(finishReady);
      } catch (e) {
        finishReady();
      }
      /* the intro caps itself; this is the belt to its braces */
      setTimeout(finishReady, 5200);
    } else {
      finishReady();
    }
  };
  if (document.readyState === "complete") setTimeout(ready, 220);
  else window.addEventListener("load", () => setTimeout(ready, 220));
  setTimeout(ready, 2600); // never leave the loader stuck
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
