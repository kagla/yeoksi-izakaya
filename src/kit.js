// 장면을 만드는 데 되풀이해 쓰는 도구: 화면, 재질, 모양, 사람, 카메라, 손동작
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, Group, Mesh, Vector3, CanvasTexture, SRGBColorSpace, PMREMGenerator, RepeatWrapping,
  ACESFilmicToneMapping, PCFShadowMap, MeshStandardMaterial, MeshBasicMaterial, SpriteMaterial, Sprite, AdditiveBlending,
  BoxGeometry, PlaneGeometry, CylinderGeometry, SphereGeometry, CapsuleGeometry, TubeGeometry, CatmullRomCurve3, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function kit(canvas, { still, onLost, exposure = 1, env = 0.35, fov = 30, seed = 7 }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = exposure; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(fov, 1, 0.1, 160);
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = env; pm.dispose();
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
  const mats = new Map();
  const mat = (color, roughness = 0.85, extra) => { const key = color + '/' + roughness + JSON.stringify(extra || 0); if (!mats.has(key)) mats.set(key, new MeshStandardMaterial({ color, roughness, ...extra })); return mats.get(key); };
  const lit = (color, power, extra) => mat(color, 0.6, { emissive: color, emissiveIntensity: power, ...extra });
  const add = (geometry, material, x = 0, y = 0, z = 0, parent = scene, cast = true) => { const m = new Mesh(geometry, typeof material === 'number' ? mat(material) : material); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
  const group = (x = 0, y = 0, z = 0, turn = 0, parent = scene) => { const g = new Group(); g.position.set(x, y, z); g.rotation.y = turn; parent.add(g); return g; };
  const box = (w, h, d, c, x, y, z, parent, cast) => add(new BoxGeometry(w, h, d), c, x, y, z, parent, cast);
  const soft = (w, h, d, c, x, y, z, parent, r = 0.04) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), c, x, y, z, parent);
  const tube = (r, h, c, x, y, z, parent, r2 = r, n = 16, cast) => add(new CylinderGeometry(r2, r, h, n), c, x, y, z, parent, cast);
  const ball = (r, c, x, y, z, parent, cast) => add(new SphereGeometry(r, 18, 13), c, x, y, z, parent, cast);
  const pipe = (points, r, c, parent, n = 24) => add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', 0.12), n, r, 8), c, 0, 0, 0, parent);
  const paint = (w, h, draw, repeat) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; return t; };
  // 벽돌이나 나무 무늬가 크기와 상관없이 같은 간격으로 나오는 상자. unit 은 무늬 한 장이 덮는 길이
  const slab = (w, h, d, m, unit, x, y, z, parent, cast) => { const g = new BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const nx = Math.abs(n.getX(i)) > 0.5, ny = Math.abs(n.getY(i)) > 0.5; uv.setXY(i, uv.getX(i) * (nx ? d : w) / unit, uv.getY(i) * (ny ? d : h) / unit); } return add(g, m, x, y, z, parent, cast); };
  const words = (w, h, bg, draw) => new MeshBasicMaterial({ map: paint(w, h, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, w, h); }), transparent: !bg });
  const glow = paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const halo = (x, y, z, size, color, parent = scene, opacity = 0.6) => { const s = new Sprite(new SpriteMaterial({ map: glow, color, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false })); s.position.set(x, y, z); s.scale.setScalar(size); parent.add(s); return s.material; };
  const pool = (x, z, w, d, color, opacity, parent = scene, y = 0.02) => { const p = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: glow, color, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false })); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); parent.add(p); return p.material; };
  const puff = (color) => { const s = new Sprite(new SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); return s; };

  // 사람. 바닥(앉으면 의자 높이)에 놓고, arms 로 두 팔을 드는 각도를 정한다
  const person = (x, y, z, turn, { top = 0x3b6ea5, bottom = 0x2d3444, skin = 0xf0c09a, hair = 0x2a1d18, apron, sit, hat, bun, arms = [-0.35, -0.35], k = 1 } = {}, parent = scene) => {
    const p = group(x, y, z, turn, parent); p.scale.setScalar(k); const c = mat(top), b = mat(bottom), s = mat(skin, 0.7), h = mat(hair, 0.9), up = sit ? 0 : 0.78;
    for (const q of [-1, 1]) { const leg = group(q * 0.09, up, 0, 0, p); if (sit) { const a = add(new CapsuleGeometry(0.075, 0.32, 4, 10), b, 0, 0.07, 0.18, leg); a.rotation.x = Math.PI / 2; add(new CapsuleGeometry(0.06, 0.34, 4, 10), b, 0, -0.18, 0.37, leg); soft(0.11, 0.08, 0.22, 0x2a2423, 0, -0.42, 0.42, leg); } else { add(new CapsuleGeometry(0.075, 0.6, 4, 10), b, 0, -0.36, 0, leg); soft(0.12, 0.08, 0.24, 0x2a2423, 0, -0.74, 0.04, leg); } }
    const body = group(0, up, 0, 0, p); const t = add(new CapsuleGeometry(0.17, 0.34, 6, 16), c, 0, 0.3, 0, body); t.scale.set(1.08, 1, 0.78);
    if (apron) { const a = add(new CapsuleGeometry(0.172, 0.3, 6, 16), mat(apron), 0, 0.2, 0.012, body); a.scale.set(1.02, 0.98, 0.8); if (!sit) add(new CylinderGeometry(0.185, 0.21, 0.42, 18, 1), mat(apron), 0, -0.1, 0, body).scale.z = 0.82; }
    tube(0.055, 0.1, s, 0, 0.62, 0, body); const head = group(0, 0.77, 0.01, 0, body); add(new SphereGeometry(0.128, 20, 16), s, 0, 0, 0, head).scale.set(0.95, 1.08, 0.98);
    add(new SphereGeometry(0.139, 20, 14, 0, Math.PI * 2, 0, 1.75), h, 0, 0.018, -0.018, head).rotation.x = -0.42; for (const q of [-1, 1]) { ball(0.014, 0x241a18, q * 0.045, 0.0, 0.122, head, false); ball(0.022, s, q * 0.122, -0.01, 0, head, false); } if (bun) ball(0.065, h, 0, 0.1, -0.13, head);
    if (hat) { tube(0.138, 0.1, hat, 0, 0.11, 0, head, 0.13, 20); }
    const hands = arms.map((a, i) => { const q = i ? 1 : -1, arm = group(q * 0.2, 0.46, 0, 0, body); add(new CapsuleGeometry(0.05, 0.2, 4, 10), c, 0, -0.12, 0, arm); const low = group(0, -0.25, 0, 0, arm); add(new CapsuleGeometry(0.04, 0.2, 4, 10), s, 0, -0.1, 0, low); ball(0.05, s, 0, -0.24, 0, low); arm.rotation.set(a, 0, q * 0.12); low.rotation.x = Math.min(0, a * 0.9); arm.low = low; return arm; });
    return { p, body, head, hands };
  };

  // 움직이지 않는 부품은 재질별로 한 덩어리로 합쳐 휴대폰의 부담을 줄인다
  const merge = (moving = []) => {
    scene.updateMatrixWorld(true); const skip = new Set(moving), lists = new Map();
    const collect = (node) => { if (skip.has(node)) return; if (node.isMesh && !node.isInstancedMesh && !node.material.transparent && node.visible) { const key = node.material.uuid + node.castShadow; if (!lists.has(key)) lists.set(key, []); lists.get(key).push(node); } node.children.forEach(collect); }; collect(scene);
    for (const list of lists.values()) { if (list.length < 2) continue; const parts = list.map((m) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.clearGroups(); return g.applyMatrix4(m.matrixWorld); }); const whole = new Mesh(mergeGeometries(parts), list[0].material); whole.castShadow = list[0].castShadow; whole.receiveShadow = true; scene.add(whole); list.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); }); parts.forEach((g) => g.dispose()); }
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  };

  /* 카메라. view 는 { at:[x,y,z], yaw, pitch, far, side, up } 이고 바꾸면 천천히 옮겨 간다 */
  const run = ({ view, narrow, step, limit = [0.4, 0.4, 0.08, 0.25], intro: from = [0.3, 0.06, 1.25] }) => {
    const now = {}, copy = (v) => Object.assign(now, { x: v.at[0], y: v.at[1], z: v.at[2], yaw: v.yaw, pitch: v.pitch, far: v.far, side: v.side || 0, up: v.up || 0 });
    let goal = view, yaw = 0, pitch = 0, wantYaw = 0, wantPitch = 0, hoverX = 0, hoverY = 0, intro = still ? 1 : 0, wide = true, W = 1, H = 1, time = 0, last = 0, frame = 0, visible = true, dead = false, first = true;
    const pickView = (v) => (wide || !v.narrow ? v : { ...v, ...v.narrow });
    const place = () => { const e = 1 - Math.pow(1 - intro, 3), a = now.yaw + yaw - (1 - e) * from[0], p = now.pitch + pitch + (1 - e) * from[1], r = now.far * (1 + (1 - e) * (from[2] - 1)); camera.position.set(now.x + Math.sin(a) * Math.cos(p) * r, now.y + Math.sin(p) * r, now.z + Math.cos(a) * Math.cos(p) * r); camera.lookAt(now.x, now.y, now.z); camera.setViewOffset(W, H, now.side * W, now.up * H, W, H); };
    const tick = (dt) => { time += dt; intro = Math.min(1, intro + dt / 2.6); const k = 1 - Math.exp(-dt * 6), m = 1 - Math.exp(-dt * 3.2), v = pickView(goal); yaw += (wantYaw + hoverX * limit[0] * 0.18 - yaw) * k; pitch += (wantPitch + hoverY * 0.02 - pitch) * k; [['x', v.at[0]], ['y', v.at[1]], ['z', v.at[2]], ['yaw', v.yaw], ['pitch', v.pitch], ['far', v.far], ['side', v.side || 0], ['up', v.up || 0]].forEach(([n, t]) => { now[n] += (t - now[n]) * m; }); step(dt, time); };
    const draw = () => { place(); renderer.render(scene, camera); };
    const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; W = w; H = h; wide = w / h > 1.05; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, wide ? 1.75 : 2)); renderer.setSize(w, h, false); camera.aspect = w / h; if (first || still) { copy(pickView(goal)); first = false; } camera.updateProjectionMatrix(); draw(); };
    const loop = (t) => { frame = 0; const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; tick(dt); draw(); wake(); };
    const wake = () => { if (!still && visible && !dead && !document.hidden && !frame) frame = requestAnimationFrame(loop); };
    const settle = () => { if (still) { copy(pickView(goal)); for (let i = 0; i < 70; i++) tick(0.05); draw(); } else wake(); };
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: wantYaw, pitch: wantPitch, id: e.pointerId }; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); if (drag && drag.id === e.pointerId) { wantYaw = Math.max(-limit[0], Math.min(limit[1], drag.yaw - (e.clientX - drag.x) / r.width * 1.6)); if (e.pointerType === 'mouse') wantPitch = Math.max(-limit[2], Math.min(limit[3], drag.pitch + (e.clientY - drag.y) / r.height * 0.7)); if (still) settle(); } else if (e.pointerType === 'mouse' && !still) { hoverX = -((e.clientX - r.left) / r.width - 0.5) * 2; hoverY = ((e.clientY - r.top) / r.height - 0.5) * 2; } });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, () => { drag = null; });
    canvas.addEventListener('webglcontextlost', () => { dead = true; if (onLost) onLost(); });
    document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); }); new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); wake(); }).observe(canvas); new ResizeObserver(resize).observe(canvas); resize(); settle();
    return { go(v) { goal = v; wantYaw = wantPitch = 0; settle(); }, settle, jump(s) { for (let i = 0; i < s * 20; i++) tick(0.05); draw(); }, get info() { return renderer.info.render; }, get wide() { return wide; } };
  };
  return { renderer, scene, camera, rnd, pick, mat, lit, add, group, box, soft, tube, ball, pipe, paint, slab, words, glow, halo, pool, puff, person, merge, run, Color, Fog, TorusGeometry };
}
