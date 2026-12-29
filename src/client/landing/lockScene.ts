/** The hero object: a three-ring combination lock (grade, age, country). Loaded lazily so three.js never blocks first paint. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export interface Ring { labels: string[]; index: number; width: number }
export interface LockScene {
  set(ring: number, index: number): void;
  dispose(): void;
}

const R = 1.3;
const FACETS = 12;
const STEP = (Math.PI * 2) / FACETS;
const FACE_H = 2 * R * Math.tan(STEP / 2);
const GAP = 0.3;

function label(text: string, w: number) {
  const c = document.createElement("canvas");
  c.height = 160;
  c.width = Math.round((160 * w) / FACE_H);
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4f4f6";
  g.textAlign = "center";
  g.textBaseline = "middle";
  let size = 112;
  do g.font = `500 ${size}px Geist, Onest, system-ui, sans-serif`;
  while (g.measureText(text).width > c.width - 44 && (size -= 4) > 40);
  g.fillText(text, c.width / 2, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function createLock(
  canvas: HTMLCanvasElement,
  rings: Ring[],
  opts: { still: boolean; onPick(ring: number, index: number): void; onLayout(cols: { left: number; width: number }[]): void },
): LockScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  const camera = new THREE.PerspectiveCamera(20, 2, 0.1, 100);

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(0, 8, 2.5);
  const blue = new THREE.PointLight(0x3f7bff, 90, 0, 2);
  blue.position.set(-6.5, 1.2, 2.4);
  const amber = new THREE.PointLight(0xffa62b, 80, 0, 2);
  amber.position.set(6.5, -1, 2.4);
  scene.add(key, blue, amber);

  const lock = new THREE.Group();
  scene.add(lock);
  const black = new THREE.MeshPhysicalMaterial({ color: 0x0c0c10, metalness: 0.5, roughness: 0.46, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0x8b8e98, metalness: 1, roughness: 0.28 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf5b84a, metalness: 0.8, roughness: 0.3, emissive: 0x7a4a00, emissiveIntensity: 0.6 });

  const total = rings.reduce((a, r) => a + r.width, 0) + GAP * (rings.length - 1);
  const cyl = (r: number, h: number, mat: THREE.Material, x: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64), mat);
    m.rotation.z = Math.PI / 2;
    m.position.x = x;
    lock.add(m);
    return m;
  };

  let x = -total / 2;
  const drums = rings.map((ring, n) => {
    const group = new THREE.Group();
    const cx = x + ring.width / 2;
    group.position.x = cx;
    x += ring.width + GAP;
    if (n < rings.length - 1) cyl(R * 0.82, GAP, steel, x - GAP / 2);
    const geo = new RoundedBoxGeometry(ring.width, FACE_H - 0.035, 0.2, 4, 0.05);
    const plane = new THREE.PlaneGeometry(ring.width - 0.12, FACE_H - 0.06);
    const texts = new Map<string, THREE.CanvasTexture>();
    const faces: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < FACETS; i++) {
      const word = ring.labels[i % ring.labels.length];
      if (!texts.has(word)) texts.set(word, label(word, ring.width - 0.12));
      const holder = new THREE.Group();
      holder.rotation.x = -i * STEP;
      const slab = new THREE.Mesh(geo, black);
      slab.position.z = R - 0.1;
      const mat = new THREE.MeshBasicMaterial({ map: texts.get(word), transparent: true, depthWrite: false, toneMapped: false });
      const face = new THREE.Mesh(plane, mat);
      face.position.z = R + 0.006;
      holder.add(slab, face);
      group.add(holder);
      faces.push(mat);
    }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.16, R - 0.16, ring.width - 0.04, 48), black);
    core.rotation.z = Math.PI / 2;
    group.add(core);
    lock.add(group);
    const start = ring.index * STEP;
    return { group, faces, cx, width: ring.width, angle: start, target: start, v: 0, from: start - Math.PI * 2 * (1 + n * 0.5), dur: 1.0 + n * 0.45 };
  });

  // end caps and the axle
  for (const side of [-1, 1]) {
    cyl(R * 1.04, 0.34, black, side * (total / 2 + 0.22));
    cyl(R * 0.62, 0.1, steel, side * (total / 2 + 0.43));
    cyl(R * 0.2, 0.34, gold, side * (total / 2 + 0.58));
  }
  // the reading line: two thin gold rails above and below the chosen row
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new RoundedBoxGeometry(total + 0.1, 0.028, 0.028, 2, 0.012), gold);
    rail.position.set(0, side * (FACE_H / 2 + 0.01), R + 0.07);
    lock.add(rail);
  }

  const span = total + 1.7;
  const size = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const zoom = canvas.getBoundingClientRect().width / w || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio * zoom, 2.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = Math.tan((camera.fov * Math.PI) / 360);
    camera.position.z = Math.max(span / 2 / (t * camera.aspect), (R * 1.14) / t) + R;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.render(scene, camera); // resizing clears the canvas: repaint in the same frame
    const at = (px: number) => (new THREE.Vector3(px, 0, R).project(camera).x + 1) / 2;
    opts.onLayout(drums.map((d) => ({ left: at(d.cx - d.width / 2) * 100, width: (at(d.cx + d.width / 2) - at(d.cx - d.width / 2)) * 100 })));
    wake();
  };

  let raf = 0;
  let prev = 0;
  let born = -1;
  let yaw = 0;
  let yawTo = 0;
  let visible = false; // the rings spin in when the lock is first scrolled into view
  const frame = (now: number) => {
    raf = 0;
    // real elapsed time, integrated in small steps, so slow devices settle as fast as quick ones
    const dt = Math.min((now - prev) / 1000 || 0.016, 0.25);
    prev = now;
    if (born < 0) born = now;
    const age = (now - born) / 1000;
    let moving = false;
    for (const d of drums) {
      if (!opts.still && age < d.dur) {
        const p = 1 - Math.pow(1 - age / d.dur, 2.4);
        const a = d.from + (d.target - d.from) * p;
        d.v = (a - d.angle) / dt;
        d.v = Math.min(d.v, 3); // arrive with a small overshoot, then click into place
        d.angle = a;
        moving = true;
      } else {
        for (let left = dt; left > 0; left -= 1 / 120) {
          const h = Math.min(left, 1 / 120);
          d.v += (d.target - d.angle) * 380 * h;
          d.v *= Math.exp(-24 * h);
          d.angle += d.v * h;
        }
        if (Math.abs(d.v) > 0.002 || Math.abs(d.target - d.angle) > 0.001) moving = true;
        else d.angle = d.target;
      }
      if (opts.still) d.angle = d.target;
      d.group.rotation.x = d.angle;
      d.faces.forEach((m, i) => (m.opacity = 0.16 + 0.84 * Math.pow(Math.max(0, Math.cos(i * STEP - d.angle)), 7)));
    }
    yaw += (yawTo - yaw) * Math.min(1, dt * 6);
    if (Math.abs(yawTo - yaw) > 0.0005) moving = true;
    lock.rotation.set(0, -0.09 + yaw, 0);
    renderer.render(scene, camera);
    if (moving && visible) raf = requestAnimationFrame(frame);
  };
  function wake() {
    if (!raf && visible) {
      prev = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  const set = (n: number, index: number) => {
    const d = drums[n];
    const len = rings[n].labels.length;
    const current = Math.round(d.target / STEP);
    let delta = (((index - current) % len) + len) % len;
    if (delta > len / 2) delta -= len;
    if (delta) d.target = (current + delta) * STEP;
    wake();
  };

  /* drag a ring up or down; a plain click moves it one step */
  let drag: { n: number; y: number; from: number; moved: boolean } | null = null;
  const ringAt = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -(((e.clientY - b.top) / b.height) * 2 - 1)), camera);
    const hit = ray.intersectObjects(drums.map((d) => d.group), true)[0];
    return hit ? drums.findIndex((d) => d.group.getObjectById(hit.object.id)) : -1;
  };
  const pick = (n: number, step: number) => {
    const len = rings[n].labels.length;
    opts.onPick(n, ((step % len) + len) % len);
  };
  const down = (e: PointerEvent) => {
    const n = ringAt(e);
    if (n < 0) return;
    drag = { n, y: e.clientY, from: drums[n].target, moved: false };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    if (e.pointerType === "mouse" && !opts.still) yawTo = ((e.clientX - b.left) / b.width - 0.5) * 0.14;
    if (drag) {
      const dy = e.clientY - drag.y;
      if (Math.abs(dy) > 5) drag.moved = true;
      drums[drag.n].target = drag.from + (dy / (b.height / 3.4)) * STEP;
    } else canvas.style.cursor = ringAt(e) >= 0 ? "grab" : "default";
    wake();
  };
  const up = () => {
    if (!drag) return;
    const d = drums[drag.n];
    const step = drag.moved ? Math.round(d.target / STEP) : Math.round(drag.from / STEP) + 1;
    d.target = step * STEP;
    pick(drag.n, step);
    drag = null;
    wake();
  };
  const leave = () => ((yawTo = 0), wake());
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", leave);

  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    wake();
  });
  io.observe(canvas);
  size();

  return {
    set,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointerleave", leave);
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
