import * as THREE from "three";

/** One scroll-driven story: a boulder (everything scattered) breaks open, the pieces become islands
 *  (what suits you), and the islands line up into a stair (your plan). All geometry is made here. */
export interface Scene3D {
  setProgress(p: number): void;
  dispose(): void;
}
export type Pin = { el: HTMLElement; island: number; from: number; to: number };

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ramp = (p: number, a: number, b: number) => {
  const x = clamp((p - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function random(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

/** A rock: an icosahedron pushed in and out by a few overlapping waves. */
function rockGeometry(rand: () => number, detail: number, flatTop: boolean) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const waves = Array.from({ length: 5 }, (_, i) => ({ d: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), f: 1.6 + i * 1.3, p: rand() * 6.28, a: 0.2 / (i * 0.7 + 1) }));
  const colors: number[] = [];
  const v = new THREE.Vector3();
  const dark = new THREE.Color("#222943");
  const stone = new THREE.Color("#525d85");
  const moss = new THREE.Color("#3f63d8");
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let r = 1;
    for (const w of waves) r += Math.abs(Math.sin(v.dot(w.d) * w.f * 2 + w.p)) * w.a - w.a * 0.5;
    v.multiplyScalar(r);
    if (flatTop && v.y > 0.35) v.y = 0.35 + (v.y - 0.35) * 0.18;
    pos.setXYZ(i, v.x, v.y, v.z);
    const top = clamp((v.y / r - 0.05) * 2.2);
    const c = dark.clone().lerp(stone, rand() * 0.8).lerp(moss, top * (0.35 + rand() * 0.65));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** Small glowing blades on the upward faces, the "living" part of each rock. */
function addGrowth(mesh: THREE.Mesh, rand: () => number, count: number, blade: THREE.BufferGeometry, material: THREE.Material) {
  const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
  const normal = mesh.geometry.attributes.normal as THREE.BufferAttribute;
  const tops: number[] = [];
  for (let i = 0; i < pos.count; i++) if (normal.getY(i) > 0.55 && pos.getY(i) > 0) tops.push(i);
  if (!tops.length) return;
  const inst = new THREE.InstancedMesh(blade, material, count);
  const o = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const k = tops[Math.floor(rand() * tops.length)]!;
    o.position.set(pos.getX(k) + (rand() - 0.5) * 0.12, pos.getY(k), pos.getZ(k) + (rand() - 0.5) * 0.12);
    o.rotation.set((rand() - 0.5) * 0.7, rand() * 6.28, (rand() - 0.5) * 0.7);
    o.scale.setScalar(0.5 + rand());
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
    inst.setColorAt(i, color.setHSL(0.62 + rand() * 0.02, 0.9, 0.45 + rand() * 0.35));
  }
  mesh.add(inst);
}

export function createScene(canvas: HTMLCanvasElement, pins: Pin[], calm: boolean): Scene3D {
  const small = window.innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.25 : 1.75));
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#04050b", 14, 34);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);

  scene.add(new THREE.HemisphereLight("#b4c6ff", "#141a38", 1.6));
  const key = new THREE.DirectionalLight("#ffffff", 2.4);
  key.position.set(4, 8, 6);
  const rim = new THREE.DirectionalLight("#4d76ff", 3.2);
  rim.position.set(-7, 1, -5);
  const core = new THREE.PointLight("#4566d6", 0, 16, 1.6);
  scene.add(key, rim, core);

  const rand = random(20261227);
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.08, flatShading: true });
  const blade = new THREE.ConeGeometry(0.014, 0.13, 3);
  blade.translate(0, 0.06, 0);
  const glow = new THREE.MeshBasicMaterial({ toneMapped: false });
  const rock = (detail: number, flat: boolean, growth: number) => {
    const m = new THREE.Mesh(rockGeometry(rand, detail, flat), stone);
    addGrowth(m, rand, Math.round(growth * (small ? 0.35 : 1)), blade, glow);
    scene.add(m);
    return m;
  };

  // the boulder is many chunks packed around a centre, so it can open from the inside
  const N = 22;
  const chunks = Array.from({ length: N }, (_, i) => {
    const y = 1 - (i / (N - 1)) * 2;
    const a = i * 2.39996;
    const dir = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
    const m = rock(small ? 3 : 4, false, y > 0.1 ? 260 : 40);
    return { m, dir, size: 1.05 + rand() * 0.5, spin: new THREE.Vector3(rand(), rand(), rand()).multiplyScalar(2) };
  });
  const orbit = Array.from({ length: 5 }, (_, i) => {
    const m = rock(3, false, 70);
    const spots: [number, number, number][] = [[-7, -2.4, 0], [6.6, -2.8, 2], [5.8, 3.4, -4], [-4.8, 4, -6], [9, 0.6, -7]];
    return { m, at: new THREE.Vector3(...spots[i]!), size: [0.9, 1.15, 0.6, 0.45, 0.8][i]! };
  });
  const STEPS = 5;
  const islands = Array.from({ length: STEPS }, () => rock(small ? 4 : 5, true, 900));
  // where each island floats while matching, then its place in the stair
  const float: [number, number, number][] = [[-4.2, -0.6, -1], [0.4, -2.4, 1], [4.4, -0.3, -2], [-2.2, 0.9, -8], [7, -3, -6]];
  const stair: [number, number, number][] = [[-5.2, -3.5, 1], [-2.6, -2.5, 0], [0, -1.5, -1], [2.7, -0.6, -2], [5.6, 0.3, -3]];

  const dust = new THREE.BufferGeometry();
  dust.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: (small ? 250 : 700) * 3 }, () => (rand() - 0.5) * 30), 3));
  const specks = new THREE.Points(dust, new THREE.PointsMaterial({ color: "#4566d6", size: 0.035, transparent: true, opacity: 0.65 }));
  scene.add(specks);

  let target = 0;
  let p = 0;
  let w = 1;
  let h = 1;
  let raf = 0;
  let visible = true;
  const v = new THREE.Vector3();
  const resize = () => {
    w = canvas.clientWidth || 1;
    h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const frame = (ms: number) => {
    raf = visible ? requestAnimationFrame(frame) : 0;
    const t = calm ? 0 : ms / 1000;
    p += (target - p) * (calm ? 1 : 0.09);
    const narrow = camera.aspect < 0.9;
    const open = ramp(p, 0.16, 0.46);
    const gone = ramp(p, 0.4, 0.56);
    const arrive = ramp(p, 0.42, 0.6);
    const climb = ramp(p, 0.68, 0.86);

    // boulder: sits beside the headline, moves to the middle, opens, and the camera goes through it
    const centre = new THREE.Vector3(mix(narrow ? 0 : 3.4, 0, ramp(p, 0.04, 0.24)), mix(narrow ? -2.6 : 0, 0, ramp(p, 0.04, 0.24)), 0);
    for (const c of chunks) {
      const out = 1.55 + open * 6.5 + gone * 9;
      c.m.position.copy(c.dir).multiplyScalar(out).applyAxisAngle(THREE.Object3D.DEFAULT_UP, t * 0.06 + p * 2.2).add(centre);
      c.m.rotation.set(c.spin.x + open * c.spin.y, c.spin.y + t * 0.04, c.spin.z + open * c.spin.x);
      c.m.scale.setScalar(c.size * (narrow ? 0.78 : 1) * (1 - gone * 0.92));
      c.m.visible = gone < 0.995;
    }
    core.position.copy(centre);
    core.intensity = 60 * open * (1 - gone);
    orbit.forEach((o, i) => {
      o.m.position.copy(o.at);
      o.m.position.y += Math.sin(t * 0.5 + i * 1.7) * 0.25 + p * (i % 2 ? 4 : -3);
      o.m.position.z += p * 7;
      o.m.rotation.set(i + t * 0.05, i * 2 + t * 0.08, 0);
      o.m.scale.setScalar(o.size * (narrow ? 0.6 : 1) * (1 - ramp(p, 0.3, 0.5)));
    });
    islands.forEach((m, i) => {
      const a = float[i]!;
      const b = stair[i]!;
      const squeeze = narrow ? 0.4 : 1;
      m.position.set(mix(a[0], b[0], climb) * squeeze, mix(a[1], b[1], climb) * (narrow ? 1.25 : 1) + Math.sin(t * 0.6 + i * 2) * 0.12 * (1 - climb) - (1 - arrive) * 5, mix(a[2], b[2], climb) - (1 - arrive) * 6);
      m.rotation.y = i * 1.3 + (1 - climb) * t * 0.05;
      const s = (i < 3 ? 1.55 : 1.1) * arrive * (narrow ? 0.62 : 1);
      m.scale.set(mix(s, 1.35 * (narrow ? 0.62 : 1), climb), mix(s, 1, climb) * arrive, mix(s, 1.35 * (narrow ? 0.62 : 1), climb));
      m.visible = arrive > 0.01;
    });
    specks.rotation.y = t * 0.012 + p * 0.5;

    const near = ramp(p, 0.08, 0.34) * (1 - ramp(p, 0.42, 0.58));
    camera.position.set(0, mix(0.4, 1.6, climb), (narrow ? 19 : 14) - near * 8 + climb * 1.2);
    camera.lookAt(0, mix(0, 0.2, climb), 0);
    renderer.render(scene, camera);

    for (const pin of pins) {
      const m = islands[pin.island]!;
      v.copy(m.position);
      v.y += m.scale.y * 0.75;
      v.project(camera);
      const on = p > pin.from && p < pin.to;
      pin.el.style.opacity = on ? "1" : "0";
      pin.el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    }
  };

  const seen = new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  });
  seen.observe(canvas);
  window.addEventListener("resize", resize);
  resize();
  raf = requestAnimationFrame(frame);

  return {
    setProgress: (x) => (target = clamp(x)),
    dispose: () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      window.removeEventListener("resize", resize);
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      stone.dispose();
      glow.dispose();
      renderer.dispose();
    },
  };
}
