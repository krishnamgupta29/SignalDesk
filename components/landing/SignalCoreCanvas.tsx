"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { SignalCoreFallback } from "./SignalCoreFallback";

function supportsWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const testCanvas = document.createElement("canvas");
    return Boolean(
      testCanvas.getContext("webgl2") || testCanvas.getContext("webgl")
    );
  } catch {
    return false;
  }
}

export default function SignalCoreCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [useStaticFallback, setUseStaticFallback] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const isNarrowMobile = window.matchMedia("(max-width: 767px)").matches;
    return prefersReducedMotion || isNarrowMobile || !supportsWebGL();
  });

  useEffect(() => {
    if (useStaticFallback) return;

    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      const id = requestAnimationFrame(() => setUseStaticFallback(true));
      return () => cancelAnimationFrame(id);
    }

    const scene = new THREE.Scene();
    const width = container.clientWidth || 380;
    const height = container.clientHeight || 380;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.25, 6.2);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Restrained studio lighting for warm paper aesthetic
    const ambient = new THREE.AmbientLight(0xffffff, 1.35);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xfff8eb, 1.1);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x4b5cc4, 0.85);
    rimLight.position.set(-4, -3, 3);
    scene.add(rimLight);

    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    // Translucent outer icosahedral prism
    const prismGeo = new THREE.IcosahedronGeometry(1.38, 0);
    const prismMat = new THREE.MeshPhysicalMaterial({
      color: 0xeef2ff,
      transparent: true,
      opacity: 0.48,
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.6,
    });
    const prismMesh = new THREE.Mesh(prismGeo, prismMat);
    coreGroup.add(prismMesh);

    const wireGeo = new THREE.EdgesGeometry(prismGeo);
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x12231c,
      transparent: true,
      opacity: 0.42,
    });
    const wireLines = new THREE.LineSegments(wireGeo, wireMat);
    coreGroup.add(wireLines);

    // Inner jade signal orb
    const orbGeo = new THREE.SphereGeometry(0.56, 28, 28);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x146c43,
      roughness: 0.28,
      metalness: 0.15,
      transparent: true,
      opacity: 0.9,
    });
    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    coreGroup.add(orbMesh);

    // Thin orbital paths
    const ringGeo1 = new THREE.TorusGeometry(1.92, 0.012, 12, 96);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x4b5cc4,
      transparent: true,
      opacity: 0.5,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.set(Math.PI / 2.6, 0.35, 0);
    scene.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.26, 0.01, 12, 96);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x146c43,
      transparent: true,
      opacity: 0.38,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.set(-Math.PI / 3.2, -0.45, 0.2);
    scene.add(ring2);

    // Converging data points: noisy outer saffron dots moving into clean jade/periwinkle orbit
    const particleCount = 26;
    const particleGeo = new THREE.SphereGeometry(0.042, 10, 10);
    const jadeDotMat = new THREE.MeshBasicMaterial({ color: 0x146c43 });
    const periwinkleDotMat = new THREE.MeshBasicMaterial({ color: 0x4b5cc4 });
    const saffronDotMat = new THREE.MeshBasicMaterial({ color: 0xc96a1b });

    interface ParticleState {
      mesh: THREE.Mesh;
      angle: number;
      speed: number;
      baseRadius: number;
      ySpread: number;
      phase: number;
    }
    const particles: ParticleState[] = [];
    for (let i = 0; i < particleCount; i++) {
      const mat =
        i % 5 === 0
          ? saffronDotMat
          : i % 2 === 0
            ? periwinkleDotMat
            : jadeDotMat;
      const mesh = new THREE.Mesh(particleGeo, mat);
      const angle = (i / particleCount) * Math.PI * 2;
      const baseRadius = 1.65 + (i % 4) * 0.24;
      particles.push({
        mesh,
        angle,
        speed: 0.18 + (i % 3) * 0.05,
        baseRadius,
        ySpread: ((i % 5) - 2) * 0.24,
        phase: i * 0.7,
      });
      scene.add(mesh);
    }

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

    const animate = () => {
      const t = clock.getElapsedTime();
      coreGroup.rotation.y = t * 0.22;
      coreGroup.rotation.x = Math.sin(t * 0.35) * 0.12;
      ring1.rotation.z = t * 0.14;
      ring2.rotation.z = -t * 0.11;

      for (const p of particles) {
        const a = p.angle + t * p.speed;
        const converge = 0.88 + 0.12 * Math.sin(t * 0.9 + p.phase);
        const r = p.baseRadius * converge;
        p.mesh.position.set(
          Math.cos(a) * r,
          p.ySpread * Math.cos(t * 0.6 + p.phase),
          Math.sin(a) * r
        );
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      prismGeo.dispose();
      prismMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      orbGeo.dispose();
      orbMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      particleGeo.dispose();
      jadeDotMat.dispose();
      periwinkleDotMat.dispose();
      saffronDotMat.dispose();
      renderer.dispose();
    };
  }, [useStaticFallback]);

  if (useStaticFallback) {
    return (
      <SignalCoreFallback label="Illustrative Signal Core showing noisy inputs converging into verified evidence" />
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full min-h-[300px] sm:min-h-[360px]"
      aria-hidden="true"
    />
  );
}
