"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uPixelRatio;
  uniform float uPointSize;

  attribute vec3 aTarget;
  attribute vec3 aColorNoise;
  attribute vec3 aColorClean;
  attribute float aDelay;
  attribute float aClean;
  attribute vec3 aScatter;

  varying vec3 vColor;
  varying float vAlpha;

  float easeOutCubic(float t) {
    float inv = 1.0 - t;
    return 1.0 - inv * inv * inv;
  }

  void main() {
    // 0.00-0.25 Chaos: curl-like turbulent drift
    float chaosWeight = 1.0 - smoothstep(0.18, 0.56, uProgress);
    vec3 pNoise = position;
    pNoise.x += sin(position.y * 1.4 + uTime * 0.85) * 0.55 * chaosWeight;
    pNoise.y += cos(position.z * 1.3 - uTime * 0.75) * 0.55 * chaosWeight;
    pNoise.z += sin(position.x * 1.5 + uTime * 0.65) * 0.55 * chaosWeight;

    // 0.25-0.55 Filter: pull toward Integrity Gate ring at z = 0
    float gatePull = smoothstep(0.20, 0.44, uProgress) * (1.0 - smoothstep(0.46, 0.68, uProgress));
    vec3 ringPoint = vec3(normalize(position.xy + vec2(0.0001)) * 1.75, 0.0);

    // 0.55-0.85 Order: converge into crystalline icosahedron lattice
    float localOrder = clamp((uProgress - 0.38 - aDelay * 0.45) / 0.42, 0.0, 1.0);
    float orderEase = easeOutCubic(localOrder);

    vec3 pos = mix(pNoise, ringPoint, gatePull * 0.65);

    if (aClean > 0.5) {
      pos = mix(pos, aTarget, orderEase);
      vColor = mix(aColorNoise, aColorClean, smoothstep(0.30, 0.62, uProgress));
      vAlpha = 0.86;
    } else {
      // Noisy red/manipulated particles are repelled outward & dissolve at the gate
      float reject = smoothstep(0.26, 0.58, uProgress);
      pos = pos + aScatter * (reject * 3.8);
      vColor = aColorNoise;
      vAlpha = (1.0 - smoothstep(0.28, 0.56, uProgress)) * 0.88;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = uPointSize * uPixelRatio * (5.2 / max(1.0, -mvPosition.z));
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float soft = pow(1.0 - dist * 2.0, 1.8);
    gl_FragColor = vec4(vColor, vAlpha * soft);
  }
`;

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.28, "rgba(255, 255, 255, 0.55)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export interface HeroOverlayRefs {
  canvasWrapRef: React.RefObject<HTMLDivElement | null>;
  progressBarRef: React.RefObject<HTMLDivElement | null>;
  scrollHintRef: React.RefObject<HTMLDivElement | null>;
  revealCtaRef: React.RefObject<HTMLDivElement | null>;
  beatRefs: React.RefObject<Array<HTMLSpanElement | null>>;
}

export default function SignalCoreCanvas({
  heroSectionRef,
  overlayRefs,
  onWebGLFailed,
}: {
  heroSectionRef: React.RefObject<HTMLElement | null>;
  overlayRefs: HeroOverlayRefs;
  onWebGLFailed?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      onWebGLFailed?.();
      return;
    }

    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    const count = isMobile ? 2000 : 6000;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const scene = new THREE.Scene();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0, 9.2);

    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Beat 2: Integrity Gate glowing torus ring
    const gateGeo = new THREE.TorusGeometry(1.85, 0.028, 16, 96);
    const gateMat = new THREE.MeshBasicMaterial({
      color: 0xffb020,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const gateRing = new THREE.Mesh(gateGeo, gateMat);
    rootGroup.add(gateRing);

    // Beat 3: Ordered crystalline icosahedron lattice
    const icoGeo = new THREE.IcosahedronGeometry(1.52, 1);
    const icoEdges = new THREE.EdgesGeometry(icoGeo);
    const icoLineMat = new THREE.LineBasicMaterial({
      color: 0x6ee7d8,
      transparent: true,
      opacity: 0,
    });
    const latticeMesh = new THREE.LineSegments(icoEdges, icoLineMat);
    rootGroup.add(latticeMesh);

    const innerTealGeo = new THREE.IcosahedronGeometry(1.12, 0);
    const innerTealMat = new THREE.MeshBasicMaterial({
      color: 0x0e3b3a,
      wireframe: true,
      transparent: true,
      opacity: 0,
    });
    const innerTealMesh = new THREE.Mesh(innerTealGeo, innerTealMat);
    rootGroup.add(innerTealMesh);

    // Bright saffron core + additive glow halo
    const coreGeo = new THREE.SphereGeometry(0.28, 24, 24);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffb020,
      transparent: true,
      opacity: 0,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    const glowTex = createSoftGlowTexture();
    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffb020,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(2.2, 2.2, 1);
    rootGroup.add(haloSprite);

    // Particle cloud buffers
    const positions = new Float32Array(count * 3);
    const targets = new Float32Array(count * 3);
    const colorsNoise = new Float32Array(count * 3);
    const colorsClean = new Float32Array(count * 3);
    const delays = new Float32Array(count);
    const cleanFlags = new Float32Array(count);
    const scatters = new Float32Array(count * 3);

    const icoTargetGeo = new THREE.IcosahedronGeometry(1.55, 2);
    const targetAttr = icoTargetGeo.getAttribute("position");
    const targetVertCount = targetAttr.count;

    const cDanger = new THREE.Color(0xff5a4e);
    const cSaffron = new THREE.Color(0xffb020);
    const cTeal = new THREE.Color(0x0e3b3a);
    const cCyan = new THREE.Color(0x6ee7d8);
    const cBone = new THREE.Color(0xf2ebdd);
    const lookTarget = new THREE.Vector3(0, 0, 0);

    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const radius = 2.4 + rand() * 5.2;
      const nx = radius * Math.sin(phi) * Math.cos(theta);
      const ny = radius * Math.sin(phi) * Math.sin(theta) * 0.78;
      const nz = radius * Math.cos(phi);

      positions[ix] = nx;
      positions[ix + 1] = ny;
      positions[ix + 2] = nz;

      const vIdx = i % targetVertCount;
      const jitter = 1 + (rand() - 0.5) * 0.05;
      const scale = i % 7 === 0 ? 0.52 : jitter;
      targets[ix] = targetAttr.getX(vIdx) * scale;
      targets[ix + 1] = targetAttr.getY(vIdx) * scale;
      targets[ix + 2] = targetAttr.getZ(vIdx) * scale;

      delays[i] = rand();
      const isClean = rand() > 0.34 ? 1 : 0;
      cleanFlags[i] = isClean;

      const sAngle = rand() * Math.PI * 2;
      scatters[ix] = Math.cos(sAngle) * (1.2 + rand());
      scatters[ix + 1] = (rand() - 0.5) * 2.2;
      scatters[ix + 2] = Math.sin(sAngle) * (1.2 + rand());

      const noiseCol = isClean ? cSaffron : cDanger;
      colorsNoise[ix] = noiseCol.r;
      colorsNoise[ix + 1] = noiseCol.g;
      colorsNoise[ix + 2] = noiseCol.b;

      const cleanCol =
        i % 5 === 0 ? cCyan : i % 3 === 0 ? cBone : cTeal.clone().lerp(cCyan, 0.65);
      colorsClean[ix] = cleanCol.r;
      colorsClean[ix + 1] = cleanCol.g;
      colorsClean[ix + 2] = cleanCol.b;
    }

    const pointsGeo = new THREE.BufferGeometry();
    pointsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    pointsGeo.setAttribute("aTarget", new THREE.BufferAttribute(targets, 3));
    pointsGeo.setAttribute(
      "aColorNoise",
      new THREE.BufferAttribute(colorsNoise, 3)
    );
    pointsGeo.setAttribute(
      "aColorClean",
      new THREE.BufferAttribute(colorsClean, 3)
    );
    pointsGeo.setAttribute("aDelay", new THREE.BufferAttribute(delays, 1));
    pointsGeo.setAttribute("aClean", new THREE.BufferAttribute(cleanFlags, 1));
    pointsGeo.setAttribute("aScatter", new THREE.BufferAttribute(scatters, 3));

    const shaderUniforms = {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uPixelRatio: { value: dpr },
      uPointSize: { value: isMobile ? 15.0 : 12.5 },
    };

    const pointsMat = new THREE.ShaderMaterial({
      uniforms: shaderUniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(pointsGeo, pointsMat);
    rootGroup.add(points);

    // Scroll progress & pointer parallax via refs (zero React setState on scroll!)
    let targetProgress = 0;
    let dampedProgress = 0;
    let pointerX = 0;
    let pointerY = 0;
    let isInView = true;
    let isTabVisible = !document.hidden;

    const updateScrollTarget = () => {
      const heroEl = heroSectionRef.current;
      if (!heroEl) return;
      const scrollable = Math.max(1, heroEl.offsetHeight - window.innerHeight);
      const raw = (window.scrollY - heroEl.offsetTop) / scrollable;
      targetProgress = Math.max(0, Math.min(1, raw));
    };
    updateScrollTarget();

    window.addEventListener("scroll", updateScrollTarget, { passive: true });

    const onPointerMove = (e: PointerEvent) => {
      if (isMobile) return;
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const syncDomOverlays = (p: number) => {
      if (overlayRefs.progressBarRef.current) {
        overlayRefs.progressBarRef.current.style.transform = `scaleY(${Math.max(
          0.04,
          p
        )})`;
      }
      if (overlayRefs.scrollHintRef.current) {
        overlayRefs.scrollHintRef.current.style.opacity = String(
          p > 0.05 ? Math.max(0, 1 - (p - 0.05) / 0.08) : 1
        );
      }
      if (overlayRefs.revealCtaRef.current) {
        const ctaOp = p < 0.85 ? 0 : Math.min(1, (p - 0.85) / 0.12);
        overlayRefs.revealCtaRef.current.style.opacity = String(ctaOp);
        overlayRefs.revealCtaRef.current.style.pointerEvents =
          ctaOp > 0.2 ? "auto" : "none";
      }
      if (overlayRefs.canvasWrapRef.current) {
        const fadeOut = p < 0.9 ? 1 : Math.max(0, 1 - (p - 0.9) / 0.1);
        overlayRefs.canvasWrapRef.current.style.opacity = String(fadeOut);
      }
      const activeBeat =
        p < 0.25 ? 0 : p < 0.55 ? 1 : p < 0.85 ? 2 : 3;
      const beats = overlayRefs.beatRefs.current;
      for (let i = 0; i < beats.length; i++) {
        const el = beats[i];
        if (el) {
          el.style.opacity = i === activeBeat ? "1" : "0";
        }
      }
    };

    const renderFrame = () => {
      if (!isInView || !isTabVisible) {
        rafId = 0;
        return;
      }

      const t = clock.getElapsedTime();
      dampedProgress += (targetProgress - dampedProgress) * 0.08;
      const p = dampedProgress;

      shaderUniforms.uTime.value = t;
      shaderUniforms.uProgress.value = p;

      // Beat 2: Integrity Gate pulse
      const gateWindow =
        p < 0.22
          ? 0
          : p < 0.35
            ? (p - 0.22) / 0.13
            : p < 0.6
              ? 1 - (p - 0.35) / 0.25
              : 0;
      gateMat.opacity = gateWindow * 0.78;
      const pulse = 1 + Math.sin(t * 3.2) * 0.05 * gateWindow;
      gateRing.scale.setScalar(pulse);
      gateRing.rotation.x = Math.sin(t * 0.6) * 0.25;
      gateRing.rotation.y = Math.cos(t * 0.5) * 0.25;

      // Beat 3 & 4: Lattice, saffron core, glow burst
      const orderVis = Math.max(0, Math.min(1, (p - 0.52) / 0.28));
      const revealBurst = Math.max(0, Math.min(1, (p - 0.84) / 0.14));
      icoLineMat.opacity = orderVis * 0.72;
      innerTealMat.opacity = orderVis * 0.48;
      coreMat.opacity = Math.max(0, Math.min(1, (p - 0.58) / 0.22));
      haloMat.opacity = coreMat.opacity * (0.42 + revealBurst * 0.35);
      haloSprite.scale.setScalar(2.0 + revealBurst * 1.35);

      // Slow orbit & dolly in
      const orbitAngle = p * 0.95 + t * 0.08;
      const dollyZ = 9.2 - p * 4.15;
      camera.position.z = dollyZ;
      camera.position.x +=
        (Math.sin(orbitAngle) * 0.85 + pointerX * 0.45 - camera.position.x) *
        0.05;
      camera.position.y += (-pointerY * 0.32 - camera.position.y) * 0.05;
      camera.lookAt(lookTarget);

      latticeMesh.rotation.y = t * 0.14 + p * 0.85;
      latticeMesh.rotation.x = Math.sin(t * 0.2) * 0.14;
      innerTealMesh.rotation.y = -t * 0.1;

      syncDomOverlays(p);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (!rafId && isInView && isTabVisible) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isInView = entries.some((e) => e.isIntersecting);
        if (isInView) startLoop();
      },
      { threshold: 0.01 }
    );
    if (heroSectionRef.current) {
      observer.observe(heroSectionRef.current);
    }

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    startLoop();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateScrollTarget);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      observer.disconnect();
      resizeObserver.disconnect();
      gateGeo.dispose();
      gateMat.dispose();
      icoGeo.dispose();
      icoEdges.dispose();
      icoLineMat.dispose();
      innerTealGeo.dispose();
      innerTealMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      haloMat.dispose();
      glowTex.dispose();
      icoTargetGeo.dispose();
      pointsGeo.dispose();
      pointsMat.dispose();
      renderer.dispose();
    };
  }, [heroSectionRef, overlayRefs, onWebGLFailed]);

  return <div ref={containerRef} className="h-full w-full" aria-hidden="true" />;
}
