import { useEffect, useRef } from "react";
import { BufferAttribute, BufferGeometry, PerspectiveCamera, Points, Scene, ShaderMaterial, WebGLRenderer, NormalBlending } from "three";

/** A slow cloud of blue sand behind the app. The cursor drags the grains; they drift back on their own. */
export function Sand() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let gl: WebGLRenderer;
    try {
      gl = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power" });
    } catch {
      return; // no WebGL: the plain dark background stays
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = innerWidth < 700;
    const N = small ? 12000 : 42000;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    gl.setPixelRatio(dpr);
    el.appendChild(gl.domElement);
    const scene = new Scene();
    const cam = new PerspectiveCamera(45, 1, 0.1, 100);
    cam.position.z = 12;

    const home = new Float32Array(N * 3);
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const shade = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      // a lumpy rock: points on a sphere, pushed in and out by a few waves
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      const x = s * Math.cos(a), y = u, z = s * Math.sin(a);
      const lump = 1 + 0.28 * Math.sin(3.1 * x + 1.7 * y) * Math.cos(2.6 * z - y) + 0.14 * Math.sin(7 * y + 5 * x) + 0.08 * Math.sin(13 * z + 9 * x);
      const r = lump * (Math.random() < 0.86 ? 1 - Math.random() * 0.07 : 1 + Math.random() ** 2 * 0.6);
      home.set([x * r * 4.4, y * r * 2.7, z * r * 2.8], i * 3);
      // lit from the upper left
      shade[i] = Math.max(0.08, Math.min(1, 0.45 + 0.5 * (-x * 0.5 + y * 0.75 + z * 0.35) + (lump - 1) * 0.8 + (Math.random() - 0.5) * 0.25));
      pos.set([x * 9, y * 7, z * 5], i * 3);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("shade", new BufferAttribute(shade, 1));
    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      uniforms: { px: { value: dpr } },
      vertexShader: `attribute float shade; uniform float px; varying float s; varying float d;
        void main(){ s=shade; vec4 v=modelViewMatrix*vec4(position,1.0); d=clamp((v.z+13.6)/3.6,0.1,1.0);
          gl_PointSize=px*(1.3+shade*1.7)*(12.0/-v.z); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `varying float s; varying float d;
        void main(){ vec2 c=gl_PointCoord-.5; if(dot(c,c)>.25) discard;
          vec3 col=mix(vec3(.05,.08,.28),vec3(.36,.42,1.0),smoothstep(.1,.75,s));
          col=mix(col,vec3(.72,.82,1.0),smoothstep(.78,1.0,s));
          gl_FragColor=vec4(col,(.45+.55*s)*d); }`,
    });
    const cloud = new Points(geo, mat);
    cloud.frustumCulled = false;
    scene.add(cloud);

    let halfH = 1, halfW = 1;
    const size = () => {
      const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
      gl.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      halfH = Math.tan((cam.fov * Math.PI) / 360) * cam.position.z;
      halfW = halfH * cam.aspect;
      cloud.position.set(w > 900 ? halfW * 0.34 : 0, w > 900 ? -0.2 : -1, 0);
      cloud.scale.setScalar(Math.min(1, halfW / 5.2 + 0.25));
    };
    size();
    addEventListener("resize", size);

    let mx = 1e3, my = 1e3, dx = 0, dy = 0, lx = 0, ly = 0, seen = false;
    const move = (e: PointerEvent) => {
      const x = ((e.clientX / innerWidth) * 2 - 1) * halfW, y = (1 - (e.clientY / innerHeight) * 2) * halfH;
      if (seen) (dx = Math.max(-1.2, Math.min(1.2, x - lx))), (dy = Math.max(-1.2, Math.min(1.2, y - ly)));
      seen = true;
      mx = lx = x;
      my = ly = y;
    };
    addEventListener("pointermove", move, { passive: true });

    let raf = 0, t = 0;
    const step = () => {
      t += 0.0016;
      const k = cloud.scale.x, c = Math.cos(t), s = Math.sin(t);
      // cursor in the cloud's own space
      const cx = (mx - cloud.position.x) / k, cy = (my - cloud.position.y) / k;
      for (let i = 0; i < N; i++) {
        const j = i * 3;
        const hx = home[j]! * c + home[j + 2]! * s * 1.2, hy = home[j + 1]! + Math.sin(t * 9 + home[j]!) * 0.07, hz = home[j + 2]! * c - home[j]! * s * 0.6;
        const ox = pos[j]! - cx, oy = pos[j + 1]! - cy, d2 = ox * ox + oy * oy;
        if (d2 < 3.6) {
          const f = (1 - d2 / 3.6) ** 2, grain = 0.4 + ((i * 7919) % 100) / 100;
          vel[j] = vel[j]! + (dx * 0.22 * grain + ox * 0.012) * f;
          vel[j + 1] = vel[j + 1]! + (dy * 0.22 * grain + oy * 0.012) * f;
          vel[j + 2] = vel[j + 2]! + (grain - 0.9) * 0.09 * f * (Math.abs(dx) + Math.abs(dy));
        }
        const pull = 0.0035 + (i % 11) * 0.0004;
        for (let q = 0; q < 3; q++) {
          const want = q === 0 ? hx : q === 1 ? hy : hz;
          vel[j + q] = (vel[j + q]! + (want - pos[j + q]!) * pull) * 0.91;
          pos[j + q] = pos[j + q]! + vel[j + q]!;
        }
      }
      dx *= 0.86;
      dy *= 0.86;
      geo.attributes.position!.needsUpdate = true;
      gl.render(scene, cam);
      if (!still) raf = requestAnimationFrame(step);
    };
    if (still) pos.set(home);
    step();
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
      removeEventListener("pointermove", move);
      geo.dispose();
      mat.dispose();
      gl.dispose();
      gl.forceContextLoss();
      gl.domElement.remove();
    };
  }, []);
  return <div className="d-sand" ref={host} aria-hidden />;
}
