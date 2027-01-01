import { useEffect, useRef } from "react";
import * as THREE from "three";

const TRAIL = 16;
const VERT = `
attribute vec3 aDir;
attribute vec4 aRand;
uniform vec3 uTrail[${TRAIL}];
uniform float uTime, uSpeed, uSize, uPx;
varying vec3 vColor;

vec3 wave(vec3 p, float t){
  return vec3(sin(p.y*2.3+t)+sin(p.z*3.7-t*.7), sin(p.z*2.9+t*.8)+sin(p.x*3.1+t*.5), sin(p.x*2.1-t*.6)+sin(p.y*4.1+t))*.5;
}
float relief(vec3 d, float t){
  vec3 q = d + wave(d*1.3, t*.35)*.55;
  return sin(q.x*3.1+t*.3)*sin(q.y*2.7-t*.25)*sin(q.z*3.4+t*.2) + .45*sin(q.x*7.0+q.y*5.0)*sin(q.z*6.0-t*.4);
}
void main(){
  vec3 d = aDir;
  float t = uTime;
  float h = relief(d, t);
  // most grains sit on the skin, some fill the inside
  float shell = 1.0 - pow(aRand.x, 3.0)*.55;
  vec3 local = d * uSize * shell * (1.0 + h*.42);
  local.x *= 1.22;
  float a = t*.12; mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a));
  local.xz = r*local.xz;

  // grains lag behind the cursor by different amounts: moving stretches the body into a stream
  float lag = pow(aRand.y, 2.2) * ${TRAIL - 1}.0;
  int i = int(floor(lag));
  int j = min(i + 1, ${TRAIL - 1});
  vec3 centre = mix(uTrail[i], uTrail[j], fract(lag));

  float burst = uSpeed * (.25 + aRand.z*aRand.z*1.6);
  vec3 scatter = wave(local*2.2 + aRand.xyz*6.0, t*1.6);
  vec3 p = centre + local + (d*.6 + scatter) * burst * uSize;
  // a few loose grains always drift around the body
  if (aRand.w > .965) p += (d*.7 + wave(d*2.0, t*.5)) * uSize * (.5 + aRand.z);

  vec3 n = normalize(d + wave(d*3.0, t*.35)*.35 + d*h*.4);
  float light = max(dot(n, normalize(vec3(-.45, .65, .62))), 0.0);
  float rim = pow(1.0 - abs(n.z), 2.5);
  vec3 deep = vec3(.035,.05,.19), mid = vec3(.22,.29,.86), hi = vec3(.74,.80,1.0);
  vec3 c = mix(deep, mid, smoothstep(0.0, .65, light + h*.18));
  c = mix(c, hi, smoothstep(.6, 1.0, light) * .85);
  c += mid*rim*.35;
  c = mix(c, hi, clamp(burst*.75, 0.0, .8));
  vColor = c * (.78 + aRand.z*.44);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1.1 + aRand.z*1.6) * uPx * (6.0 / -mv.z);
}`;
const FRAG = `
varying vec3 vColor;
void main(){
  vec2 q = gl_PointCoord - .5;
  if (dot(q,q) > .25) discard;
  gl_FragColor = vec4(vColor, 1.0);
}`;

/** A large body of blue sand that follows the cursor, breaks apart when it moves fast and gathers again. */
export function Sand() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    let gl: THREE.WebGLRenderer;
    try {
      gl = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "high-performance" });
    } catch {
      return; // no WebGL: the page works without the background
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = innerWidth < 760;
    const N = small ? 9_000 : 24_000;
    const dpr = Math.min(devicePixelRatio, 1.75);
    gl.setPixelRatio(dpr);
    box.appendChild(gl.domElement);

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
    cam.position.z = 6;

    const dir = new Float32Array(N * 3);
    const rand = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963;
      dir.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
      rand.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
    geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 4));
    const trail = Array.from({ length: TRAIL }, () => new THREE.Vector3(0, -0.4, 0));
    const uniforms = { uTrail: { value: trail }, uTime: { value: 0 }, uSpeed: { value: 0 }, uSize: { value: 1 }, uPx: { value: dpr } };
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms });
    const cloud = new THREE.Points(geo, mat);
    cloud.frustumCulled = false;
    scene.add(cloud);

    const half = { w: 1, h: 1 };
    const aim = new THREE.Vector3(0, -0.4, 0);
    const fit = () => {
      const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight;
      gl.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      half.h = Math.tan(THREE.MathUtils.degToRad(20)) * cam.position.z;
      half.w = half.h * cam.aspect;
      uniforms.uSize.value = Math.min(half.h * 0.62, half.w * 0.6) / 3;
      if (still) gl.render(scene, cam);
    };
    const move = (e: PointerEvent) => {
      const b = box.getBoundingClientRect();
      aim.set((((e.clientX - b.left) / b.width) * 2 - 1) * half.w, (1 - ((e.clientY - b.top) / b.height) * 2) * half.h, 0);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    fit();

    let raf = 0, speed = 0, last = performance.now();
    const prev = trail[0]!.clone();
    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      uniforms.uTime.value += dt;
      trail[0]!.lerp(aim, 1 - Math.exp(-dt * 7));
      for (let i = 1; i < TRAIL; i++) trail[i]!.lerp(trail[i - 1]!, 1 - Math.exp(-dt * 20));
      const v = trail[0]!.distanceTo(prev) / Math.max(dt, 0.001);
      prev.copy(trail[0]!);
      // quick to break apart, slower to gather
      const target = Math.min(v / 11, 0.7);
      speed += (target - speed) * (1 - Math.exp(-dt * (target > speed ? 9 : 1.6)));
      uniforms.uSpeed.value = speed;
      gl.render(scene, cam);
      raf = requestAnimationFrame(draw);
    };
    if (!still) {
      addEventListener("pointermove", move);
      addEventListener("pointerdown", move);
      raf = requestAnimationFrame(draw);
    }
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", move);
      ro.disconnect();
      geo.dispose();
      mat.dispose();
      gl.dispose();
      gl.domElement.remove();
    };
  }, []);
  return <div ref={ref} className="d-sand" aria-hidden />;
}
