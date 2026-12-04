import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Interactive 3D WebGL Transit Bus & Live Orbital Route Visualization.
 * Implements three-point studio lighting, physically-based materials,
 * Catmull-Rom spline motion, WebGL context recovery, and reduced-motion fallback.
 */
export default function Transit3DScene({ activeBusCount = 1, compact = false }) {
  const containerRef = useRef(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x070b14, 0.045);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(6.5, 4.8, 7.6);
    camera.lookAt(0, 0.3, 0);

    // Three-point studio lighting
    const ambientFill = new THREE.AmbientLight(0x94a3b8, 0.7);
    scene.add(ambientFill);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.3);
    keyLight.position.set(7, 10, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.9);
    rimLight.position.set(-7, 4, -6);
    scene.add(rimLight);

    // Ground architectural grid & platform disc
    const platformGeo = new THREE.CylinderGeometry(5.6, 5.8, 0.18, 64);
    const platformMat = new THREE.MeshStandardMaterial({
      color: 0x0e1525,
      roughness: 0.7,
      metalness: 0.28,
    });
    const platform = new THREE.Mesh(platformGeo, platformMat);
    platform.position.y = -0.35;
    platform.receiveShadow = true;
    scene.add(platform);

    const gridHelper = new THREE.GridHelper(11, 22, 0x1e293b, 0x162036);
    gridHelper.position.y = -0.25;
    scene.add(gridHelper);

    // Smooth closed transit loop curve
    const routePoints = [
      new THREE.Vector3(-3.3, 0.05, -1.2),
      new THREE.Vector3(-1.4, 0.05, -2.7),
      new THREE.Vector3(1.8, 0.05, -2.3),
      new THREE.Vector3(3.4, 0.05, 0.2),
      new THREE.Vector3(2.0, 0.05, 2.6),
      new THREE.Vector3(-1.5, 0.05, 2.5),
      new THREE.Vector3(-3.4, 0.05, 0.9),
    ];
    const routeCurve = new THREE.CatmullRomCurve3(routePoints, true, 'catmullrom', 0.5);

    const tubeGeo = new THREE.TubeGeometry(routeCurve, 120, 0.055, 12, true);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.65,
    });
    const routeTube = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(routeTube);

    // Stop beacons along the route
    const stopBeacons = [];
    const stopCount = 5;
    for (let i = 0; i < stopCount; i++) {
      const t = i / stopCount;
      const pt = routeCurve.getPointAt(t);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 0.14, 24),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.3 })
      );
      pedestal.position.set(pt.x, -0.18, pt.z);
      scene.add(pedestal);

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 20, 20),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 1.1,
          roughness: 0.2,
        })
      );
      orb.position.set(pt.x, 0.32, pt.z);
      scene.add(orb);
      stopBeacons.push({ orb, baseY: 0.32, phase: i * 1.2 });
    }

    // Build stylized 3D Smart Transit Bus
    function createBusMesh(accentColor = 0x0ea5e9) {
      const group = new THREE.Group();

      // Main chassis
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.22,
        metalness: 0.15,
        clearcoat: 0.7,
        clearcoatRoughness: 0.15,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 1.48), bodyMat);
      body.position.y = 0.38;
      body.castShadow = true;
      group.add(body);

      // Lower transit livery band
      const livery = new THREE.Mesh(
        new THREE.BoxGeometry(0.635, 0.16, 1.49),
        new THREE.MeshStandardMaterial({
          color: accentColor,
          roughness: 0.3,
          metalness: 0.4,
        })
      );
      livery.position.y = 0.22;
      group.add(livery);

      // Panoramic tinted cabin windows
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        roughness: 0.08,
        metalness: 0.25,
        clearcoat: 1.0,
      });
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.632, 0.22, 1.26), glassMat);
      sideGlass.position.y = 0.46;
      group.add(sideGlass);

      const frontWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.26, 0.05), glassMat);
      frontWindshield.position.set(0, 0.45, 0.73);
      group.add(frontWindshield);

      // Headlights
      const headlightMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfde047,
        emissiveIntensity: 1.8,
      });
      const leftHeadlight = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.04), headlightMat);
      leftHeadlight.position.set(-0.2, 0.2, 0.75);
      const rightHeadlight = leftHeadlight.clone();
      rightHeadlight.position.x = 0.2;
      group.add(leftHeadlight, rightHeadlight);

      // GPS Telemetry Roof Pod
      const gpsPod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 0.08, 16),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 1.5,
        })
      );
      gpsPod.position.set(0, 0.7, 0.18);
      group.add(gpsPod);

      // Wheels
      const wheelGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.1, 20);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
      const wheelPositions = [
        [-0.31, 0.13, 0.46],
        [0.31, 0.13, 0.46],
        [-0.31, 0.13, -0.46],
        [0.31, 0.13, -0.46],
      ];
      for (const [wx, wy, wz] of wheelPositions) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, wy, wz);
        group.add(w);
      }

      return { group, gpsPod };
    }

    const fleetCount = Math.min(Math.max(activeBusCount, 1), 3);
    const palette = [0x0ea5e9, 0x10b981, 0xf59e0b];
    const buses = Array.from({ length: fleetCount }, (_, idx) => {
      const bus = createBusMesh(palette[idx % palette.length]);
      scene.add(bus.group);
      return { ...bus, offset: idx / fleetCount };
    });

    // Subtle pointer parallax
    let targetPointerX = 0;
    let targetPointerY = 0;
    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      targetPointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      targetPointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    container.addEventListener('pointermove', handlePointerMove);

    let contextLost = false;
    const canvasEl = renderer.domElement;
    const onContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    canvasEl.addEventListener('webglcontextlost', onContextLost);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (contextLost) return;

      const elapsed = prefersReducedMotion ? 0.5 : clock.getElapsedTime();

      // Update buses along curve
      buses.forEach((b) => {
        const t = (elapsed * 0.065 + b.offset) % 1;
        const pos = routeCurve.getPointAt(t);
        const lookAtPos = routeCurve.getPointAt((t + 0.015) % 1);
        b.group.position.copy(pos);
        b.group.lookAt(lookAtPos.x, pos.y, lookAtPos.z);
        b.gpsPod.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.14);
      });

      // Float stop beacons
      stopBeacons.forEach((sb) => {
        sb.orb.position.y = sb.baseY + Math.sin(elapsed * 2.2 + sb.phase) * 0.07;
      });

      // Smooth camera interpolation with pointer parallax
      const desiredX = 6.2 + targetPointerX * 1.1;
      const desiredY = (compact ? 4.4 : 4.8) - targetPointerY * 0.6;
      camera.position.x += (desiredX - camera.position.x) * 0.05;
      camera.position.y += (desiredY - camera.position.y) * 0.05;
      camera.lookAt(0, 0.25, 0);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointermove', handlePointerMove);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.dispose();
    };
  }, [activeBusCount, compact]);

  if (webglUnavailable) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900/90 border border-slate-800 rounded-2xl p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-sky-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3" />
            <circle cx="7" cy="18" r="2" />
            <circle cx="16" cy="18" r="2" />
          </svg>
        </div>
        <p className="text-sm font-medium text-slate-200">TransitPulse 3D Telemetry Preview</p>
        <p className="text-xs text-slate-400 mt-1">Real-time OpenStreetMap & Firestore fleet synchronization active.</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[240px] cursor-grab active:cursor-grabbing"
      aria-label="Interactive 3D transit bus telemetry visualization"
    />
  );
}
