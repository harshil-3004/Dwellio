import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Minimal architectural isometric apartment scene in vanilla Three.js.
 * Designed to be lazy-loaded only on focal surfaces (Home hero, empty welcome, onboarding).
 */
export default function AmbientHouseCanvas({ tone = 'hero', onError }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer;
    let frameId = null;
    let resizeObserver = null;
    let disposed = false;

    try {
      const width = Math.max(container.clientWidth, 120);
      const height = Math.max(container.clientHeight, 120);

      const scene = new THREE.Scene();

      // Isometric-like orthographic camera for crisp architectural feel
      const frustum = 2.6;
      const aspect = width / height;
      const camera = new THREE.OrthographicCamera(
        (-frustum * aspect) / 2,
        (frustum * aspect) / 2,
        frustum / 2,
        -frustum / 2,
        0.1,
        50
      );
      camera.position.set(4, 3.3, 4);
      camera.lookAt(0, 0.1, 0);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      // Subtle lighting
      const ambient = new THREE.AmbientLight(0xffffff, 0.85);
      scene.add(ambient);
      const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
      dirLight.position.set(4, 6, 3);
      scene.add(dirLight);

      const isHero = tone === 'hero';
      const lineColor = isHero ? 0xe6f2ef : 0x0f4c45;
      const blockColorA = isHero ? 0x2fa393 : 0x0f4c45;
      const blockColorB = isHero ? 0x1d6b61 : 0x3b7a72;
      const accentColor = isHero ? 0xeb8658 : 0xb84e21;

      const root = new THREE.Group();
      scene.add(root);

      const disposables = [];

      function addRoomBlock(w, h, d, x, y, z, color, opacity) {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mat = new THREE.MeshStandardMaterial({
          color,
          transparent: true,
          opacity,
          roughness: 0.45,
          metalness: 0.1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);

        const edges = new THREE.EdgesGeometry(geo);
        const edgeMat = new THREE.LineBasicMaterial({
          color: lineColor,
          transparent: true,
          opacity: isHero ? 0.48 : 0.42,
        });
        const wireframe = new THREE.LineSegments(edges, edgeMat);
        mesh.add(wireframe);

        root.add(mesh);
        disposables.push(geo, mat, edges, edgeMat);
        return mesh;
      }

      // Base shared living deck
      addRoomBlock(1.45, 0.34, 1.35, 0, -0.46, 0, blockColorB, isHero ? 0.34 : 0.16);
      // Left room wing
      const leftRoom = addRoomBlock(0.72, 0.62, 0.96, -0.28, 0.02, -0.1, blockColorA, isHero ? 0.38 : 0.2);
      // Right upper mezzanine wing
      const topRoom = addRoomBlock(0.68, 0.48, 0.68, 0.32, 0.24, 0.2, blockColorA, isHero ? 0.3 : 0.16);

      // Shared copper beacon node (representing the shared ledger key)
      const orbGeo = new THREE.OctahedronGeometry(0.15, 0);
      const orbMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.3,
        metalness: 0.15,
        emissive: accentColor,
        emissiveIntensity: isHero ? 0.28 : 0.12,
      });
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(0.32, 0.72, 0.2);
      root.add(orb);
      disposables.push(orbGeo, orbMat);

      // Subtle floating base ring
      const ringGeo = new THREE.RingGeometry(0.95, 0.985, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: lineColor,
        transparent: true,
        opacity: isHero ? 0.2 : 0.16,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.66;
      root.add(ring);
      disposables.push(ringGeo, ringMat);

      const handleResize = () => {
        if (disposed || !renderer) return;
        const w = Math.max(container.clientWidth, 120);
        const h = Math.max(container.clientHeight, 120);
        const a = w / h;
        camera.left = (-frustum * a) / 2;
        camera.right = (frustum * a) / 2;
        camera.top = frustum / 2;
        camera.bottom = -frustum / 2;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);

      const clock = new THREE.Clock();
      let paused = document.hidden;

      const onVisibilityChange = () => {
        paused = document.hidden;
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      const animate = () => {
        if (disposed) return;
        frameId = requestAnimationFrame(animate);
        if (paused) return;

        const t = clock.getElapsedTime();
        root.rotation.y = Math.sin(t * 0.28) * 0.26 + t * 0.08;
        leftRoom.position.y = 0.02 + Math.sin(t * 0.9) * 0.025;
        topRoom.position.y = 0.24 + Math.cos(t * 0.8) * 0.032;
        orb.rotation.y = t * 0.8;
        orb.rotation.x = Math.sin(t * 0.6) * 0.25;
        orb.position.y = 0.72 + Math.sin(t * 1.4) * 0.05;

        renderer.render(scene, camera);
      };
      animate();

      return () => {
        disposed = true;
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (frameId !== null) cancelAnimationFrame(frameId);
        if (resizeObserver) resizeObserver.disconnect();
        disposables.forEach((d) => d.dispose && d.dispose());
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement && renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      if (renderer) {
        try {
          renderer.dispose();
        } catch {
          // ignore
        }
      }
      if (onError) onError();
    }
  }, [tone, onError]);

  return <div ref={containerRef} className="w-full h-full pointer-events-none select-none" aria-hidden="true" />;
}
