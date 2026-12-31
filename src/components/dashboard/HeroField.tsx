"use client";

import React, { useEffect, useRef, useState } from "react";

/** Golden-hour sky behind the SVG field (the 3D scene paints its own, matching sky). */
const SKY = "linear-gradient(180deg, #eaa566 0%, #f6c98a 20%, #f9e4bf 37%)";
const HORIZON = "#f9e4bf";
const OLIVE = "#7a7f38";
const MAX_TUFTS = 2400;

/** Mix two #rrggbb colours (t = 0 → a, 1 → b). */
function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/**
 * Hero visual: an eye-level view across a ripe field at golden hour — crop rows running to a hazy
 * tree line, a kaccha path, the crop swaying in a wind wave and tinted by the chosen crop.
 * Procedural three.js (no model files to fail to load). Phones that ask for less motion, have no
 * WebGL, or are low-end get the same scene as a flat SVG.
 */
export default function HeroField({ color, density = MAX_TUFTS, className = "" }: { color: string; density?: number; className?: string }) {
  const [use3d, setUse3d] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nav = navigator as Navigator & { deviceMemory?: number };
    const lowEnd = (nav.deviceMemory ?? 4) <= 2 || (navigator.hardwareConcurrency ?? 4) <= 2;
    let webgl = false;
    try {
      webgl = !!document.createElement("canvas").getContext("webgl2");
    } catch {
      webgl = false;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- device checks are only possible after hydration
    setUse3d(!reduced && !lowEnd && webgl);
  }, []);

  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: SKY }}>
      {!(use3d && ready) && <FieldSvg color={color} />}
      {use3d && <FieldScene color={color} density={density} onReady={() => setReady(true)} onFail={() => setUse3d(false)} />}
    </div>
  );
}

/** The same field, flat (fallback, and what shows while the 3D scene loads). Wide viewBox: phones see the middle. */
function FieldSvg({ color }: { color: string }) {
  const H = 96; // horizon
  const trees = Array.from({ length: 44 }, (_, i) => {
    const poplar = i % 5 !== 2;
    const x = i * 18.5 + ((i * 37) % 9);
    const h = poplar ? 15 + ((i * 13) % 8) : 9 + ((i * 7) % 4);
    return <ellipse key={i} cx={x} cy={H - h * 0.8} rx={poplar ? 3.6 : 11} ry={h} fill="#a3a57a" />;
  });
  const mid = Array.from({ length: 70 }, (_, i) => {
    const y = 118 + ((i * 29) % 80);
    const k = (y - H) / 120;
    return <ellipse key={i} cx={(i * 83) % 800} cy={y} rx={1 + k * 2} ry={2.6 + k * 5} fill={color} opacity={0.9} />;
  });
  const near = Array.from({ length: 34 }, (_, i) => {
    const x = i * 24 + ((i * 17) % 13);
    const top = 192 + ((i * 23) % 26);
    return (
      <g key={i} className="animate-sway" style={{ animationDelay: `${-(i % 9) * 0.38}s` }}>
        <path d={`M${x} 262L${x + 3} ${top}`} stroke="#8c8a3f" strokeWidth="2" />
        <ellipse cx={x + 3.5} cy={top - 11} rx="4" ry="11.5" fill={color} />
      </g>
    );
  });
  return (
    <svg viewBox="0 0 800 260" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="hf-glow">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.3" stopColor="#ffefcd" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffe2a8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hf-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={HORIZON} />
          <stop offset="1" stopColor={HORIZON} stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="330" cy="50" r="74" fill="url(#hf-glow)" />
      <circle cx="330" cy="50" r="11" fill="#fffaf0" />
      <g opacity="0.8">{trees}</g>
      <rect y={H} width="800" height={260 - H} fill={mixHex(OLIVE, color.startsWith("#") ? color : "#d9a441", 0.45)} />
      <g stroke="#000" strokeOpacity="0.08" strokeWidth="2.4">
        {Array.from({ length: 74 }, (_, i) => (
          <line key={i} x1="400" y1={H} x2={-1200 + i * 44} y2="262" />
        ))}
      </g>
      <path d={`M403 ${H}h4l150 166h-92z`} fill="#c09466" />
      <rect y={H} width="800" height="56" fill="url(#hf-haze)" />
      {mid}
      {near}
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------

const EYE = 1.45; // camera height (m): someone standing at the edge of the field
const CROP_H = 0.95; // crop height (m)
const VFOV = 42;
const ROW = 0.3; // row spacing (m)
const PATH_X = 1.8; // centre of the path, on a furrow so it replaces exactly two rows

function FieldScene({
  color,
  density,
  onReady,
  onFail,
}: {
  color: string;
  density: number;
  onReady: () => void;
  onFail: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ setColor: (c: string) => void; setDensity: (n: number) => void } | null>(null);
  const initial = useRef({ color, density, onReady, onFail });

  useEffect(() => {
    let cleanup = () => {};
    let cancelled = false;
    Promise.all([import("three"), import("three/examples/jsm/utils/BufferGeometryUtils.js")])
      .then(([THREE, { mergeGeometries }]) => {
        const el = host.current;
        if (cancelled || !el) return;
        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        const horizon = new THREE.Color(HORIZON);
        renderer.setClearColor(horizon);
        const canvas = renderer.domElement;
        canvas.style.cssText = "width:100%;height:100%;display:block;opacity:0;transition:opacity .7s ease";
        el.appendChild(canvas);

        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(horizon, 10, 150); // fades into exactly the sky's horizon colour
        const camera = new THREE.PerspectiveCamera(VFOV, 1, 0.2, 700);
        const disposables: { dispose: () => void }[] = [];
        const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);
        let seed = 7;
        const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

        // Sky dome with a low sun (no tone mapping anywhere, so sky and fog meet without a seam).
        const sky = new THREE.Mesh(
          keep(new THREE.SphereGeometry(600, 32, 16)),
          keep(
            new THREE.ShaderMaterial({
              side: THREE.BackSide,
              depthWrite: false,
              uniforms: {
                uHorizon: { value: horizon },
                uMid: { value: new THREE.Color("#f6c98a") },
                uTop: { value: new THREE.Color("#eaa566") },
                uSun: { value: new THREE.Vector3(-0.36, 0.16, -0.92).normalize() },
              },
              vertexShader:
                "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
              fragmentShader: `uniform vec3 uHorizon, uMid, uTop, uSun; varying vec3 vDir;
                void main() {
                  vec3 d = normalize(vDir);
                  float y = max(d.y, 0.0);
                  vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.2, y));
                  c = mix(c, uTop, smoothstep(0.2, 0.65, y));
                  float s = max(dot(d, uSun), 0.0);
                  c += vec3(1.0, 0.85, 0.55) * (pow(s, 10.0) * 0.28 + pow(s, 120.0) * 0.6);
                  c = mix(c, vec3(1.0, 0.98, 0.93), smoothstep(0.9988, 0.9993, s));
                  gl_FragColor = vec4(c, 1.0);
                  #include <colorspace_fragment>
                }`,
            })
          )
        );
        scene.add(sky);

        scene.add(new THREE.HemisphereLight(0xfff3dc, 0x7a6040, 1.6));
        const sun = new THREE.DirectionalLight(0xffe0b0, 2.4);
        sun.position.set(-5, 4, 6); // low, from behind the viewer's left shoulder
        scene.add(sun);

        // Ground: crop-coloured rows with darker furrows (a tiny canvas texture, repeated).
        const cv = document.createElement("canvas");
        cv.width = cv.height = 64;
        const g2 = cv.getContext("2d")!;
        g2.fillStyle = "#dcdcdc";
        g2.fillRect(0, 0, 64, 64);
        g2.fillStyle = "#8f8f8f";
        g2.fillRect(0, 0, 9, 64);
        g2.fillRect(32, 0, 9, 64);
        for (let i = 0; i < 300; i++) {
          const v = (165 + rand() * 90) | 0;
          g2.fillStyle = `rgb(${v},${v},${v})`;
          g2.fillRect((rand() * 64) | 0, (rand() * 64) | 0, 2, 3);
        }
        const tex = keep(new THREE.CanvasTexture(cv));
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(800 / (2 * ROW), 400 / (2 * ROW));
        tex.offset.x = 4.5 / 64 - ((800 / (4 * ROW)) % 1); // a furrow at x = 0, so rows sit at x = ROW/2 + k·ROW
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        tex.colorSpace = THREE.SRGBColorSpace;

        const goals = (col: string) => {
          const crop = new THREE.Color(col);
          return { ear: crop.clone().lerp(new THREE.Color("#e8d3a0"), 0.15), stem: new THREE.Color("#8c8a3f").lerp(crop, 0.45), ground: new THREE.Color(OLIVE).lerp(crop, 0.45) };
        };
        let goal = goals(initial.current.color);
        const groundMat = keep(new THREE.MeshStandardMaterial({ map: tex, color: goal.ground.clone(), roughness: 1 }));
        scene.add(new THREE.Mesh(keep(new THREE.PlaneGeometry(800, 400).rotateX(-Math.PI / 2).translate(0, 0, -195)), groundMat));
        const pathMat = keep(
          new THREE.MeshStandardMaterial({ color: "#c09466", roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
        );
        scene.add(new THREE.Mesh(keep(new THREE.PlaneGeometry(0.55, 400).rotateX(-Math.PI / 2).translate(PATH_X, 0.01, -195)), pathMat));

        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const p = new THREE.Vector3();
        const s = new THREE.Vector3();
        const c = new THREE.Color();

        // Distant tree line: clumps of tall poplars and a few round trees, hazed by the fog.
        const TREES = 90;
        const trees = new THREE.InstancedMesh(
          keep(new THREE.IcosahedronGeometry(1, 1)),
          keep(new THREE.MeshStandardMaterial({ color: "#6b7442", roughness: 1 })),
          TREES
        );
        for (let t = 0; t < TREES; ) {
          const gx = (rand() * 2 - 1) * 170;
          const gz = -95 - rand() * 35;
          const poplar = rand() < 0.65;
          for (let j = 0, n = 3 + Math.floor(rand() * 7); j < n && t < TREES; j++, t++) {
            const w = poplar ? 1.1 + rand() * 0.4 : 2.6 + rand() * 1.4;
            const h = poplar ? 5 + rand() * 2.5 : 2.2 + rand();
            trees.setMatrixAt(t, m.compose(p.set(gx + j * (poplar ? 3.2 : 6.5) + rand(), h * 0.85, gz + rand() * 3), q.identity(), s.set(w, h, w)));
          }
        }
        scene.add(trees);

        // Crop: each instance is a tuft of 3 stalks (stem + leaf, and an ear), so the field looks dense for few draw calls.
        const stemParts = [];
        const earParts = [];
        const EAR = [[0, 0], [0.0055, 0.008], [0.0085, 0.028], [0.008, 0.05], [0.0055, 0.068], [0, 0.082]].map(([x, y]) => new THREE.Vector2(x, y));
        const tilt = new THREE.Matrix4();
        const axis = new THREE.Vector3();
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.5;
          const h = CROP_H * (0.86 + 0.09 * i);
          tilt.makeRotationAxis(axis.set(Math.cos(a), 0, Math.sin(a)), 0.07 + 0.05 * i).setPosition(Math.cos(a) * 0.035, 0, Math.sin(a) * 0.035);
          stemParts.push(new THREE.CylinderGeometry(0.004, 0.007, h, 3, 1).translate(0, h / 2, 0).applyMatrix4(tilt));
          const leaf = new THREE.PlaneGeometry(0.016, 0.42, 1, 3);
          const lp = leaf.attributes.position;
          for (let v = 0; v < lp.count; v++) {
            const ty = lp.getY(v) / 0.42 + 0.5; // 0 at the base, 1 at the tip
            lp.setXYZ(v, lp.getX(v) + 0.17 * ty * ty, ty * 0.42 * (1 - 0.18 * ty) + 0.08, lp.getZ(v)); // arching blade
          }
          leaf.computeVertexNormals();
          stemParts.push(leaf.rotateY(a * 1.7 + 1).applyMatrix4(tilt));
          // Ear: a tapered, slightly flat spindle (a capsule reads as a bulrush) with two long awns.
          earParts.push(new THREE.LatheGeometry(EAR, 4).scale(1, 1, 0.6).translate(0, h - 0.005, 0).applyMatrix4(tilt));
          for (const side of [-1, 1]) {
            earParts.push(new THREE.CylinderGeometry(0.0005, 0.0013, 0.09, 3, 1, true).rotateZ(side * 0.2).translate(side * 0.01, h + 0.085, 0).applyMatrix4(tilt));
          }
        }
        const stemGeo = keep(mergeGeometries(stemParts));
        const earGeo = keep(mergeGeometries(earParts));
        [...stemParts, ...earParts].forEach((g) => g.dispose());

        // Wind on the GPU: a wave rolling across the field, applied in world space whatever each tuft's turn.
        const uTime = { value: 0 };
        const windy = (mat: InstanceType<typeof THREE.MeshStandardMaterial>) => {
          mat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = uTime;
            shader.vertexShader = shader.vertexShader
              .replace("#include <common>", "#include <common>\nuniform float uTime;\nattribute float aPhase;")
              .replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
                float bendK = clamp(position.y / ${CROP_H.toFixed(2)}, 0.0, 1.0);
                float gust = sin(uTime * 1.5 + aPhase) * 0.6 + sin(uTime * 0.71 + aPhase * 0.6) * 0.4;
                transformed += (vec4(vec3(0.12, 0.0, 0.045) * gust * bendK * bendK, 0.0) * instanceMatrix).xyz;`
              );
          };
          return mat;
        };
        const stemMat = keep(windy(new THREE.MeshStandardMaterial({ color: goal.stem.clone(), roughness: 0.9, side: THREE.DoubleSide })));
        const earMat = keep(windy(new THREE.MeshStandardMaterial({ color: goal.ear.clone(), roughness: 0.65 })));
        const stems = new THREE.InstancedMesh(stemGeo, stemMat, MAX_TUFTS);
        const ears = new THREE.InstancedMesh(earGeo, earMat, MAX_TUFTS);
        stems.frustumCulled = ears.frustumCulled = false; // always in view; skips bounds upkeep on re-plant
        const phase = new THREE.InstancedBufferAttribute(new Float32Array(MAX_TUFTS), 1);
        stemGeo.setAttribute("aPhase", phase);
        earGeo.setAttribute("aPhase", phase);
        scene.add(stems, ears);

        // Plant along the rows, inside what the camera sees (+ room for its drift); more plants close up.
        const UP = new THREE.Vector3(0, 1, 0);
        let plantedFor = 0;
        const plant = (aspect: number) => {
          plantedFor = aspect;
          seed = 7;
          const halfTan = Math.tan(THREE.MathUtils.degToRad(VFOV / 2)) * aspect;
          for (let n = 0; n < MAX_TUFTS; ) {
            const d = 1.1 + 26 * rand() ** 1.8;
            const x = Math.round(((rand() * 2 - 1) * (d * halfTan + 1.2)) / ROW) * ROW + ROW / 2 + (rand() - 0.5) * 0.07;
            if (Math.abs(x - PATH_X) < 0.3) continue;
            const k = 0.82 + rand() * 0.34;
            m.compose(p.set(x, 0, -d), q.setFromAxisAngle(UP, rand() * Math.PI * 2), s.set(k, k * (0.9 + rand() * 0.2), k));
            stems.setMatrixAt(n, m);
            ears.setMatrixAt(n, m);
            const tint = 0.84 + rand() * 0.28;
            ears.setColorAt(n, c.setRGB(tint, tint * 0.97, tint * 0.92));
            phase.setX(n, d * 0.3 - x * 0.55 + rand() * 0.6);
            n++;
          }
          stems.instanceMatrix.needsUpdate = ears.instanceMatrix.needsUpdate = true;
          ears.instanceColor!.needsUpdate = true;
          phase.needsUpdate = true;
        };
        const setDensity = (n: number) => {
          stems.count = ears.count = Math.max(300, Math.min(MAX_TUFTS, Math.round(n)));
        };
        setDensity(initial.current.density);
        api.current = { setColor: (col) => (goal = goals(col)), setDensity };

        // Parallax from the mouse, or from tilting the phone (Android; iOS needs a permission prompt).
        const look = { x: 0, y: 0 };
        const onMove = (e: PointerEvent) => {
          const b = el.getBoundingClientRect();
          look.x = ((e.clientX - b.left) / b.width - 0.5) * 2;
          look.y = ((e.clientY - b.top) / b.height - 0.5) * 2;
        };
        const onTilt = (e: DeviceOrientationEvent) => {
          if (e.gamma === null || e.beta === null) return;
          look.x = Math.max(-1, Math.min(1, e.gamma / 25));
          look.y = Math.max(-1, Math.min(1, (e.beta - 50) / 25));
        };
        el.addEventListener("pointermove", onMove);
        const tiltAllowed = typeof (DeviceOrientationEvent as unknown as { requestPermission?: unknown }).requestPermission !== "function";
        if (tiltAllowed) window.addEventListener("deviceorientation", onTilt);

        const resize = () => {
          const { width, height } = el.getBoundingClientRect();
          if (!width || !height) return;
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          if (!plantedFor || Math.abs(camera.aspect / plantedFor - 1) > 0.2) plant(camera.aspect);
        };
        const ro = new ResizeObserver(resize);
        ro.observe(el);
        resize();

        const start = performance.now();
        const aim = new THREE.Vector3(0, 0.5, -9);
        camera.position.set(0, EYE, 0);
        let shown = false;
        let readyTimer = 0;
        const frame = () => {
          const t = (performance.now() - start) / 1000;
          uTime.value = t;
          earMat.color.lerp(goal.ear, 0.06);
          stemMat.color.lerp(goal.stem, 0.06);
          groundMat.color.lerp(goal.ground, 0.06);
          camera.position.x += (Math.sin(t * 0.07) * 0.45 + look.x * 0.35 - camera.position.x) * 0.05;
          camera.position.y += (EYE - look.y * 0.08 - camera.position.y) * 0.05;
          aim.x = camera.position.x * 0.5;
          camera.lookAt(aim);
          renderer.render(scene, camera);
          if (!shown) {
            shown = true;
            canvas.style.opacity = "1";
            readyTimer = window.setTimeout(() => initial.current.onReady(), 750); // after the fade, drop the SVG
          }
        };

        // Animate only while on screen and the tab is open (saves battery).
        let onScreen = true;
        const update = () => renderer.setAnimationLoop(onScreen && !document.hidden ? frame : null);
        const io = new IntersectionObserver(([e]) => {
          onScreen = e.isIntersecting;
          update();
        });
        io.observe(el);
        document.addEventListener("visibilitychange", update);
        update();

        cleanup = () => {
          renderer.setAnimationLoop(null);
          window.clearTimeout(readyTimer);
          io.disconnect();
          ro.disconnect();
          document.removeEventListener("visibilitychange", update);
          el.removeEventListener("pointermove", onMove);
          window.removeEventListener("deviceorientation", onTilt);
          disposables.forEach((d) => d.dispose());
          [stems, ears, trees].forEach((x) => x.dispose());
          renderer.dispose();
          canvas.remove();
          api.current = null;
        };
      })
      .catch(() => initial.current.onFail()); // keep the SVG field

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  // Block bodies: an effect may return only nothing or a clean-up function (returning setColor's object crashed the page on the 2nd crop change).
  useEffect(() => {
    api.current?.setColor(color);
  }, [color]);
  useEffect(() => {
    api.current?.setDensity(density);
  }, [density]);

  return <div ref={host} className="absolute inset-0" aria-hidden />;
}
