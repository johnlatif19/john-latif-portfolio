/* ============================================================
   intro.js — the tiled "JL" opening.

   A wall of small tiles, two letters built out of the same tiles
   that fly in and snap together, a beat of drift, then they
   break toward the camera and the frame goes white into the hero.

   Rules it keeps:
     - plays once per session (sessionStorage)
     - never traps you: skip button, Esc/Enter, 5s hard cap
     - prefers-reduced-motion: skipped completely
     - no WebGL: falls back to the plain JL mark
     - it owns its own renderer and disposes of it
   ============================================================ */

import * as THREE from "three";

const KEY = "jl-intro";
const TOTAL = 4.05;          // seconds until the white-out
const CAP = 5000;            // ms, absolute

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function introWanted() {
  try {
    if (sessionStorage.getItem(KEY)) return false;
  } catch (e) {
    return false;
  }
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function markPlayed() {
  try { sessionStorage.setItem(KEY, "1"); } catch (e) { /* private mode: fine */ }
}

/* Draw the letters big, then read them back as a grid of on/off cells.
   Big canvas first, so the cell grid is a clean average, not a jag of pixels. */
const FONT = (s) => `900 ${s}px "Arial Black","Helvetica Neue",Impact,"DejaVu Sans",sans-serif`;

/* the same fitting for the cell grid and for the glow, so they line up */
function fitFont(x, W, H, text) {
  let size = H * 0.98;
  x.font = FONT(size);
  const w = x.measureText(text).width;
  const maxW = W * 0.9;
  if (w > maxW) {
    size *= maxW / w;
    x.font = FONT(size);
  }
  return size;
}

function letterGrid(text, cols, rows) {
  const W = cols * 20, H = rows * 20;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  const size = fitFont(x, W, H, text);
  if ("letterSpacing" in x) x.letterSpacing = Math.round(size * 0.05) + "px";
  x.fillText(text, W / 2, H / 2 + H * 0.015);
  /* then outline it: the outline is what makes the strokes read as solid
     blocks instead of a thin panel */
  x.lineJoin = "round";
  x.lineCap = "round";
  x.strokeStyle = "#fff";
  x.lineWidth = size * 0.1;
  x.strokeText(text, W / 2, H / 2 + H * 0.015);

  const data = x.getImageData(0, 0, W, H).data;
  const g = [];
  for (let j = 0; j < rows; j++) {
    const row = [];
    for (let i = 0; i < cols; i++) {
      let sum = 0;
      for (let y = 0; y < 20; y++) {
        for (let xx = 0; xx < 20; xx++) {
          sum += data[(((j * 20 + y) * W) + (i * 20 + xx)) * 4 + 3];
        }
      }
      row.push(sum / (20 * 20 * 255) > 0.42 ? 1 : 0);
    }
    g.push(row);
  }

  return g;
}

export function playIntro(done) {
  const loader = document.getElementById("loader");
  const canvas = document.getElementById("introCanvas");
  const skipBtn = document.getElementById("introSkip");
  const flash = document.getElementById("introFlash");
  if (!loader || !canvas || !flash) { markPlayed(); done(); return; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (e) {
    /* no WebGL: leave the plain JL mark exactly as it was */
    markPlayed();
    done();
    return;
  }

  const mobile = window.innerWidth < 760;
  const dprCap = mobile ? 1.5 : 1.7;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  loader.classList.add("is-3d");
  if (skipBtn) skipBtn.tabIndex = 0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08080a);
  scene.fog = new THREE.Fog(0x08080a, 9, 20);

  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
  const camBase = new THREE.Vector3(mobile ? -0.55 : -0.95, mobile ? -0.32 : -0.58, 6.6);
  camera.position.copy(camBase);
  camera.lookAt(0, 0, 0);

  /* ---------- light ---------- */
  scene.add(new THREE.HemisphereLight(0x9fb4d4, 0x06060a, 0.7));
  const key = new THREE.DirectionalLight(0xe8eefc, 1.35);
  key.position.set(-3.2, 3.4, 4.2);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xbfd0ea, 0.3);
  fill.position.set(2.4, -1.6, 2.2);
  scene.add(fill);

  /* ---------- letters first: measured, centred, then fitted to this screen ---------- */
  const cols = mobile ? 42 : 76;
  const rows = Math.round(cols / 2);
  const grid = letterGrid("JL", cols, rows);

  /* the real bounds of the drawn letters, so the monogram is centred on its
     own box and sized from it, not from the whole grid */
  let minI = cols, maxI = -1, minJ = rows, maxJ = -1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (!grid[j][i]) continue;
      if (i < minI) minI = i;
      if (i > maxI) maxI = i;
      if (j < minJ) minJ = j;
      if (j > maxJ) maxJ = j;
    }
  }
  const bw = maxI - minI + 1;
  const bh = maxJ - minJ + 1;
  const cxi = (minI + maxI + 1) / 2;
  const cyj = (minJ + maxJ + 1) / 2;

  const halfH = Math.tan((38 / 2) * Math.PI / 180) * camBase.z;
  const visW = 2 * halfH * (window.innerWidth / window.innerHeight);
  const visH = 2 * halfH;
  /* portrait gets a wider, shorter fit so the whole monogram clears the edges
     with margin on every side; landscape sits at ~64% of the width */
  const portrait = window.innerWidth / window.innerHeight < 0.85;
  const fitW = portrait ? 0.74 : 0.96;
  const fitH = portrait ? 0.46 : 0.76;
  const cell = Math.min((visW * fitW) / bw, (visH * fitH) / bh);
  const depth = cell * 2.0;

  /* ---------- the wall behind: same tiles, same grout, bigger than the frame ---------- */
  const wallCell = cell * 2.2;
  const wallGeo = new THREE.BoxGeometry(wallCell * 0.94, wallCell * 0.94, 0.06);
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const wallCols = Math.ceil((visW * 2.3) / wallCell);
  const wallRows = Math.ceil((visH * 2.0) / wallCell);
  const wall = new THREE.InstancedMesh(wallGeo, wallMat, wallCols * wallRows);
  wall.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const tmpM = new THREE.Matrix4();
  const tmpC = new THREE.Color();
  let wi = 0;
  for (let j = 0; j < wallRows; j++) {
    for (let i = 0; i < wallCols; i++) {
      tmpM.makeTranslation(
        (i - wallCols / 2) * wallCell,
        (wallRows / 2 - j) * wallCell,
        -0.95
      );
      wall.setMatrixAt(wi, tmpM);
      const v = 0.05 + Math.random() * 0.045;
      tmpC.setRGB(v * 0.84, v * 0.94, v * 1.34);
      wall.setColorAt(wi, tmpC);
      wi++;
    }
  }
  wall.instanceColor.needsUpdate = true;
  scene.add(wall);

  const cells = [];
  const rimBars = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (!grid[j][i]) continue;
      const x = (i - cxi) * cell;
      const y = (cyj - j) * cell;
      cells.push({ x, y });
      /* an edge bar wherever the block turns a corner: lower and right faces */
      if (j === rows - 1 || !grid[j + 1][i]) rimBars.push({ x, y: y - cell * 0.44, w: cell * 0.82, h: cell * 0.1 });
      if (i === cols - 1 || !grid[j][i + 1]) rimBars.push({ x: x + cell * 0.44, y, w: cell * 0.1, h: cell * 0.82 });
    }
  }
  const N = cells.length;

  const tileGeo = new THREE.BoxGeometry(cell * 0.9, cell * 0.9, depth);
  const tileMat = new THREE.MeshStandardMaterial({ color: 0xf7f4ec, roughness: 0.55, metalness: 0.03 });
  const tiles = new THREE.InstancedMesh(tileGeo, tileMat, N);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false
  });
  const shadows = new THREE.InstancedMesh(tileGeo, shadowMat, N);
  shadows.position.set(0.11, -0.17, -0.1);

  [tiles, shadows].forEach((m) => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); });

  /* the accent rim: thin ember lines on the block's lower and right edges,
     crisp and following the tile edges, never a blur */
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xff5c2b, toneMapped: false, transparent: true, opacity: 0 });
  const rims = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), rimMat, rimBars.length);
  rimBars.forEach((b, k) => {
    tmpM.makeScale(b.w, b.h, 0.03);
    tmpM.setPosition(b.x, b.y, depth / 2 + 0.02);
    rims.setMatrixAt(k, tmpM);
  });
  scene.add(rims);

  const start = [];
  const spin = [];
  const delay = [];
  const dir = [];
  const q = new THREE.Quaternion();
  const eul = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  /* scatter is measured in letter-blocks, so a phone and a laptop get
     the same look instead of huge cubes on a narrow screen */
  const blockW = cols * cell;
  const blockH = rows * cell;
  for (let i = 0; i < N; i++) {
    const c = cells[i];
    const a = Math.random() * Math.PI * 2;
    const r = (0.4 + Math.random() * 0.95) * blockW;
    start.push(new THREE.Vector3(
      c.x + Math.cos(a) * r,
      c.y + (Math.random() * 1.0 - 0.28) * blockH,
      (0.25 + Math.random() * 1.05) * blockW
    ));
    spin.push(new THREE.Vector3(
      (Math.random() - 0.5) * 7,
      (Math.random() - 0.5) * 7,
      (Math.random() - 0.5) * 7
    ));
    /* a few laggards stay loose while the rest lands */
    delay.push(Math.random() < 0.08 ? 0.9 + Math.random() * 0.25 : Math.random() * 0.75);
    dir.push(new THREE.Vector3(
      (Math.random() - 0.5) * 1.6,
      (Math.random() - 0.35) * 1.6,
      1.2 + Math.random() * 2.2
    ));
  }

  const place = (i, x, y, z, s, rx, ry, rz) => {
    eul.set(rx, ry, rz);
    q.setFromEuler(eul);
    pos.set(x, y, z);
    scl.setScalar(s);
    tmpM.compose(pos, q, scl);
    tiles.setMatrixAt(i, tmpM);
    shadows.setMatrixAt(i, tmpM);
  };

  let assembled = false;
  const t0 = performance.now();

  const frame = () => {
    const t = (performance.now() - t0) / 1000;

    if (!assembled) {
      for (let i = 0; i < N; i++) {
        const c = cells[i];
        const p = clamp01((t - 0.10 - delay[i] * 0.95) / 0.78);
        const e = easeOut(p);
        const s = start[i];
        const jitter = p >= 1 ? 0 : Math.sin(t * 3 + i) * 0.02 * (1 - e);
        place(
          i,
          s.x + (c.x - s.x) * e + jitter,
          s.y + (c.y - s.y) * e + jitter,
          s.z + (0 - s.z) * e,
          0.35 + 0.65 * e,
          spin[i].x * (1 - e), spin[i].y * (1 - e), spin[i].z * (1 - e)
        );
      }
      tiles.instanceMatrix.needsUpdate = true;
      shadows.instanceMatrix.needsUpdate = true;
      if (t > 2.0) assembled = true;
    }

    /* the break: everything leaves toward the camera */
    if (t > 3.05) {
      const k = (t - 3.05) / 0.95;
      const e = k * k;
      for (let i = 0; i < N; i++) {
        const c = cells[i];
        const d = dir[i];
        place(
          i,
          c.x + d.x * e * 7,
          c.y + d.y * e * 7,
          d.z * e * 7,
          Math.max(0.05, 1 - 0.55 * k),
          k * d.x * 2.2, k * d.y * 2.2, k * d.z * 1.4
        );
      }
      tiles.instanceMatrix.needsUpdate = true;
      shadows.instanceMatrix.needsUpdate = true;
    }

    /* the rim lights up only once the blocks have landed */
    rimMat.opacity = t < 3.05 ? clamp01((t - 1.35) / 0.5) : 1;

    /* slow drift so the wall parallaxes */
    const drift = t < 3.05 ? Math.min(1, t / 1.6) : 1;
    camera.position.set(
      camBase.x + Math.sin(t * 0.55) * 0.09 * drift,
      camBase.y + Math.sin(t * 0.38 + 1.2) * 0.06 * drift,
      camBase.z
    );
    camera.lookAt(0, 0, 0);

    if (t > 3.5) {
      flash.style.opacity = String(clamp01((t - 3.5) / 0.5));
    }

    renderer.render(scene, camera);

    if (t >= TOTAL) { finish(true); return; }
    raf = requestAnimationFrame(frame);
  };

  /* ---------- teardown ---------- */
  let raf = 0;
  let finished = false;
  const capTimer = setTimeout(() => finish(true), CAP);

  function dispose() {
    loader.classList.remove("is-3d");
    if (skipBtn) skipBtn.tabIndex = -1;
    cancelAnimationFrame(raf);
    clearTimeout(capTimer);
    window.removeEventListener("keydown", onKey);
    if (skipBtn) skipBtn.removeEventListener("click", onSkip);
    window.removeEventListener("resize", onResize);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    renderer.dispose();
  }

  function finish(whiteOut) {
    if (finished) return;
    finished = true;
    markPlayed();
    flash.style.opacity = whiteOut ? "1" : "0";
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey);
    if (skipBtn) skipBtn.removeEventListener("click", onSkip);
    window.removeEventListener("resize", onResize);
    clearTimeout(capTimer);
    /* the loader (now white, or dark on a skip) fades out over its own
       transition and hands the page to the hero */
    done();
    setTimeout(dispose, 1200);
  }

  function onSkip(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    finish(false);
  }
  function onKey(e) {
    if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      finish(false);
    }
  }
  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  if (skipBtn) skipBtn.addEventListener("click", onSkip);
  window.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize);

  raf = requestAnimationFrame(frame);
}
