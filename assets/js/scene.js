/* ============================================================
   scene.js — the 3D stage behind the page.
   One renderer, one camera, four objects that take turns:
     robot (burns) → photo (or a second robot) → hoodie → laptop
   ============================================================ */

import * as THREE from "three";
import {
  buildRobot, buildHoodie, buildLaptop, makeShadowTexture, makeShadowPlane
} from "./geometry.js";
import { CONTENT } from "./content.js";

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

/* ------------------------------------------------------------
   burn shader: patch a standard material so it dissolves upward
   ------------------------------------------------------------ */

function applyBurn(mat, uniforms) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBurn = uniforms.uBurn;
    shader.uniforms.uYMin = uniforms.uYMin;
    shader.uniforms.uYMax = uniforms.uYMax;
    shader.uniforms.uHover = uniforms.uHover;
    shader.uniforms.uRes = uniforms.uRes;
    shader.uniforms.uHoverAmt = uniforms.uHoverAmt;
    shader.uniforms.uHoverR = uniforms.uHoverR;
    shader.uniforms.uAspect = uniforms.uAspect;
    shader.uniforms.uHasPhoto = uniforms.uHasPhoto;

    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      );

    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uBurn;
        uniform float uYMin;
        uniform float uYMax;
        uniform vec2 uHover;
        uniform vec2 uRes;
        uniform float uHoverAmt;
        uniform float uHoverR;
        uniform float uAspect;
        uniform float uHasPhoto;
        varying vec3 vWPos;
        float bh(vec3 p){
          p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float bn(vec3 p){
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(bh(i + vec3(0,0,0)), bh(i + vec3(1,0,0)), f.x),
                mix(bh(i + vec3(0,1,0)), bh(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(bh(i + vec3(0,0,1)), bh(i + vec3(1,0,1)), f.x),
                mix(bh(i + vec3(0,1,1)), bh(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`)
      .replace("#include <tonemapping_fragment>", `
        float burnY = clamp((vWPos.y - uYMin) / max(0.001, uYMax - uYMin), 0.0, 1.0);
        float field = burnY * 0.74 + (bn(vWPos * 7.0) * 0.62 + bn(vWPos * 19.0) * 0.38) * 0.26;
        float front = uBurn * 1.36 - 0.16;
        if (field < front) discard;
        float ember = smoothstep(0.10, 0.0, field - front);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.7, 0.44, 0.07), ember * 0.95);

        /* hover reveal: cut a real hole through the shell over the pointer.
           The photo plane behind the robot shows through it, so whatever the
           hole lands on is a correctly oriented patch of the photo at its own
           natural scale. A thin ember lip sits on the hole's edge only. */
        if (uHoverAmt > 0.002 && uHasPhoto > 0.5) {
          vec2 sp = gl_FragCoord.xy / uRes * 2.0 - 1.0;
          vec2 hv = (sp - uHover) * vec2(uAspect, 1.0);
          float hd = length(hv);
          float r = uHoverR;
          if (r > 0.004) {
            if (hd < r * 0.93) discard;
            float lip = 1.0 - smoothstep(r * 0.93, r, hd);
            gl_FragColor.rgb += vec3(1.85, 0.50, 0.10) * lip * uHoverAmt * 2.0;
          }
        }
        #include <tonemapping_fragment>`);
  };
  mat.needsUpdate = true;
}

/* ------------------------------------------------------------
   photo texture: cover-cropped, rounded, vignetted
   ------------------------------------------------------------ */

function makePhotoTexture(img, w = 0.8) {
  const W = 760, H = Math.round(W / w);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");

  const ir = img.width / img.height;
  const cr = W / H;
  let sw, sh, sx, sy;
  if (ir > cr) { sh = img.height; sw = sh * cr; sx = (img.width - sw) / 2; sy = 0; }
  else { sw = img.width; sh = sw / cr; sx = 0; sy = (img.height - sh) * 0.22; }

  const r = 26;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(W, 0, W, H, r);
  ctx.arcTo(W, H, 0, H, r);
  ctx.arcTo(0, H, 0, 0, r);
  ctx.arcTo(0, 0, W, 0, r);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);

  ctx.restore();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeCardTexture() {
  const W = 760, H = 950, r = 30;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(W, 0, W, H, r);
  ctx.arcTo(W, H, 0, H, r);
  ctx.arcTo(0, H, 0, 0, r);
  ctx.arcTo(0, 0, W, 0, r);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#f7f4ee");
  g.addColorStop(1, "#d9d4c8");
  ctx.fillStyle = g;
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,120,50,0.55)");
  g.addColorStop(0.4, "rgba(255,92,43,0.18)");
  g.addColorStop(1, "rgba(255,92,43,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------
   environment: a tiny gradient HDR-ish map so metal has something
   to reflect. Generated, not downloaded.
   ------------------------------------------------------------ */

function makeEnvTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#20242c");
  g.addColorStop(0.5, "#0d0f13");
  g.addColorStop(1, "#050507");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  const warm = ctx.createRadialGradient(150, 60, 0, 150, 60, 200);
  warm.addColorStop(0, "rgba(255,214,170,0.95)");
  warm.addColorStop(1, "rgba(255,214,170,0)");
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, 512, 256);

  const cool = ctx.createRadialGradient(400, 150, 0, 400, 150, 190);
  cool.addColorStop(0, "rgba(120,160,255,0.6)");
  cool.addColorStop(1, "rgba(120,160,255,0)");
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, 512, 256);

  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------
   the stage
   ------------------------------------------------------------ */

export function createStage(canvas, opts = {}) {
  const reduced = !!opts.reducedMotion;
  let isMobile = !!opts.isMobile;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setClearColor(0x08080a, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  let dprCap = isMobile ? 1.25 : 1.6;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 0.08, 3.4);

  /* lights */
  const key = new THREE.DirectionalLight(0xffe6d0, 3.4);
  key.position.set(2.4, 3.0, 2.8);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x9bb4ff, 1.5);
  fill.position.set(-3.0, 0.8, 1.4);
  scene.add(fill);

  /* cool rim from behind separates the silhouette from the page */
  const rim = new THREE.DirectionalLight(0xbfd4ff, 2.6);
  rim.position.set(-1.2, 1.6, -3.0);
  scene.add(rim);

  const warmBack = new THREE.PointLight(0xff6a2a, 4.0, 14, 2);
  warmBack.position.set(1.4, 0.4, -2.6);
  scene.add(warmBack);

  scene.add(new THREE.AmbientLight(0x353b47, 0.85));

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = makeEnvTexture();
  const envMap = pmrem.fromEquirectangular(envTex).texture;
  scene.environment = envMap;
  envTex.dispose();
  pmrem.dispose();

  /* ---------- robot that burns ---------- */
  const robotRoot = new THREE.Group();
  scene.add(robotRoot);

  const shellRobot = buildRobot();
  const coreRobot = buildRobot({
    shellColor: 0x8f949c, metalness: 0.6, roughness: 0.34,
    glowColor: 0xffb27a, jointColor: 0x14161a
  });
  coreRobot.group.visible = false;
  robotRoot.add(shellRobot.group, coreRobot.group);

  /* contact shadow */
  const shadowTex = makeShadowTexture();
  const robotShadow = makeShadowPlane(shadowTex, 2.2, 0.5);
  robotShadow.position.y = -0.42;
  robotRoot.add(robotShadow);

  /* embers */
  const emberCount = isMobile ? 380 : 950;
  const emberGeo = new THREE.BufferGeometry();
  {
    const pos = new Float32Array(emberCount * 3);
    const seed = new Float32Array(emberCount);
    const v = new THREE.Vector3();
    const meshes = shellRobot.shellMeshes;
    meshes.forEach((m) => m.updateMatrix());
    for (let i = 0; i < emberCount; i++) {
      const m = meshes[(Math.random() * meshes.length) | 0];
      const p = m.geometry.attributes.position;
      const k = (Math.random() * p.count) | 0;
      v.fromBufferAttribute(p, k).applyMatrix4(m.matrix);
      pos[i * 3] = v.x;
      pos[i * 3 + 1] = v.y;
      pos[i * 3 + 2] = v.z;
      seed[i] = Math.random();
    }
    emberGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    emberGeo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  }

  const burnU = { uBurn: { value: 0 }, uYMin: { value: -0.40 }, uYMax: { value: 0.40 } };

  /* where his face sits in the photo, 0..1 from the top-left. Only the hover
     reveal uses it: it is what lines his face up with the robot's head. */
  const FACE = (CONTENT.hero && CONTENT.hero.face) || { x: 0.54, y: 0.21 };
  let PHOTO_ASPECT = 0.8;

  /* hover reveal uniforms (the shell cuts a hole; the photo plane shows through) */
  const hoverU = {
    uHover: { value: new THREE.Vector2(0, 0) },
    uRes: { value: new THREE.Vector2(1, 1) },
    uHoverAmt: { value: 0 },
    uHoverR: { value: 0.3 },
    uAspect: { value: 1 },
    uHasPhoto: { value: 0 }
  };
  Object.assign(burnU, hoverU);

  const emberMat = new THREE.ShaderMaterial({
    uniforms: {
      uBurn: burnU.uBurn,
      uYMin: burnU.uYMin,
      uYMax: burnU.uYMax,
      uTime: { value: 0 },
      uSize: { value: 26 },
      uFade: { value: 1 }
    },
    vertexShader: `
      attribute float aSeed;
      uniform float uBurn, uYMin, uYMax, uTime, uSize, uFade;
      varying float vA;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float y = clamp((wp.y - uYMin) / max(0.001, uYMax - uYMin), 0.0, 1.0);
        float field = y * 0.74 + aSeed * 0.26;
        float ignite = uBurn * 1.36 - 0.16 - field;
        float k = clamp(ignite * 4.0, 0.0, 1.0);
        vec3 p = position;
        p.y += k * (0.18 + aSeed * 0.62);
        p.x += sin(uTime * 1.7 + aSeed * 41.0) * 0.07 * k;
        p.z += cos(uTime * 1.4 + aSeed * 33.0) * 0.07 * k;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.35 + aSeed) * k / max(0.35, -mv.z);
        vA = smoothstep(0.0, 0.10, ignite) * (1.0 - smoothstep(0.30, 0.95, ignite)) * uFade;
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.05, d) * vA;
        vec3 col = mix(vec3(1.0, 0.26, 0.04), vec3(1.0, 0.86, 0.58), clamp(vA * 1.4, 0.0, 1.0));
        gl_FragColor = vec4(col * a * 1.5, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  robotRoot.add(embers);

  /* burn light */
  const burnLight = new THREE.PointLight(0xff5c1a, 0, 6, 2);
  burnLight.position.set(0, -0.6, 0.4);
  robotRoot.add(burnLight);

  /* ---------- the photo ---------- */
  const photoGroup = new THREE.Group();
  const photoMat = new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, toneMapped: false, depthWrite: false
  });
  const glowMat = new THREE.MeshBasicMaterial({
    map: makeGlowTexture(), transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.2), glowMat);
  glowPlane.position.z = -0.06;

  /* the card the photo sits in: a light rim, so a white-background photo
     still reads as an object on a dark page */
  const cardMat = new THREE.MeshBasicMaterial({
    map: makeCardTexture(), transparent: true, opacity: 0, toneMapped: false
  });
  const cardPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.892, 1.107), cardMat);
  cardPlane.position.z = -0.003;

  const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.075), photoMat);
  photoGroup.add(glowPlane, cardPlane, photoPlane);

  /* the same plane, seen through the hover hole. It keeps only the part that
     falls inside the hole, so the shell reads as cut open and the photo as
     sitting behind it — the patch is always the photo's own pixels, upright,
     at its own scale, wherever the pointer is. */
  const hoverPhotoMat = new THREE.MeshBasicMaterial({
    transparent: true, opacity: 1, toneMapped: false, depthWrite: true
  });
  hoverPhotoMat.onBeforeCompile = (shader) => {
    shader.uniforms.uHover = hoverU.uHover;
    shader.uniforms.uRes = hoverU.uRes;
    shader.uniforms.uHoverR = hoverU.uHoverR;
    shader.uniforms.uHoverAmt = hoverU.uHoverAmt;
    shader.uniforms.uAspect = hoverU.uAspect;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec2 uHover;
        uniform vec2 uRes;
        uniform float uHoverR;
        uniform float uHoverAmt;
        uniform float uAspect;`)
      .replace("#include <tonemapping_fragment>", `
        vec2 sp = gl_FragCoord.xy / uRes * 2.0 - 1.0;
        vec2 hv = (sp - uHover) * vec2(uAspect, 1.0);
        float hd = length(hv);
        float r = uHoverR;
        if (uHoverAmt < 0.002 || r < 0.004 || hd > r * 0.99) discard;
        float vig = 1.0 - smoothstep(r * 0.52, r, hd);
        gl_FragColor.rgb *= mix(0.76, 1.0, vig);
        #include <tonemapping_fragment>`);
  };

  /* the photo, sized to the robot and parked behind the shell: this is what the
     hover hole opens onto. Only the part inside the hole is ever drawn, so it
     never reads as a rectangle lying over the robot. */
  const hoverGroup = new THREE.Group();
  const hoverPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hoverPhotoMat);
  hoverGroup.add(hoverPlane);
  hoverGroup.visible = false;
  robotRoot.add(hoverGroup);
  photoGroup.visible = false;
  robotRoot.add(photoGroup);

  let photoLoaded = false;
  const wantPhoto = (CONTENT.hero && CONTENT.hero.figure) === "photo";

  const loader = new THREE.TextureLoader();
  loader.load(
    (CONTENT.hero && CONTENT.hero.photo) || "assets/john.jpg",
    (tex) => {
      const img = tex.image;
      photoMat.map = makePhotoTexture(img, img.width / img.height);
      photoMat.needsUpdate = true;
      hoverPhotoMat.map = photoMat.map;
      hoverPhotoMat.needsUpdate = true;
      PHOTO_ASPECT = img.width / img.height;
      photoLoaded = true;

      /* the hover hole shows this same photo plane, so it only needs to know
         that a photo exists */
      hoverU.uHasPhoto.value = 1;
      refreshBounds();
    },
    undefined,
    () => {
      /* no photo → the clean robot takes over, no error on screen */
      photoLoaded = false;
      if (typeof opts.onPhotoError === "function") opts.onPhotoError();
    }
  );

  /* ---------- hoodie ---------- */
  const hoodieRoot = new THREE.Group();
  scene.add(hoodieRoot);
  const hoodie = buildHoodie({ color: new THREE.Color(CONTENT.hoodie?.color || "#e8e2d4").getHex() });
  hoodieRoot.add(hoodie.group);
  const hoodieShadow = makeShadowPlane(shadowTex, 1.5, 0.45);
  hoodieShadow.position.y = -0.62;
  hoodieRoot.add(hoodieShadow);
  hoodieRoot.visible = false;

  /* ---------- laptop ---------- */
  const laptopRoot = new THREE.Group();
  scene.add(laptopRoot);
  const laptop = buildLaptop();
  laptopRoot.add(laptop.group);
  const laptopShadow = makeShadowPlane(shadowTex, 1.9, 0.5);
  laptopShadow.position.y = -0.14;
  laptopRoot.add(laptopShadow);
  laptopRoot.visible = false;

  /* ---------- state ---------- */
  const state = {
    hero: 0, hoodie: 0, laptop: 0, active: null
  };
  const w = { robot: 0, hoodie: 0, laptop: 0 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let drag = { on: false, x: 0, y: 0, vel: 0 };
  let hoodieSpin = 0;
  let hoverAmt = 0;
  let hoverHit = false;
  let pointerActive = false;   /* only a real pointer turns the reveal on */
  let lastHitTest = 0;
  const hoverPos = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let t = 0;
  let last = performance.now();
  let raf = 0;
  let frames = 0;
  let acc = 0;
  let running = false;

  /* ---------- layout ---------- */
  function layout() {
    const W = canvas.clientWidth || window.innerWidth;
    const H = canvas.clientHeight || window.innerHeight;
    isMobile = W < 900;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = isMobile ? 44 : 34;
    camera.updateProjectionMatrix();

    robotRoot.position.set(0, isMobile ? 0.26 : 0.02, 0);
    robotRoot.scale.setScalar(isMobile ? 0.86 : 1);

    hoodieRoot.position.set(isMobile ? 0 : 0.56, isMobile ? -0.20 : 0.02, 0);
    hoodieRoot.scale.setScalar(isMobile ? 0.86 : 0.86);

    laptopRoot.position.set(isMobile ? 0 : 0.22, isMobile ? -0.06 : -0.02, 0.05);
    laptopRoot.scale.setScalar(isMobile ? 0.92 : 0.98);

    camera.position.z = isMobile ? 4.7 : 3.4;

    const buf = new THREE.Vector2();
    renderer.getDrawingBufferSize(buf);
    hoverU.uRes.value.copy(buf);
    hoverU.uAspect.value = W / H;
  }

  /* burn mapping needs the robot's real height on screen, and the hover photo
     needs the robot's real box so his head lands in its head */
  function refreshBounds() {
    robotRoot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(shellRobot.group);
    burnU.uYMin.value = box.min.y;
    burnU.uYMax.value = box.max.y;

    const local = box.clone().applyMatrix4(new THREE.Matrix4().copy(robotRoot.matrixWorld).invert());
    const H = Math.max(0.2, local.max.y - local.min.y);
    /* his head is about this tall in the photo and the robot's head about that:
       matching them puts the window at a natural scale on his face */
    const P = H * 0.88;
    const Wd = P * PHOTO_ASPECT;
    hoverPlane.scale.set(Wd, P, 1);
    const top = local.max.y + H * 0.085;
    const cy = top - P / 2;
    const cx = (local.min.x + local.max.x) / 2 - (FACE.x - 0.5) * Wd;
    hoverGroup.position.set(cx, cy, 0);
  }

  /* ---------- burn materials ---------- */
  const shellMats = [shellRobot.materials.shell, shellRobot.materials.joint];
  shellMats.forEach((m) => {
    m.transparent = true;
    applyBurn(m, burnU);
  });
  /* the visor and the rings sit in front of the shell too, so they get the same
     cut: whatever the hole opens onto, nothing of the robot crosses it */
  function applyHoverCut(mat, uniforms) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uHover = uniforms.uHover;
      shader.uniforms.uRes = uniforms.uRes;
      shader.uniforms.uHoverAmt = uniforms.uHoverAmt;
      shader.uniforms.uHoverR = uniforms.uHoverR;
      shader.uniforms.uAspect = uniforms.uAspect;
      shader.uniforms.uHasPhoto = uniforms.uHasPhoto;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform vec2 uHover;
          uniform vec2 uRes;
          uniform float uHoverAmt;
          uniform float uHoverR;
          uniform float uAspect;
          uniform float uHasPhoto;`)
        .replace("#include <tonemapping_fragment>", `
          if (uHoverAmt > 0.002 && uHasPhoto > 0.5) {
            vec2 sp = gl_FragCoord.xy / uRes * 2.0 - 1.0;
            vec2 hv = (sp - uHover) * vec2(uAspect, 1.0);
            if (length(hv) < uHoverR * 0.93) discard;
          }
          #include <tonemapping_fragment>`);
    };
    mat.needsUpdate = true;
  }

  const glowMats = [shellRobot.materials.glow];
  glowMats.forEach((m) => { m.transparent = true; applyHoverCut(m, burnU); });

  const coreMats = [coreRobot.materials.shell, coreRobot.materials.joint, coreRobot.materials.glow];
  coreMats.forEach((m) => { m.transparent = true; m.opacity = 0; });

  /* ---------- per frame ---------- */
  function update(dt) {
    t += dt;

    /* pointer easing */
    pointer.x = lerp(pointer.x, pointer.tx, Math.min(1, dt * 5));
    pointer.y = lerp(pointer.y, pointer.ty, Math.min(1, dt * 5));

    /* stage weights */
    const targets = {
      robot: state.active === "hero" ? 1 : 0,
      hoodie: state.active === "hoodie" ? 1 : 0,
      laptop: state.active === "laptop" ? 1 : 0
    };
    /* exponential fade, so a slow machine fades in the same wall-clock time */
    const speed = reduced ? 1 : 1 - Math.exp(-dt / 0.11);
    w.robot = lerp(w.robot, targets.robot, speed);
    w.hoodie = lerp(w.hoodie, targets.hoodie, speed);
    w.laptop = lerp(w.laptop, targets.laptop, speed);

    const heroP = state.hero;
    const burn = smooth(0.16, 0.6, heroP);
    const reveal = smooth(0.52, 0.92, heroP);

    /* robot */
    robotRoot.visible = w.robot > 0.03;
    if (robotRoot.visible) {
      const idle = reduced ? 0 : t * 0.16;
      robotRoot.rotation.y = idle + pointer.x * 0.32;
      robotRoot.rotation.x = -pointer.y * 0.06 + 0.02;
      robotRoot.position.y = (isMobile ? 0.26 : 0.02) + (reduced ? 0 : Math.sin(t * 0.9) * 0.014);

      burnU.uBurn.value = burn;
      shellMats.forEach((m) => { m.opacity = w.robot; });
      glowMats.forEach((m) => {
        m.opacity = w.robot * (1 - smooth(0.05, 0.45, burn));
      });
      robotShadow.material.opacity = 0.5 * w.robot * (1 - burn * 0.7);

      /* ---- hover reveal: a soft window through the shell, over the pointer ---- */
      const hoverAllowed = !reduced && pointerActive && heroP < 0.18 && w.robot > 0.9;
      if (t - lastHitTest > 0.07) {
        lastHitTest = t;
        hoverHit = false;
        if (hoverAllowed && photoLoaded) {
          ndc.set(pointer.tx, -pointer.ty);
          raycaster.setFromCamera(ndc, camera);
          hoverHit = raycaster.intersectObjects(shellRobot.group.children, true).length > 0;
        }
      }
      const hoverWant = hoverAllowed && hoverHit ? 1 : 0;
      hoverAmt = lerp(hoverAmt, hoverWant, 1 - Math.exp(-dt / (hoverWant ? 0.20 : 0.13)));
      if (hoverAmt < 0.002) hoverAmt = 0;

      /* eased growth from 0, plus a slow breath while held */
      const hoverEase = hoverAmt * hoverAmt * (3 - 2 * hoverAmt);
      const breathe = 1 + Math.sin(t * 2.1) * 0.055 * hoverEase;
      hoverPos.x = lerp(hoverPos.x, pointer.tx, Math.min(1, dt * 9));
      hoverPos.y = lerp(hoverPos.y, -pointer.ty, Math.min(1, dt * 9));
      hoverU.uHover.value.copy(hoverPos);
      hoverU.uHoverAmt.value = hoverEase;
      hoverU.uHoverR.value = (isMobile ? 0.10 : 0.13) * (0.05 + 0.95 * hoverEase) * breathe;

      embers.visible = burn > 0.001 && burn < 0.999;
      emberMat.uniforms.uTime.value = t;
      emberMat.uniforms.uFade.value = w.robot;

      burnLight.position.y = lerp(burnU.uYMin.value, burnU.uYMax.value, clamp01(burn * 1.1 - 0.05)) - robotRoot.position.y;
      burnLight.intensity = w.robot * (burn > 0.02 && burn < 0.98 ? 3.4 : 0);

      /* what the burn reveals */
      const usePhoto = wantPhoto && photoLoaded;
      const revealOn = reveal > 0.001 && w.robot > 0.03;
      /* the hover hole is a hole in the shell: this plane is what shows through */
      const hoverOn = hoverAmt > 0.001;
      photoGroup.visible = usePhoto && (revealOn || hoverOn);
      coreRobot.group.visible = !usePhoto && reveal > 0.001;

      /* framing is set every frame, visible or not: the hover reveal reads this
         plane's on-screen rect, and it must match the photo that lands there */
      photoGroup.scale.setScalar(revealOn ? 0.94 + 0.06 * reveal : 1);
      photoGroup.position.set(isMobile ? 0 : 0.06, 0.03, 0);
      photoGroup.rotation.y = -robotRoot.rotation.y + pointer.x * 0.05;
      photoGroup.rotation.x = -robotRoot.rotation.x;

      if (photoGroup.visible) {
        const a = revealOn ? reveal * w.robot : 0;
        photoMat.opacity = a;
        cardMat.opacity = a;
        glowMat.opacity = a * 0.9;
      }
      /* the hover hole: the photo behind the shell, drawn only inside the hole */
      hoverGroup.visible = hoverOn && photoLoaded && w.robot > 0.5;
      if (hoverGroup.visible) {
        hoverGroup.rotation.y = -robotRoot.rotation.y;
        hoverGroup.rotation.x = -robotRoot.rotation.x;
        hoverPhotoMat.opacity = Math.min(1, hoverAmt * 2.6);
      }
      if (coreRobot.group.visible) {
        const o = reveal * w.robot;
        coreMats.forEach((m) => { m.opacity = o; });
        coreRobot.group.scale.setScalar(0.97 + 0.03 * reveal);
        coreRobot.group.rotation.y = pointer.x * 0.1;
      }

      camera.position.x = lerp(camera.position.x, pointer.x * 0.22, Math.min(1, dt * 3));
      camera.position.y = lerp(camera.position.y, 0.08 - pointer.y * 0.12, Math.min(1, dt * 3));
      camera.position.z = lerp(
        camera.position.z,
        (isMobile ? 4.7 : 3.4) - reveal * 0.35,
        Math.min(1, dt * 2.2)
      );
      camera.lookAt(0, 0.02, 0);
    }

    /* hoodie */
    hoodieRoot.visible = w.hoodie > 0.02;
    if (hoodieRoot.visible) {
      hoodieRoot.traverse((o) => {
        if (!o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { m.opacity = w.hoodie; m.transparent = true; });
      });

      if (!drag.on && !reduced) hoodieSpin += dt * 0.22;
      hoodieRoot.rotation.y = hoodieSpin + pointer.x * 0.25;
      hoodieRoot.rotation.x = lerp(hoodieRoot.rotation.x, -0.06 + pointer.y * 0.08, Math.min(1, dt * 4));
      hoodieRoot.position.y = (isMobile ? -0.16 : 0.02) + (reduced ? 0 : Math.sin(t * 0.8) * 0.012);

      camera.position.x = lerp(camera.position.x, pointer.x * 0.14, Math.min(1, dt * 3));
      camera.position.y = lerp(camera.position.y, 0.06 - pointer.y * 0.08, Math.min(1, dt * 3));
      camera.position.z = lerp(camera.position.z, isMobile ? 4.7 : 3.4, Math.min(1, dt * 2.2));
      camera.lookAt(0, 0, 0);
    }

    /* laptop */
    laptopRoot.visible = w.laptop > 0.02;
    if (laptopRoot.visible) {
      const p = state.laptop;
      const open = smooth(0.05, 0.72, p);
      laptop.setOpen(open);
      laptopRoot.traverse((o) => {
        if (!o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m.transparent && m.userData.keepOpaque) return;
          m.opacity = w.laptop;
        });
      });

      laptopRoot.rotation.y = lerp(-0.52, -0.16, open) + pointer.x * 0.08;
      laptopRoot.rotation.x = lerp(0.08, -0.40, open) - pointer.y * 0.04;
      laptopRoot.position.y = (isMobile ? -0.06 : -0.02) - open * 0.02;

      camera.position.x = lerp(camera.position.x, pointer.x * 0.1, Math.min(1, dt * 3));
      camera.position.y = lerp(camera.position.y, (isMobile ? 1.15 : 1.42) - pointer.y * 0.06, Math.min(1, dt * 3));
      camera.position.z = lerp(camera.position.z, isMobile ? 3.4 : 2.35, Math.min(1, dt * 2.2));
      camera.lookAt(isMobile ? 0 : 0.06, 0.02, 0);
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    /* pause everything when the tab is hidden */
    if (document.hidden) return;

    const anyVisible = w.robot > 0.03 || w.hoodie > 0.02 || w.laptop > 0.02;
    const wanted = state.active !== null || anyVisible;
    if (!wanted) return;

    update(dt);
    renderer.render(scene, camera);

    /* adaptive quality: drop resolution if we cannot hold ~40fps */
    frames++;
    acc += dt;
    if (frames >= 90) {
      const avg = acc / frames;
      frames = 0; acc = 0;
      if (avg > 0.026 && dprCap > 1) {
        dprCap = Math.max(1, dprCap - 0.2);
        layout();
      }
    }
  }

  layout();
  refreshBounds();
  window.addEventListener("resize", () => { layout(); refreshBounds(); });

  /* ---------- public API ---------- */


  return {
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    setState(next) {
      if (typeof next.hero === "number") state.hero = next.hero;
      if (typeof next.hoodie === "number") state.hoodie = next.hoodie;
      if (typeof next.laptop === "number") state.laptop = next.laptop;
      if ("active" in next) state.active = next.active;
    },
    setPointer(nx, ny) {
      pointer.tx = nx;
      pointer.ty = ny;
      pointerActive = true;
    },
    setPointerActive(v) {
      pointerActive = !!v;
    },
    setHoodieColor(hex) {
      hoodie.setColor(hex);
    },
    startDrag(x, y) {
      drag.on = true;
      drag.x = x;
      drag.y = y;
      canvas.classList.add("is-grabbable");
    },
    moveDrag(x, y) {
      if (!drag.on) return;
      const dx = x - drag.x;
      hoodieSpin += dx * 0.012;
      drag.x = x;
      drag.y = y;
    },
    endDrag() { drag.on = false; },
    isDragging() { return drag.on; },
    onHoodie() { return state.active === "hoodie"; },
    refresh() { layout(); refreshBounds(); },
    hasPhoto() { return photoLoaded; }
  };
}
