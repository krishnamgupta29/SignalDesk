"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";

/**
 * Scroll-driven "Noise -> Signal" hero.
 * - Sticky 100svh stage inside a 400svh section (native sticky, no scroll hijacking).
 * - ONE requestAnimationFrame loop. Scroll only writes a ref. No React state per frame.
 * - All particle motion runs in the vertex shader (GPU), zero per-frame allocations.
 * IMPORTANT: no ancestor of this section may have overflow:hidden/auto (breaks sticky).
 */

const DISPLAY_FONT =
  'var(--font-instrument-serif, var(--font-newsreader, Georgia, "Times New Roman", serif))';
const MONO_FONT =
  'var(--font-geist-mono, var(--font-ibm-plex-mono, ui-monospace, SFMono-Regular, Menlo, monospace))';

const CAPTIONS = [
  { range: [0.0, 0.27], index: "01", label: "NOISE", text: "Rumours, hype and hidden instructions" },
  { range: [0.27, 0.56], index: "02", label: "INTEGRITY GATE", text: "Untrusted input is quarantined first" },
  { range: [0.56, 0.86], index: "03", label: "EVIDENCE", text: "Only cited, verified claims survive" },
  { range: [0.86, 1.01], index: "04", label: "SIGNAL", text: "A forecast you can inspect and trust" },
] as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const VERT = /* glsl */ `
uniform float uTime;
uniform float uP;
uniform float uPR;
attribute vec3 aTarget;
attribute float aSeed;
attribute float aBad;
varying float vAlpha;
varying vec3 vColor;
float ease(float x){ return x*x*(3.0-2.0*x); }
void main(){
  float t = uTime;
  vec3 chaos = position;
  chaos += vec3(
    sin(t*0.35 + aSeed*40.0),
    cos(t*0.30 + aSeed*31.0),
    sin(t*0.40 + aSeed*17.0)
  ) * (0.5 + 0.5*aSeed);
  float ang = t*0.07 + aSeed*0.4;
  float ca = cos(ang); float sa = sin(ang);
  chaos.xz = vec2(ca*chaos.x - sa*chaos.z, sa*chaos.x + ca*chaos.z);

  float gate  = smoothstep(0.22, 0.52, uP - aSeed*0.08);
  float order = smoothstep(0.50, 0.88, uP - aSeed*0.12);

  vec3 pos;
  if (aBad > 0.5) {
    vec3 dir = normalize(chaos + vec3(0.0001));
    pos = chaos + dir * gate * 6.0;
    vAlpha = (1.0 - smoothstep(0.1, 0.9, gate)) * 0.95;
    vColor = mix(vec3(1.0, 0.36, 0.30), vec3(1.0, 0.69, 0.13), aSeed*0.6);
  } else {
    vec3 toGate = vec3(chaos.xy * (1.0 - 0.6*gate), mix(chaos.z, 0.0, gate*0.85));
    pos = mix(toGate, aTarget, ease(order));
    vAlpha = 0.95;
    vColor = mix(vec3(1.0, 0.69, 0.13), vec3(0.43, 0.91, 0.85), ease(order));
  }
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = (aBad > 0.5 ? 1.7 : 2.0) * (1.0 + order*0.6);
  gl_PointSize = size * uPR * (14.0 / -mv.z);
}
`;

const FRAG = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
void main(){
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor, a * vAlpha);
}
`;

type Mode = "pending" | "webgl" | "static";

export function ScrollHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const captionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lineRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("pending");

  useEffect(() => {
    const section = sectionRef.current;
    const host = canvasHostRef.current;
    if (!section || !host) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lowEnd = (navigator.hardwareConcurrency ?? 8) <= 2;
    if (reduced || lowEnd) {
      queueMicrotask(() => setMode("static"));
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      queueMicrotask(() => setMode("static"));
      return;
    }
    queueMicrotask(() => setMode("webgl"));

    const isMobile = window.innerWidth < 768;
    const COUNT = isMobile ? 2200 : 6500;
    const pr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(pr);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
    camera.position.set(0, 0, 9);

    // ---- particles ----
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(COUNT * 3);
    const tgt = new Float32Array(COUNT * 3);
    const seed = new Float32Array(COUNT);
    const bad = new Float32Array(COUNT);
    const R = 1.55;
    for (let i = 0; i < COUNT; i++) {
      const rr = 2.2 + Math.random() * 5.5;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = rr * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = rr * Math.sin(ph) * Math.sin(th) * 0.75;
      pos[i * 3 + 2] = rr * Math.cos(ph);
      const th2 = Math.random() * Math.PI * 2;
      const ph2 = Math.acos(2 * Math.random() - 1);
      const r2 = R * (0.97 + Math.random() * 0.06);
      tgt[i * 3] = r2 * Math.sin(ph2) * Math.cos(th2);
      tgt[i * 3 + 1] = r2 * Math.sin(ph2) * Math.sin(th2);
      tgt[i * 3 + 2] = r2 * Math.cos(ph2);
      seed[i] = Math.random();
      bad[i] = Math.random() < 0.42 ? 1 : 0;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aTarget", new THREE.BufferAttribute(tgt, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    geo.setAttribute("aBad", new THREE.BufferAttribute(bad, 1));
    const uniforms = {
      uTime: { value: 0 },
      uP: { value: 0 },
      uPR: { value: pr },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;

    // ---- lattice (appears in the ORDER beat) ----
    const icoGeo = new THREE.IcosahedronGeometry(R, 1);
    const edgeGeo = new THREE.EdgesGeometry(icoGeo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x6ee7d8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lattice = new THREE.LineSegments(edgeGeo, edgeMat);

    // ---- core ----
    const coreGeo = new THREE.SphereGeometry(0.24, 32, 32);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffb020 });
    const core = new THREE.Mesh(coreGeo, coreMat);
    const glowGeo = new THREE.SphereGeometry(0.7, 32, 32);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffb020,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);

    // ---- integrity gate ring ----
    const ringGeo = new THREE.TorusGeometry(2.1, 0.018, 8, 160);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffb020,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.45, 0.008, 8, 160),
      new THREE.MeshBasicMaterial({
        color: 0x6ee7d8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const group = new THREE.Group();
    group.add(points, lattice, core, glow);
    scene.add(group, ring, ring2);

    // ---- sizing ----
    const resize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    // ---- scroll -> target ref only ----
    let target = 0;
    let current = 0;
    const onScroll = () => {
      const rect = section.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      target = total > 0 ? clamp01(-rect.top / total) : 0;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();
    current = target;

    // ---- mouse parallax (desktop only, damped) ----
    let mx = 0;
    let my = 0;
    let smx = 0;
    let smy = 0;
    const onMove = (e: PointerEvent) => {
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    if (!isMobile) window.addEventListener("pointermove", onMove, { passive: true });

    // ---- visibility ----
    let visible = true;
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "100px" }
    );
    io.observe(section);

    // ---- loop ----
    let raf = 0;
    let last = performance.now();
    let clock = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden) return;
      clock += dt;
      current += (target - current) * (1 - Math.exp(-dt * 6));
      const p = current;

      uniforms.uTime.value = clock;
      uniforms.uP.value = p;

      smx += (mx - smx) * (1 - Math.exp(-dt * 3));
      smy += (my - smy) * (1 - Math.exp(-dt * 3));

      const dolly = 9 - 4.4 * smooth(0.2, 0.95, p);
      camera.position.set(smx * 0.6, -smy * 0.4, dolly);
      camera.lookAt(0, 0, 0);

      group.rotation.y = clock * 0.12 + p * 1.6;
      group.rotation.x = Math.sin(clock * 0.2) * 0.12;

      const gateBell = smooth(0.18, 0.32, p) * (1 - smooth(0.5, 0.62, p));
      const pulse = 1 + Math.sin(clock * 3) * 0.015;
      ring.scale.setScalar(pulse * (0.9 + 0.1 * smooth(0.18, 0.4, p)));
      ringMat.opacity = gateBell * 0.9;
      (ring2.material as THREE.MeshBasicMaterial).opacity = gateBell * 0.5;
      ring2.rotation.z = clock * 0.2;

      edgeMat.opacity = smooth(0.62, 0.9, p) * 0.55;
      const coreK = smooth(0.74, 0.92, p);
      core.scale.setScalar(Math.max(0.0001, coreK));
      glowMat.opacity = coreK * 0.22;
      glow.scale.setScalar(1 + Math.sin(clock * 2) * 0.05);

      renderer.render(scene, camera);

      // ---- DOM overlays via refs (no setState) ----
      for (let i = 0; i < CAPTIONS.length; i++) {
        const el = captionRefs.current[i];
        if (!el) continue;
        const [a, b] = CAPTIONS[i].range;
        const fadeIn = smooth(a, a + 0.04, p);
        const fadeOut = i === CAPTIONS.length - 1 ? 1 : 1 - smooth(b - 0.04, b, p);
        const o = Math.min(fadeIn, fadeOut);
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translate3d(0, ${((1 - o) * 14).toFixed(1)}px, 0)`;
      }
      if (lineRef.current) lineRef.current.style.transform = `scaleY(${p.toFixed(4)})`;
      if (hintRef.current) hintRef.current.style.opacity = String(1 - smooth(0.02, 0.07, p));
      if (ctaRef.current) {
        const c = smooth(0.84, 0.97, p);
        ctaRef.current.style.opacity = c.toFixed(3);
        ctaRef.current.style.pointerEvents = c > 0.5 ? "auto" : "none";
        ctaRef.current.style.transform = `translate3d(0, ${((1 - c) * 16).toFixed(1)}px, 0)`;
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onMove);
      ro.disconnect();
      io.disconnect();
      geo.dispose();
      mat.dispose();
      icoGeo.dispose();
      edgeGeo.dispose();
      edgeMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      ring2.geometry.dispose();
      (ring2.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const isStatic = mode === "static";

  return (
    <section
      id="hero-stage"
      ref={sectionRef}
      aria-label="SignalDesk introduction"
      style={{
        position: "relative",
        height: isStatic ? "100svh" : "400svh",
        background: "#07090C",
        color: "#F2EBDD",
      }}
    >
      <h1
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          clip: "rect(0 0 0 0)",
          whiteSpace: "nowrap",
        }}
      >
        SignalDesk: find the signal in the noise. Evidence-first research for Indian retail investors.
      </h1>

      <div style={{ position: "sticky", top: 0, height: "100svh", overflow: "hidden" }}>
        {/* backdrop */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 60% 50% at 50% 50%, rgba(14,59,58,0.55) 0%, rgba(7,9,12,0) 70%), linear-gradient(180deg,#07090C 0%,#0A1114 100%)",
          }}
        />
        <div ref={canvasHostRef} style={{ position: "absolute", inset: 0 }} />

        {isStatic && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
            }}
          >
            <svg viewBox="0 0 400 400" width="min(70vw,460px)" height="min(70vw,460px)">
              <defs>
                <radialGradient id="sd-core" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFB020" stopOpacity="1" />
                  <stop offset="100%" stopColor="#FFB020" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="200" cy="200" r="150" fill="none" stroke="#6EE7D8" strokeOpacity="0.35" />
              <polygon points="200,60 320,130 320,270 200,340 80,270 80,130" fill="none" stroke="#6EE7D8" strokeOpacity="0.5" />
              <polygon points="200,100 290,150 290,250 200,300 110,250 110,150" fill="none" stroke="#6EE7D8" strokeOpacity="0.35" />
              <circle cx="200" cy="200" r="70" fill="url(#sd-core)" />
              <circle cx="200" cy="200" r="16" fill="#FFB020" />
            </svg>
          </div>
        )}

        {/* top bar */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "22px clamp(16px, 4vw, 48px)",
            zIndex: 5,
          }}
        >
          <span style={{ fontFamily: DISPLAY_FONT, fontSize: 26, letterSpacing: "-0.01em" }}>SignalDesk</span>
          <Link
            href="/desk"
            style={{
              background: "#FFB020",
              color: "#07090C",
              padding: "11px 18px",
              fontWeight: 600,
              fontSize: 14,
              textDecoration: "none",
            }}
          >
            Open SignalDesk →
          </Link>
        </div>

        {/* captions */}
        <div
          style={{
            position: "absolute",
            left: "clamp(16px, 5vw, 64px)",
            bottom: "clamp(28px, 8vh, 80px)",
            width: "min(440px, 80vw)",
            height: 90,
            zIndex: 4,
          }}
        >
          {CAPTIONS.map((c, i) => (
            <div
              key={c.index}
              ref={(el) => {
                captionRefs.current[i] = el;
              }}
              style={{
                position: "absolute",
                inset: 0,
                opacity: isStatic ? (i === CAPTIONS.length - 1 ? 1 : 0) : 0,
                willChange: "opacity, transform",
              }}
            >
              <div
                style={{
                  fontFamily: MONO_FONT,
                  fontSize: 12,
                  letterSpacing: "0.22em",
                  color: i === 0 ? "#FF7A6E" : i === 3 ? "#FFB020" : "#6EE7D8",
                }}
              >
                {c.index} · {c.label}
              </div>
              <div
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontSize: "clamp(22px, 3.2vw, 34px)",
                  lineHeight: 1.15,
                  marginTop: 8,
                }}
              >
                {c.text}
              </div>
            </div>
          ))}
        </div>

        {/* progress line */}
        {!isStatic && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              right: "clamp(14px, 3vw, 40px)",
              top: "22%",
              bottom: "22%",
              width: 2,
              background: "rgba(242,235,221,0.14)",
            }}
          >
            <div
              ref={lineRef}
              style={{
                width: "100%",
                height: "100%",
                background: "#FFB020",
                transformOrigin: "top",
                transform: "scaleY(0)",
              }}
            />
          </div>
        )}

        {/* scroll hint */}
        {!isStatic && (
          <div
            ref={hintRef}
            aria-hidden="true"
            style={{
              position: "absolute",
              left: "50%",
              bottom: 22,
              transform: "translateX(-50%)",
              fontFamily: MONO_FONT,
              fontSize: 11,
              letterSpacing: "0.3em",
              color: "rgba(242,235,221,0.7)",
            }}
          >
            SCROLL ↓
          </div>
        )}

        {/* end CTA */}
        <div
          ref={ctaRef}
          style={{
            position: "absolute",
            right: "clamp(28px, 6vw, 84px)",
            bottom: "clamp(28px, 8vh, 80px)",
            opacity: isStatic ? 1 : 0,
            pointerEvents: isStatic ? "auto" : "none",
            transform: "translate3d(0, 0, 0)",
            zIndex: 6,
          }}
        >
          <Link
            href="/desk"
            style={{
              display: "inline-block",
              border: "1px solid #FFB020",
              color: "#FFB020",
              padding: "13px 24px",
              fontSize: 14,
              fontWeight: 600,
              textDecoration: "none",
              background: "rgba(7,9,12,0.88)",
              backdropFilter: "blur(6px)",
            }}
          >
            Enter the desk →
          </Link>
        </div>
      </div>
    </section>
  );
}
