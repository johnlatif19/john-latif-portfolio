/* ============================================================
   geometry.js — everything 3D is generated in code.
   No .glb / .gltf files, nothing fetched, nothing that can 404.
   ============================================================ */

import * as THREE from "three";

/* ------------------------------------------------------------
   small helpers
   ------------------------------------------------------------ */

export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

function roundedBox(w, h, d, r = 0.03, curveSegments = 6) {
  /* the bevel grows the shape by r on every side, so inset the profile first
     — this way (w, h, d) is the real outer size */
  const rr = Math.min(r, Math.max(0.0005, Math.min(w, h) / 2 - 0.0005), Math.max(0.0005, d / 2 - 0.0005));
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w - 2 * rr, h - 2 * rr, rr), {
    depth: Math.max(d - 2 * rr, 0.0005),
    bevelEnabled: true,
    bevelThickness: rr,
    bevelSize: rr,
    bevelSegments: 3,
    curveSegments
  });
  geo.center();
  return geo;
}

/** a soft round blob used as a fake contact shadow */
export function makeShadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(0,0,0,0.9)");
  g.addColorStop(0.45, "rgba(0,0,0,0.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeShadowPlane(texture, size = 2.4, opacity = 0.55) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: texture, transparent: true, opacity, depthWrite: false, color: 0x000000
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = -1;
  return m;
}

/* ------------------------------------------------------------
   the robot — primitives only, ~1.45 units tall
   ------------------------------------------------------------ */

const Y0 = -0.378; // shifts the body so it is centred on the origin

export function buildRobot({
  shellColor = 0xd9d3c6,
  metalness = 0.18,
  roughness = 0.52,
  glowColor = 0xff5c2b,
  jointColor = 0x24272d
} = {}) {
  const group = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({
    color: shellColor, metalness, roughness,
    envMapIntensity: 0.85, flatShading: true, transparent: true
  });
  const joint = new THREE.MeshStandardMaterial({
    color: jointColor, metalness: 0.65, roughness: 0.48,
    envMapIntensity: 1.0, flatShading: true, transparent: true
  });
  const glow = new THREE.MeshBasicMaterial({
    color: glowColor, toneMapped: false, transparent: true
  });

  const shellMeshes = [];
  const add = (geo, mat, x = 0, y = 0, z = 0, rot) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y + Y0, z);
    if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    if (mat === shell) shellMeshes.push(m);
    group.add(m);
    return m;
  };

  /* ---- head ---- */
  add(roundedBox(0.285, 0.30, 0.275, 0.06), shell, 0, 1.038);
  add(roundedBox(0.205, 0.056, 0.02, 0.02), glow, 0, 1.055, 0.138);
  add(roundedBox(0.155, 0.008, 0.008, 0.004), joint, 0, 1.022, 0.139);
  add(roundedBox(0.10, 0.018, 0.01, 0.005), joint, 0, 0.978, 0.136);

  const earGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.038, 16);
  add(earGeo, joint, 0.146, 1.038, 0, [0, 0, Math.PI / 2]);
  add(earGeo, joint, -0.146, 1.038, 0, [0, 0, Math.PI / 2]);

  /* ---- neck ---- */
  add(new THREE.CylinderGeometry(0.046, 0.056, 0.09, 16), joint, 0, 0.878);
  const neckRing = add(new THREE.TorusGeometry(0.064, 0.011, 10, 26), joint, 0, 0.906);
  neckRing.rotation.x = Math.PI / 2;

  /* ---- torso ---- */
  const torsoProfile = [
    [0.080, 0.845], [0.145, 0.815], [0.196, 0.765], [0.218, 0.700],
    [0.212, 0.625], [0.184, 0.545], [0.155, 0.465], [0.140, 0.400]
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = add(new THREE.LatheGeometry(torsoProfile, 40), shell, 0, 0);
  torso.scale.z = 0.78;

  /* emblem */
  add(new THREE.TorusGeometry(0.036, 0.008, 10, 24), glow, 0, 0.716, 0.172);
  add(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 12), joint, 0, 0.716, 0.170, [Math.PI / 2, 0, 0]);

  /* ---- arms ---- */
  const capGeo = new THREE.SphereGeometry(0.078, 18, 12);
  const upperGeo = new THREE.CapsuleGeometry(0.050, 0.145, 4, 12);
  const elbowGeo = new THREE.SphereGeometry(0.052, 12, 10);
  const foreGeo = new THREE.CapsuleGeometry(0.044, 0.145, 4, 12);
  const handGeo = roundedBox(0.056, 0.085, 0.045, 0.016);

  for (const s of [-1, 1]) {
    const cap = add(capGeo, shell, s * 0.206, 0.778);
    cap.scale.set(1.12, 0.82, 1.0);
    add(upperGeo, shell, s * 0.228, 0.660, 0, [0, 0, -s * 0.03]);
    add(elbowGeo, joint, s * 0.235, 0.552);
    add(foreGeo, shell, s * 0.240, 0.442, 0, [0, 0, -s * 0.01]);
    add(handGeo, shell, s * 0.243, 0.335);
  }

  /* ---- pelvis + legs ---- */
  const pelvis = add(new THREE.SphereGeometry(0.126, 20, 14), shell, 0, 0.330);
  pelvis.scale.set(1.0, 0.68, 0.78);

  const hipGeo = new THREE.SphereGeometry(0.058, 14, 10);
  const thighGeo = new THREE.CapsuleGeometry(0.075, 0.20, 4, 14);
  const kneeGeo = new THREE.SphereGeometry(0.062, 14, 10);
  const shinGeo = new THREE.CapsuleGeometry(0.058, 0.20, 4, 12);
  const footGeo = roundedBox(0.115, 0.065, 0.20, 0.024);
  const kneeRing = new THREE.TorusGeometry(0.064, 0.007, 8, 20);

  for (const s of [-1, 1]) {
    add(hipGeo, joint, s * 0.080, 0.245);
    add(thighGeo, shell, s * 0.085, 0.090);
    add(kneeGeo, joint, s * 0.085, -0.060);
    add(kneeRing, glow, s * 0.085, -0.060, 0, [Math.PI / 2, 0, 0]);
    add(shinGeo, shell, s * 0.085, -0.210);
    add(footGeo, shell, s * 0.085, -0.350, 0.040);
  }

  return { group, materials: { shell, joint, glow }, shellMeshes };
}

/* ------------------------------------------------------------
   the hoodie
   ------------------------------------------------------------ */

function garmentShell(profile, { seg = 60, a0 = 0, a1 = Math.PI * 2, folds = 0 } = {}) {
  const full = Math.abs((a1 - a0) - Math.PI * 2) < 1e-6;
  const cols = full ? seg : seg + 1;
  const pos = [];
  const idx = [];

  for (const ring of profile) {
    const { y, rx, rz, n = 2.4, scale = 1 } = ring;
    for (let j = 0; j < cols; j++) {
      const a = a0 + (a1 - a0) * (j / seg);
      const c = Math.cos(a), s = Math.sin(a);
      let x = rx * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
      let z = rz * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
      if (folds) {
        const f = 1 + folds * Math.sin(a * 6 + y * 7);
        x *= f; z *= f;
      }
      pos.push(x * scale, y, z * scale);
    }
  }

  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < (full ? seg : cols - 1); j++) {
      const a = i * cols + j;
      const b = i * cols + ((j + 1) % cols);
      const c = (i + 1) * cols + j;
      const d = (i + 1) * cols + ((j + 1) % cols);
      idx.push(a, c, b, b, c, d);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeFabricTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 112 + Math.random() * 70;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  return t;
}

export function buildHoodie({ color = 0xe8e2d4 } = {}) {
  const group = new THREE.Group();
  const fabric = makeFabricTexture();

  const cloth = new THREE.MeshStandardMaterial({
    color, roughness: 0.9, metalness: 0.0,
    side: THREE.DoubleSide, envMapIntensity: 0.75,
    bumpMap: fabric, bumpScale: 0.035, transparent: true
  });
  const rib = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.8),
    roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide, transparent: true
  });
  const cord = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.6), roughness: 0.9, transparent: true
  });

  /* body */
  group.add(new THREE.Mesh(garmentShell([
    { y: -0.50, rx: 0.262, rz: 0.180, n: 2.7 },
    { y: -0.36, rx: 0.268, rz: 0.184, n: 2.7 },
    { y: -0.16, rx: 0.272, rz: 0.186, n: 2.6 },
    { y: 0.04, rx: 0.276, rz: 0.188, n: 2.5 },
    { y: 0.20, rx: 0.288, rz: 0.192, n: 2.4 },
    { y: 0.31, rx: 0.300, rz: 0.196, n: 2.2 },
    { y: 0.38, rx: 0.262, rz: 0.176, n: 2.2 },
    { y: 0.43, rx: 0.158, rz: 0.120, n: 2.1 }
  ], { folds: 0.012 }), cloth));

  /* ribbed hem */
  group.add(new THREE.Mesh(garmentShell([
    { y: -0.525, rx: 0.268, rz: 0.185, n: 2.7 },
    { y: -0.485, rx: 0.266, rz: 0.183, n: 2.7 }
  ]), rib));

  /* hood bunched behind the neck */
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.058, 14, 34), cloth);
  hood.position.set(0, 0.372, -0.06);
  hood.rotation.x = 1.16;
  hood.scale.set(1.3, 0.88, 1.0);
  group.add(hood);

  const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.15, 26, 18), cloth);
  hoodBack.position.set(0, 0.335, -0.135);
  hoodBack.scale.set(1.22, 0.92, 0.8);
  group.add(hoodBack);

  /* collar */
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.032, 12, 40), rib);
  collar.position.set(0, 0.442, 0.004);
  collar.rotation.x = -Math.PI / 2;
  collar.scale.set(1, 1, 0.9);
  group.add(collar);

  /* sleeves hanging down, cuffs at the end */
  const sleeveGeo = new THREE.CapsuleGeometry(0.086, 0.36, 8, 22);
  const cuffGeo = new THREE.CylinderGeometry(0.088, 0.084, 0.075, 22);
  const armTilt = 0.10;
  for (const s of [-1, 1]) {
    const sleeve = new THREE.Mesh(sleeveGeo, cloth);
    sleeve.position.set(s * 0.288, 0.030, 0.004);
    sleeve.rotation.z = -s * armTilt;
    group.add(sleeve);

    /* the ribbed cuff: a short band that hugs the sleeve end */
    const reach = 0.36 / 2 + 0.04;
    const cuff = new THREE.Mesh(cuffGeo, rib);
    cuff.position.set(
      s * (0.288 + Math.sin(armTilt) * reach),
      0.030 - Math.cos(armTilt) * reach,
      0.004
    );
    cuff.rotation.set(0, 0, -s * armTilt);
    group.add(cuff);
  }

  /* kangaroo pocket: a slice of the same surface, slightly proud */
  const pocketProfile = [
    { y: -0.345, rx: 0.262, rz: 0.180, n: 2.7, scale: 1.055 },
    { y: -0.245, rx: 0.264, rz: 0.182, n: 2.7, scale: 1.055 },
    { y: -0.145, rx: 0.268, rz: 0.184, n: 2.6, scale: 1.055 }
  ];
  const pocket = new THREE.Mesh(
    garmentShell(pocketProfile, { seg: 26, a0: Math.PI / 2 - 0.62, a1: Math.PI / 2 + 0.62 }),
    cloth
  );
  group.add(pocket);

  /* pocket lip */
  const lip = new THREE.Mesh(
    garmentShell([
      { y: -0.142, rx: 0.268, rz: 0.184, n: 2.6, scale: 1.04 },
      { y: -0.132, rx: 0.268, rz: 0.184, n: 2.6, scale: 1.04 }
    ], { seg: 26, a0: Math.PI / 2 - 0.62, a1: Math.PI / 2 + 0.62 }),
    rib
  );
  group.add(lip);

  /* drawstrings */
  for (const s of [-1, 1]) {
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.17, 8), cord);
    string.position.set(s * 0.068, 0.305, 0.172);
    string.rotation.x = 0.1;
    group.add(string);

    const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.026, 10), cord);
    aglet.position.set(s * 0.068, 0.215, 0.182);
    group.add(aglet);
  }

  return {
    group,
    setColor(hex) {
      cloth.color.set(hex);
      rib.color.set(new THREE.Color(hex).multiplyScalar(0.8));
      cord.color.set(new THREE.Color(hex).multiplyScalar(0.6));
    }
  };
}

/* ------------------------------------------------------------
   the laptop
   ------------------------------------------------------------ */

function makeScreenTexture() {
  const W = 1024, H = 640;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");

  /* a miniature of this very page, so it reads at any size */
  ctx.fillStyle = "#0b0d11";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#f3f0ea";
  ctx.font = "600 26px Georgia, 'Times New Roman', serif";
  ctx.fillText("JL", 48, 62);
  ctx.font = "500 17px Helvetica, Arial, sans-serif";
  ctx.fillStyle = "#8f8b84";
  ctx.fillText("About", 820, 60);
  ctx.fillText("Work", 900, 60);
  ctx.fillText("Contact", 962, 60);

  ctx.strokeStyle = "rgba(243,240,234,0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(48, 86); ctx.lineTo(976, 86); ctx.stroke();

  ctx.fillStyle = "#f3f0ea";
  ctx.font = "400 128px Georgia, 'Times New Roman', serif";
  ctx.fillText("JOHN", 44, 232);
  ctx.font = "italic 400 128px Georgia, 'Times New Roman', serif";
  ctx.fillText("Latif", 44, 348);

  ctx.fillStyle = "#8f8b84";
  ctx.font = "500 18px Helvetica, Arial, sans-serif";
  ctx.fillText("FRONTEND DEVELOPER", 48, 400);

  ctx.fillStyle = "#ff5c2b";
  ctx.fillRect(48, 424, 70, 3);

  const cardY = 460, cardW = 214, cardH = 130, gap = 22;
  for (let i = 0; i < 4; i++) {
    const x = 48 + i * (cardW + gap);
    ctx.fillStyle = "#14171d";
    ctx.fillRect(x, cardY, cardW, cardH);
    ctx.strokeStyle = "rgba(243,240,234,0.12)";
    ctx.strokeRect(x + 0.5, cardY + 0.5, cardW - 1, cardH - 1);
    ctx.fillStyle = "#4b525c";
    ctx.font = "500 14px ui-monospace, Menlo, monospace";
    ctx.fillText("0" + (i + 1), x + 16, cardY + 28);
    ctx.fillStyle = "#c9c4ba";
    ctx.font = "400 20px Georgia, serif";
    ctx.fillText(["Portfolio", "Dashboard", "Chat app", "Store"][i], x + 16, cardY + 78);
  }

  ctx.fillStyle = "#7ee08a";
  ctx.beginPath(); ctx.arc(56, 618, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6f6b65";
  ctx.font = "500 15px ui-monospace, Menlo, monospace";
  ctx.fillText("open to junior roles", 70, 623);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

function makeKeyboardTexture() {
  const W = 512, H = 256;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#08090b";
  ctx.fillRect(0, 0, W, H);

  const cols = 14, rows = 5;
  const padX = 9, padY = 8;
  const kw = (W - padX * (cols + 1)) / cols;
  const kh = (H - padY * (rows + 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = padX + col * (kw + padX);
      const y = padY + r * (kh + padY);
      ctx.fillStyle = "#22262d";
      const rr = 3;
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + kw, y, x + kw, y + kh, rr);
      ctx.arcTo(x + kw, y + kh, x, y + kh, rr);
      ctx.arcTo(x, y + kh, x, y, rr);
      ctx.arcTo(x, y, x + kw, y, rr);
      ctx.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildLaptop() {
  const group = new THREE.Group();
  const aluminium = new THREE.MeshStandardMaterial({
    color: 0xc3c6cc, metalness: 0.95, roughness: 0.32, envMapIntensity: 1.35, transparent: true
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x0c0d10, metalness: 0.35, roughness: 0.65, transparent: true
  });

  /* base */
  const base = new THREE.Mesh(roundedBox(1.0, 0.026, 0.68, 0.009), aluminium);
  group.add(base);

  const keys = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.42),
    new THREE.MeshStandardMaterial({
      map: makeKeyboardTexture(), roughness: 0.75, metalness: 0.25, transparent: true
    })
  );
  keys.rotation.x = -Math.PI / 2;
  keys.renderOrder = 2;
  keys.position.set(0, 0.0145, -0.075);
  group.add(keys);

  const trackpad = new THREE.Mesh(roundedBox(0.30, 0.006, 0.19, 0.006), new THREE.MeshStandardMaterial({
    color: 0xaeb1b7, metalness: 0.9, roughness: 0.26, transparent: true
  }));
  trackpad.position.set(0, 0.0165, 0.215);
  trackpad.renderOrder = 2;
  group.add(trackpad);

  /* lid */
  const lid = new THREE.Group();
  lid.position.set(0, 0.014, -0.31);
  group.add(lid);

  const lidBody = new THREE.Mesh(roundedBox(1.0, 0.65, 0.02, 0.014), aluminium);
  lidBody.position.set(0, 0.325, 0);
  lid.add(lidBody);

  const bezel = new THREE.Mesh(roundedBox(0.945, 0.59, 0.012, 0.008), dark);
  bezel.position.set(0, 0.328, 0.007);
  bezel.renderOrder = 1;
  lid.add(bezel);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.895, 0.535),
    new THREE.MeshBasicMaterial({ map: makeScreenTexture(), toneMapped: false, transparent: true })
  );
  screen.position.set(0, 0.328, 0.0155);
  screen.renderOrder = 2;
  lid.add(screen);

  const mark = new THREE.Mesh(
    new THREE.TorusGeometry(0.017, 0.0038, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xff5c2b, toneMapped: false, transparent: true })
  );
  mark.position.set(0, 0.345, -0.012);
  mark.rotation.y = Math.PI;
  lid.add(mark);

  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.34, 12), dark);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 0.014, -0.31);
  group.add(hinge);

  return {
    group,
    lid,
    /** 0 = closed, 1 = open */
    setOpen(t) {
      const closed = Math.PI / 2 * 0.99;
      const open = -0.18;
      lid.rotation.x = closed + (open - closed) * t;
    }
  };
}
