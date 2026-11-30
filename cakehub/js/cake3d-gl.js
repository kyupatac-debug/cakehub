// "More realistic" 3D cake (Three.js). Loaded only when the customer turns it on, so it never slows the normal pages.
import { Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, MeshStandardMaterial, MeshPhysicalMaterial, CylinderGeometry, SphereGeometry, LatheGeometry, ExtrudeGeometry, ShapeGeometry, PlaneGeometry, BoxGeometry, ConeGeometry, Shape, Vector2, Color, DirectionalLight, HemisphereLight, InstancedMesh, Object3D, CanvasTexture, RepeatWrapping, SRGBColorSpace, ACESFilmicToneMapping, PCFSoftShadowMap, ShadowMaterial, DoubleSide, PMREMGenerator, Float32BufferAttribute } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { shapePoly, resample, rnd } from "./cake3d.js";
const TH = 3.4, GOLD = new Color("#d9b25f"), WHITE = new Color(1, 1, 1);
const mixW = (c, k) => c.clone().lerp(WHITE, k);
const std = (c, o = {}) => new MeshStandardMaterial({ color: c, roughness: .6, envMapIntensity: .8, ...o });
const lines = m => { if (m.length <= 14) return [m]; const mid = m.length / 2; let best = -1; for (let i = 0; i < m.length; i++) if (m[i] === " " && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i; return best < 0 ? [m.slice(0, 14), m.slice(14)] : [m.slice(0, best), m.slice(best + 1)]; };
const texCache = {};
function noiseTex(kind) {
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  g.fillStyle = kind === "map" ? "#ffffff" : "#808080"; g.fillRect(0, 0, 128, 128);
  if (kind === "streak") for (let i = 0; i < 70; i++) { const v = i % 2 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${.05 + rnd(i) * .1})`; g.fillRect(0, rnd(i * 3) * 128, 128, 1 + rnd(i * 5) * 2); }
  else if (kind === "sparkle") for (let i = 0; i < 600; i++) { g.fillStyle = rnd(i) > .5 ? "#ffffff" : "#303030"; g.fillRect(rnd(i * 2 + 1) * 128, rnd(i * 3 + 7) * 128, 2, 2); }
  else for (let i = 0; i < 500; i++) { g.fillStyle = rnd(i) > .5 ? "rgba(255,225,150,.9)" : "rgba(0,0,0,.14)"; g.fillRect(rnd(i * 2 + 1) * 128, rnd(i * 3 + 7) * 128, 2, 2); }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(kind === "streak" ? 4 : 6, kind === "streak" ? 2 : 3); if (kind === "map") t.colorSpace = SRGBColorSpace; return texCache[kind] = t;
}
function textTex(ls, o) {
  const c = document.createElement("canvas"); c.width = o.w || 512; c.height = o.h || 256; const g = c.getContext("2d"); let fs = o.size || 120;
  g.font = `${o.italic ? "italic " : ""}700 ${fs}px Georgia,serif`; const mw = Math.max(...ls.map(t => g.measureText(t).width)) || 1;
  fs = Math.max(10, Math.min(fs, fs * c.width * .88 / mw, c.height * .88 / (ls.length * 1.15))); g.font = `${o.italic ? "italic " : ""}700 ${fs}px Georgia,serif`; g.textAlign = "center"; g.textBaseline = "middle";
  ls.forEach((t, i) => { const y = c.height / 2 + (i - (ls.length - 1) / 2) * fs * 1.15; if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = fs * .07; g.strokeText(t, c.width / 2, y); } g.fillStyle = o.fill; g.fillText(t, c.width / 2, y); });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.userData.own = true; return t;
}
function roundedShape(pts, rr) {
  const n = pts.length, sh = new Shape();
  if (n > 12) { pts.forEach((p, i) => i ? sh.lineTo(p[0], -p[1]) : sh.moveTo(p[0], -p[1])); sh.closePath(); return sh; }
  for (let i = 0; i < n; i++) { const p = pts[(i + n - 1) % n], c = pts[i], q = pts[(i + 1) % n], a = [c[0] + (p[0] - c[0]) * rr, c[1] + (p[1] - c[1]) * rr], b = [c[0] + (q[0] - c[0]) * rr, c[1] + (q[1] - c[1]) * rr]; if (i === 0) sh.moveTo(a[0], -a[1]); else sh.lineTo(a[0], -a[1]); sh.quadraticCurveTo(c[0], -c[1], b[0], -b[1]); }
  sh.closePath(); return sh;
}
function tierGeo(shape, r, h, soft = .28, seg = 64) {
  soft = Math.min(soft, h * .4);
  if (shape === "round") {
    const pts = [new Vector2(0, 0), new Vector2(r, 0)], steps = Math.max(3, Math.round(h / .35));
    for (let i = 1; i <= steps; i++) pts.push(new Vector2(r, (h - soft) * i / steps));
    for (let k = 1; k <= 6; k++) { const a = k / 6 * Math.PI / 2; pts.push(new Vector2(r - soft + soft * Math.cos(a), h - soft + soft * Math.sin(a))); }
    pts.push(new Vector2(0, h)); return new LatheGeometry(pts, seg);
  }
  const poly = shapePoly(shape).map(p => [p[0] * r, p[1] * r]);
  const g = new ExtrudeGeometry(roundedShape(poly, .14), { depth: Math.max(.02, h - 2 * soft), bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 3, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0); return g;
}
function colorize(geo, fn) {
  const p = geo.attributes.position, n = p.count, arr = new Float32Array(n * 3); geo.computeBoundingBox(); const y0 = geo.boundingBox.min.y, hh = geo.boundingBox.max.y - y0 || 1;
  for (let i = 0; i < n; i++) { const c = fn((p.getY(i) - y0) / hh); arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute("color", new Float32BufferAttribute(arr, 3));
}
function ruffle(geo, r, h) {
  const p = geo.attributes.position, N = Math.max(10, Math.round(r * 4.2));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.hypot(x, z) > r * .85 && y > .12 && y < h - .12) { const k = 1 + .045 * Math.sin(Math.atan2(z, x) * N); p.setXYZ(i, x * k, y, z * k); } }
  geo.computeVertexNormals();
}
export function createGL(canvas, opt = {}) {
  const low = !!opt.low;
  const renderer = new WebGLRenderer({ canvas, antialias: !low, alpha: true });
  renderer.setClearColor(0x000000, 0); renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(28, 1, .1, 300);
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
  scene.add(new HemisphereLight(0xffffff, 0xd8c8b8, .4));
  const sun = new DirectionalLight(0xffffff, 1.6); sun.position.set(6, 12, 8); sun.castShadow = !low; sun.shadow.mapSize.set(low ? 512 : 1024, low ? 512 : 1024); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.camera.near = 1; sun.shadow.camera.far = 45; scene.add(sun);
  const floor = new Mesh(new PlaneGeometry(90, 90), new ShadowMaterial({ opacity: .32 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.29; floor.receiveShadow = true; scene.add(floor);
  let cake = null;
  const dispose = g => g.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (x.map && x.map.userData.own) x.map.dispose(); x.dispose(); }); });
  function build(sp) {
    const G = new Group(), fin = sp.finish | 0, dm = fin >= 1 && fin <= 3 ? fin : 0, tp = sp.top || {}, D = sp.d / 2, main = new Color(sp.main), acc = new Color(sp.accent);
    const f = { heart: .55, hexagon: .9, square: .9 }[sp.shape] || .85, seg = low ? 40 : 64, round = sp.shape === "round", glossy = sp.gloss || fin === 7;
    const add = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow && !low; m.receiveShadow = !low; G.add(m); return m; };
    const surf = (c, vc) => new MeshPhysicalMaterial({ color: vc ? 0xffffff : c, vertexColors: !!vc, roughness: glossy ? .28 : .82, clearcoat: sp.gloss ? .85 : 0, clearcoatRoughness: .2, metalness: fin === 7 ? .45 : 0, envMapIntensity: .7, bumpMap: fin === 7 ? noiseTex("sparkle") : glossy ? null : noiseTex("streak"), bumpScale: .5, map: fin === 7 ? noiseTex("map") : null });
    const gloss = c => new MeshPhysicalMaterial({ color: c, roughness: .18, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: .9 });
    const perim = (r, n) => resample(shapePoly(sp.shape), n).map(q => [q[0] * r, q[1] * r, q[2], q[3]]);
    const NP = low ? 32 : 48, board = tierGeo(sp.shape, D * 1.18, .28, .08, seg); add(board, new MeshStandardMaterial({ color: GOLD, metalness: .85, roughness: .3, envMapIntensity: 1 }), 0, -.28, 0);
    if (sp.cup) {
      const lm = std(acc, { roughness: .7, side: DoubleSide }), fm = new MeshPhysicalMaterial({ color: main, roughness: sp.gloss ? .3 : .8, clearcoat: sp.gloss ? .7 : 0 }), rm = std(0xc8283c, { roughness: .3 }), lg = new LatheGeometry([new Vector2(.01, 0), new Vector2(.7, 0), new Vector2(1, 1.15), new Vector2(.9, 1.15)], 24);
      { const a = .65, rc = D * 1.18 + 1.7, x = Math.cos(a) * rc, z = Math.sin(a) * rc; add(lg, lm, x, -.28, z); for (const [rr, yy, sc] of [[.95, 1.35, .55], [.72, 1.78, .6], [.45, 2.12, .65]]) { const m = add(new SphereGeometry(rr, 16, 10), fm, x, -.28 + yy, z, false); m.scale.set(1, sc, 1); } add(new SphereGeometry(.2, 10, 8), rm, x, -.28 + 2.45, z, false); }
    }
    for (let i = 0; i < sp.tiers; i++) {
      const r = D * Math.pow(.74, i), y0 = i * TH, y1 = y0 + TH;
      if (fin === 5) { add(tierGeo(sp.shape, r, TH * .5, .08, seg), surf(acc), 0, y0, 0); add(tierGeo(sp.shape, r, TH * .5, .08, seg), surf(main), 0, y0 + TH * .5, 0); }
      else if (fin === 4 && !round) { const n = 10; for (let k = 0; k < n; k++) add(tierGeo(sp.shape, r, TH / n + .02, .06, seg), surf(main.clone().lerp(acc, 1 - (k + .5) / n)), 0, y0 + k * TH / n, 0); }
      else { const g = tierGeo(sp.shape, r, TH, .28, seg); if (fin === 6 && round) ruffle(g, r, TH); if (fin === 4) colorize(g, t => main.clone().lerp(acc, 1 - t)); add(g, surf(main, fin === 4), 0, y0, 0); }
      if (dm) {
        const am = gloss(acc); add(tierGeo(sp.shape, r * 1.005, .26, .1, seg), am, 0, y1 - .26, 0);
        if (dm === 3) for (const q of perim(r, low ? 20 : 28)) { const m = add(new SphereGeometry(.3, 12, 8), am, q[0], y1 - .3, q[1], false); m.scale.set(1, .75, 1); }
        else for (const q of perim(r, low ? 22 : 34)) { const k = q[0] * 7 + q[1] * 13 + i; if (rnd(k) < (dm === 2 ? .12 : .3)) continue; const L = TH * (dm === 2 ? .4 + .5 * rnd(k + 3) : .18 + .45 * rnd(k + 3)); add(new CylinderGeometry(.17, .17, L, 10), am, q[0] + q[2] * .02, y1 - .2 - L / 2, q[1] + q[3] * .02, false); add(new SphereGeometry(.17, 10, 8), am, q[0] + q[2] * .02, y1 - .2 - L, q[1] + q[3] * .02, false); }
      }
      const bm = sp.border;
      if (bm === 2) add(tierGeo(sp.shape, r * 1.012, .55, .1, seg), std(acc, { roughness: .5 }), 0, y0 + .45, 0);
      if (bm === 4) for (const yy of [y0 + .05, y1 - .17]) add(tierGeo(sp.shape, r * 1.01, .1, .03, seg), new MeshStandardMaterial({ color: GOLD, metalness: .9, roughness: .25, envMapIntensity: 1 }), 0, yy, 0, false);
      if (bm === 1) { const pr = perim(r, NP), im = new InstancedMesh(new SphereGeometry(.2, 12, 8), new MeshPhysicalMaterial({ color: 0xfff6e6, roughness: .2, clearcoat: 1, envMapIntensity: 1 }), NP), d = new Object3D(); pr.forEach((q, k) => { d.position.set(q[0] + q[2] * .1, y0 + .36, q[1] + q[3] * .1); d.updateMatrix(); im.setMatrixAt(k, d.matrix); }); im.position.y = 0; G.add(im); }
      if (bm === 3) { const pr = perim(r, NP), sm = std(main, { roughness: .7 }), im = new InstancedMesh(new SphereGeometry(.36, 12, 8), sm, NP * 2), d = new Object3D(); let n = 0; pr.forEach(q => { for (const yy of [y1 - .02, y0 + .2]) { d.position.set(q[0] * 1.02, yy, q[1] * 1.02); d.scale.set(1, .7, 1); d.updateMatrix(); im.setMatrixAt(n++, d.matrix); } }); G.add(im); }
    }
    const rt = D * Math.pow(.74, sp.tiers - 1), yt = sp.tiers * TH, topC = dm ? acc : main, ink = (.3 * topC.r + .59 * topC.g + .11 * topC.b) > .45 ? "#4a2a1a" : "#fffaf0";
    if (tp.sprinkles) { const pal = ["#ffffff", "#f472a0", "#fad65a", "#5aa0e6", "#" + acc.getHexString()], im = new InstancedMesh(new CylinderGeometry(.045, .045, .34, 5), std(0xffffff), 60), d = new Object3D(); for (let i = 0; i < 60; i++) { const a = rnd(i * 2 + 1) * 6.283, rr = Math.sqrt(rnd(i * 2 + 2)) * .86 * f * rt; d.position.set(Math.cos(a) * rr, yt + .05, Math.sin(a) * rr); d.rotation.set(Math.PI / 2, 0, rnd(i + 9) * 3.14); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, new Color(pal[i % 5])); } G.add(im); }
    if (sp.msg && !tp.topper) { const w = 1.8 * f * rt, m = new Mesh(new PlaneGeometry(w, w / 2), std(0xffffff, { map: textTex(lines(sp.msg), { fill: ink }), transparent: true })); m.rotation.x = -Math.PI / 2; m.position.y = yt + .015; G.add(m); }
    if (tp.berries) { const lp = [new Vector2(0, 0), new Vector2(.2, .02), new Vector2(.36, .15), new Vector2(.42, .32), new Vector2(.38, .5), new Vector2(.26, .68), new Vector2(.1, .8), new Vector2(0, .85)], sg = new LatheGeometry(lp, 14), sm = std(0xc8283c, { roughness: .35 }), lm = std(0x3f8a3f), bm = std(0x3b3a78, { roughness: .45 }); for (let i = 0; i < 11; i++) { const a = i < 8 ? i / 8 * 6.283 + .3 : (i - 8) * 2.1, rr = i < 8 ? .72 * f * rt : .22 * rt, x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (i % 2) add(new SphereGeometry(.28, 12, 8), bm, x, yt + .26, z); else { add(sg, sm, x, yt, z); add(new ConeGeometry(.2, .14, 5), lm, x, yt + .88, z, false); } } }
    if (tp.macarons) { const pc = [0xf4aabe, 0xaae1c8, 0xc8b4eb, 0xfad782, 0xa0c8f0], cm = std(0xfff8ec); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .5, x = Math.cos(a) * .66 * f * rt, z = Math.sin(a) * .66 * f * rt, sm = std(pc[i], { roughness: .55 }); for (const yy of [.2, .52]) { const m = add(new SphereGeometry(.5, 16, 8), sm, x, yt + yy, z, false); m.scale.set(1, .42, 1); } add(new CylinderGeometry(.46, .46, .12, 16), cm, x, yt + .36, z, false); } }
    if (tp.flowers) { const pm2 = std(mixW(acc, .55), { roughness: .55 }), cm = std(mixW(acc, .3)), lm = std(0x4f8a4b); [-2.4, -1.2, .1].forEach((a, k) => { const x = Math.cos(a) * .5 * f * rt, z = Math.sin(a) * .5 * f * rt, gr = new Group(); for (const [cnt, ring, y, sc] of [[6, .42, .22, 1], [5, .26, .34, .85]]) for (let j = 0; j < cnt; j++) { const b = j / cnt * 6.283 + k, m = new Mesh(new SphereGeometry(.34, 10, 8), pm2); m.position.set(Math.cos(b) * ring, y, Math.sin(b) * ring); m.scale.set(sc, .6 * sc, sc); m.castShadow = !low; gr.add(m); } const c0 = new Mesh(new SphereGeometry(.2, 10, 8), cm); c0.position.y = .46; gr.add(c0); for (const sg of [-1, 1]) { const l = new Mesh(new SphereGeometry(.4, 8, 6), lm); l.scale.set(1.3, .25, .6); l.position.set(sg * .75, .1, 0); l.rotation.z = sg * .3; gr.add(l); } gr.position.set(x, yt, z); G.add(gr); }); }
    if (tp.candles) { const k = Math.min(1, rt / 3.5), wm = std(0xfffdf6), sm = std(acc), fm = new MeshStandardMaterial({ color: 0xffb938, emissive: 0xff9a1f, emissiveIntensity: 1.2 }); [[-1.1, .3], [0, -.5], [1.1, .3]].forEach(([x, z]) => { add(new CylinderGeometry(.14, .14, 2.2, 12), wm, x * k, yt + 1.1, z * k); for (const yy of [.5, 1, 1.5]) add(new CylinderGeometry(.148, .148, .18, 12), sm, x * k, yt + yy, z * k, false); add(new ConeGeometry(.12, .42, 8), fm, x * k, yt + 2.4, z * k, false); }); }
    if (tp.butterflies) { const ws = new Shape(); ws.moveTo(0, 0); ws.bezierCurveTo(.2, .6, 1, .9, 1.05, .3); ws.bezierCurveTo(1.1, -.1, .5, -.2, 0, 0); const wg = new ShapeGeometry(ws), wm = new MeshStandardMaterial({ color: mixW(acc, .3), roughness: .35, metalness: .25, side: DoubleSide, envMapIntensity: 1 }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .2, g = new Group(); for (const sg of [-1, 1]) { const w = new Mesh(wg, wm); w.scale.set(sg * .6, .6, .6); g.add(w); } g.rotation.set(-.6, rnd(i) * 6, 0); g.position.set(Math.cos(a) * .66 * f * rt, yt + .7 + (i % 2) * .4, Math.sin(a) * .66 * f * rt); G.add(g); } }
    if (tp.spheres) { const gm = new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: .22, envMapIntensity: 1.2 }); [[-.3, .2, .55], [.35, 0, .45], [0, -.45, .38], [.55, .4, .3], [-.5, -.2, .28]].forEach(([a, b, r]) => add(new SphereGeometry(r, 20, 14), gm, a * rt * f, yt + r * .9, b * rt * f)); }
    if (tp.shells) { const fs = new Shape(); fs.moveTo(0, 0); fs.absarc(0, 0, .55, 0, Math.PI, false); fs.closePath(); const fg = new ShapeGeometry(fs), fm = new MeshStandardMaterial({ color: 0xf6c0cf, roughness: .4, side: DoubleSide }), st = new Shape(); for (let j = 0; j < 10; j++) { const r = j % 2 ? .22 : .5, a = j * .6283 - 1.5708; j ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); } st.closePath(); const sg = new ExtrudeGeometry(st, { depth: .08, bevelEnabled: false }), sm = std(0xf7d663, { roughness: .35 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .4, x = Math.cos(a) * .62 * f * rt, z = Math.sin(a) * .62 * f * rt; if (i % 2) { const m = add(fg, fm, x, yt + .02, z, false); m.rotation.set(-1.2, -a, 0); } else { const m = add(sg, sm, x, yt + .06, z, false); m.rotation.x = -1.4; } } }
    const stick = (x, h) => add(new CylinderGeometry(.06, .06, h, 8), new MeshStandardMaterial({ color: GOLD, metalness: .9, roughness: .3 }), x, yt + h / 2, 0, false);
    if (tp.cross) { const gm = new MeshStandardMaterial({ color: GOLD, metalness: .9, roughness: .25, envMapIntensity: 1.2 }); add(new BoxGeometry(.32, 2, .14), gm, 0, yt + 2.4, -.1); add(new BoxGeometry(1.2, .3, .14), gm, 0, yt + 2.8, -.1); stick(0, 1.4); }
    if (sp.num) { const m = new Mesh(new PlaneGeometry(2.4, 2.4), std(0xffffff, { map: textTex([sp.num], { w: 256, h: 256, size: 220, fill: "#d9b25f", stroke: "#7a5a1c" }), transparent: true, alphaTest: .2, side: DoubleSide, roughness: .35, metalness: .25 })); m.position.set(.3 * f * rt, yt + 2.6, .2); G.add(m); const s2 = stick(.3 * f * rt, 1.5); s2.position.z = .2; }
    if (tp.topper) { const cm = std(0xfffaf0), fm = std(0xffffff, { map: textTex(lines(sp.msg || "Happy Birthday"), { w: 512, h: 200, italic: true, fill: "#" + acc.clone().multiplyScalar(.6).getHexString() }) }), pl = new Mesh(new BoxGeometry(4.4, 1.7, .12), [cm, cm, cm, cm, fm, cm]); pl.position.set(0, yt + 2.5, -.2); pl.castShadow = !low; G.add(pl); for (const x of [-.9, .9]) { const s2 = stick(x, 1.7); s2.position.z = -.2; } }
    return G;
  }
  let dims = { H: 10, R: 4 };
  function fit(sp) {
    const tp = sp.top || {}, extra = tp.topper || tp.candles || tp.cross || sp.num ? 4 : tp.flowers || tp.berries || tp.macarons || tp.butterflies || tp.spheres || tp.shells ? 1.8 : .6;
    const H = sp.tiers * TH + extra, R = Math.max(sp.d / 2 * (sp.shape === "square" ? 1.5 : 1.2), sp.cup ? sp.d / 2 * 1.18 + 2.9 : 0), tgt = H * .46, rad = Math.hypot(R * 1.1, H / 2 + .4), dist = rad / Math.sin(cam.fov * Math.PI / 360) * 1.02, el = .4;
    cam.position.set(0, tgt + dist * Math.sin(el), dist * Math.cos(el)); cam.lookAt(0, tgt, 0); cam.updateProjectionMatrix();
    const sc = sun.shadow.camera, b = R * 2; sc.left = -b; sc.right = b; sc.top = b; sc.bottom = -b; sc.updateProjectionMatrix(); dims = { H, R };
  }
  return {
    update(sp) { if (cake) { scene.remove(cake); dispose(cake); } cake = build(sp); scene.add(cake); fit(sp); },
    render(th) { if (cake) cake.rotation.y = th; renderer.render(scene, cam); },
    resize(px) { renderer.setPixelRatio(1); renderer.setSize(px, px, false); },
    snapshot() { const r = cake ? cake.rotation.y : 0; if (cake) cake.rotation.y = .55; renderer.render(scene, cam); const o = document.createElement("canvas"); o.width = o.height = 480; const g = o.getContext("2d"); g.fillStyle = "#efe4d0"; g.fillRect(0, 0, 480, 480); g.drawImage(canvas, 0, 0, 480, 480); if (cake) cake.rotation.y = r; return o.toDataURL("image/jpeg", .72); },
    dispose() { if (cake) dispose(cake); renderer.dispose(); }
  };
}
