"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Hero visual: a golden-hour terraced field whose crop sways in the wind, tinted by the chosen crop
 * and growing denser with the farmer's quantity. Procedural three.js (no model files to fail).
 * Falls back to a layered SVG field when the phone asks for less motion, has no WebGL, or is low-end.
 */
export default function HeroField({ color, density }: { color: string; density: number }) {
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
    <div className="relative h-full w-full overflow-hidden rounded-3xl bg-[linear-gradient(180deg,#fde7b8_0%,#fbf1dc_55%,#f3e3c4_100%)]">
      {!(use3d && ready) && <FieldSvg color={color} />}
      {use3d && <FieldScene color={color} density={density} onReady={() => setReady(true)} onFail={() => setUse3d(false)} />}
    </div>
  );
}

/** 2.5D fallback (also shown while the 3D scene loads). */
function FieldSvg({ color }: { color: string }) {
  const stalks = Array.from({ length: 26 }, (_, i) => i);
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <circle cx="300" cy="70" r="34" fill="#ffd27a" />
      <circle cx="300" cy="70" r="52" fill="#ffd27a" opacity=".25" />
      <path d="M0 150c60-30 120-34 200-20s140 10 200-12v122H0z" fill="#c9a76a" />
      <path d="M0 175c80-26 160-24 240-8s120 6 160-8v81H0z" fill="#a9783f" />
      <path d="M0 205c90-18 200-18 400-6v41H0z" fill="#8a5a32" />
      {stalks.map((i) => {
        const x = 14 + i * 15 + ((i * 7) % 5);
        const y = 172 + ((i * 13) % 14);
        return (
          <g key={i} className="animate-sway" style={{ animationDelay: `${-(i % 7) * 0.45}s` }}>
            <path d={`M${x} ${y}v-34`} stroke="#8a7a2e" strokeWidth="2" />
            <ellipse cx={x} cy={y - 40} rx="4" ry="9" fill={color} />
          </g>
        );
      })}
    </svg>
  );
}

const MAX_STALKS = 900;
const TERRACES = [
  { r: 3.0, color: "#7a4e2b" },
  { r: 2.35, color: "#8d5d34" },
  { r: 1.7, color: "#9b6b3d" },
];
const STEP = 0.32;

function FieldScene({ color, density, onReady, onFail }: { color: string; density: number; onReady: () => void; onFail: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ setColor: (c: string) => void; setDensity: (n: number) => void } | null>(null);
  const initial = useRef({ color, density, onReady, onFail });

  useEffect(() => {
    let cleanup = () => {};
    let cancelled = false;
    import("three")
      .then((THREE) => {
        const el = host.current;
        if (cancelled || !el) return;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        el.appendChild(renderer.domElement);
        renderer.domElement.style.cssText = "width:100%;height:100%;display:block";

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
        const lookAt = new THREE.Vector3(0, 0.55, 0);

        // Golden-hour light: warm low sun, sky/soil bounce.
        scene.add(new THREE.HemisphereLight(0xfff1d6, 0x6b4f2a, 1.25));
        const sun = new THREE.DirectionalLight(0xffc27a, 2.6);
        sun.position.set(-4, 2.6, 2.5);
        scene.add(sun);
        const rim = new THREE.DirectionalLight(0xffe3b0, 0.8);
        rim.position.set(3, 2, -4);
        scene.add(rim);

        const field = new THREE.Group();
        scene.add(field);
        const disposables: { dispose: () => void }[] = [];

        // Terraced mound (oval).
        TERRACES.forEach((t, i) => {
          const g = new THREE.CylinderGeometry(t.r - 0.06, t.r, STEP, 72, 1);
          const m = new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.95 });
          const mesh = new THREE.Mesh(g, m);
          mesh.position.y = STEP / 2 + i * STEP;
          field.add(mesh);
          const grassMat = new THREE.MeshStandardMaterial({ color: "#7f9a3a", roughness: 0.9 });
          const grass = new THREE.Mesh(new THREE.TorusGeometry(t.r - 0.05, 0.03, 6, 72), grassMat);
          grass.rotation.x = Math.PI / 2;
          grass.position.y = (i + 1) * STEP;
          field.add(grass);
          disposables.push(g, m, grass.geometry, grassMat);
        });
        field.scale.set(1, 1, 0.72);

        // Crop stalks + ears (instanced; positions on each terrace ring, nearer rings first).
        const stalkGeo = new THREE.CylinderGeometry(0.008, 0.016, 0.5, 5).translate(0, 0.25, 0);
        const earGeo = new THREE.CapsuleGeometry(0.03, 0.12, 3, 8).translate(0, 0.56, 0);
        const stalkMat = new THREE.MeshStandardMaterial({ color: "#8f8a3a", roughness: 0.8 });
        const earMat = new THREE.MeshPhysicalMaterial({ color: initial.current.color, roughness: 0.5, sheen: 1, sheenColor: new THREE.Color("#fff3c4") });
        const stalks = new THREE.InstancedMesh(stalkGeo, stalkMat, MAX_STALKS);
        const ears = new THREE.InstancedMesh(earGeo, earMat, MAX_STALKS);
        field.add(stalks, ears);
        disposables.push(stalkGeo, earGeo, stalkMat, earMat);

        const rand = (() => {
          let s = 7;
          return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
        })();
        const plants = Array.from({ length: MAX_STALKS }, (_, i) => {
          const ring = i % 3;
          const outer = TERRACES[ring].r - 0.12;
          const inner = ring < 2 ? TERRACES[ring + 1].r + 0.08 : 0;
          const a = rand() * Math.PI * 2;
          const r = Math.sqrt(inner * inner + rand() * (outer * outer - inner * inner));
          return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: (ring + 1) * STEP, yaw: rand() * Math.PI, s: 0.8 + rand() * 0.45, phase: rand() * Math.PI * 2 };
        });
        const dummy = new THREE.Object3D();

        let target = new THREE.Color(initial.current.color);
        const setDensity = (n: number) => {
          stalks.count = ears.count = Math.max(60, Math.min(MAX_STALKS, Math.round(n)));
        };
        setDensity(initial.current.density);
        api.current = { setColor: (c) => (target = new THREE.Color(c)), setDensity };

        // Pointer parallax.
        const pointer = { x: 0, y: 0 };
        const onMove = (e: PointerEvent) => {
          const b = el.getBoundingClientRect();
          pointer.x = ((e.clientX - b.left) / b.width - 0.5) * 2;
          pointer.y = ((e.clientY - b.top) / b.height - 0.5) * 2;
        };
        el.addEventListener("pointermove", onMove);

        const resize = () => {
          const { width, height } = el.getBoundingClientRect();
          if (!width || !height) return;
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.position.z = camera.aspect < 1 ? 8.2 : 6.4; // narrow phones: step back so the field fits
          camera.updateProjectionMatrix();
        };
        const ro = new ResizeObserver(resize);
        ro.observe(el);
        resize();

        const clock = new THREE.Clock();
        let shown = false;
        const frame = () => {
          const t = clock.getElapsedTime();
          const gust = 0.7 + 0.3 * Math.sin(t * 0.4);
          for (let i = 0; i < stalks.count; i++) {
            const p = plants[i];
            dummy.position.set(p.x, p.y, p.z);
            dummy.rotation.set(Math.sin(t * 1.1 + p.phase) * 0.05, p.yaw, Math.sin(t * 1.4 + p.phase + p.x * 0.9) * 0.13 * gust);
            dummy.scale.setScalar(p.s);
            dummy.updateMatrix();
            stalks.setMatrixAt(i, dummy.matrix);
            ears.setMatrixAt(i, dummy.matrix);
          }
          stalks.instanceMatrix.needsUpdate = ears.instanceMatrix.needsUpdate = true;
          earMat.color.lerp(target, 0.06);
          field.rotation.y = Math.sin(t * 0.15) * 0.22;
          field.position.y = Math.sin(t * 0.8) * 0.03;
          camera.position.x += (pointer.x * 0.7 - camera.position.x) * 0.05;
          camera.position.y += (2.1 - pointer.y * 0.35 - camera.position.y) * 0.05;
          camera.lookAt(lookAt);
          renderer.render(scene, camera);
          if (!shown) {
            shown = true;
            initial.current.onReady();
          }
        };

        // Only animate while visible on screen and the tab is open (saves battery).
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
          io.disconnect();
          ro.disconnect();
          document.removeEventListener("visibilitychange", update);
          el.removeEventListener("pointermove", onMove);
          disposables.forEach((d) => d.dispose());
          stalks.dispose();
          ears.dispose();
          renderer.dispose();
          renderer.domElement.remove();
          api.current = null;
        };
      })
      .catch(() => initial.current.onFail()); // keep the SVG field

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  useEffect(() => api.current?.setColor(color), [color]);
  useEffect(() => api.current?.setDensity(density), [density]);

  return <div ref={host} className="absolute inset-0" aria-hidden />;
}
