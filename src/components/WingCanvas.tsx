import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildWingModel, BuiltWingModel } from '../three/wingModel';
import { WING_PARTS } from '../data/wingData';
import { CameraPreset, WingPartId } from '../types';
import { GestureCameraInput } from '../types/gesture';

interface WingCanvasProps {
  servoAngle: number;
  selectedPartId: WingPartId | null;
  onSelectPart: (partId: WingPartId | null) => void;
  explodeProgress: number;
  seeThrough: boolean;
  wireframe: boolean;
  autoRotate: boolean;
  partVisibility: Record<WingPartId, boolean>;
  cameraPresetTrigger: { preset: CameraPreset; id: number } | null;
  resetCameraTrigger: number;
  zoomTrigger: { type: 'in' | 'out'; id: number } | null;
  autoFitOnExplodeTrigger: number;
  collapseRestoreTrigger: number;
  gestureInputRef: React.MutableRefObject<GestureCameraInput | null>;
  onStlError?: (msg: string) => void;
}

interface HoverHudState {
  partId: WingPartId;
  name: string;
  assembly: string;
  x: number;
  y: number;
}

export const WingCanvas: React.FC<WingCanvasProps> = ({
  servoAngle,
  selectedPartId,
  onSelectPart,
  explodeProgress,
  seeThrough,
  wireframe,
  autoRotate,
  partVisibility,
  cameraPresetTrigger,
  resetCameraTrigger,
  zoomTrigger,
  autoFitOnExplodeTrigger,
  collapseRestoreTrigger,
  gestureInputRef,
  onStlError,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<BuiltWingModel | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const [hoverHud, setHoverHud] = useState<HoverHudState | null>(null);

  const currentExplodeRef = useRef(explodeProgress);
  const targetExplodeRef = useRef(explodeProgress);
  const onSelectPartRef = useRef(onSelectPart);
  const hoveredIdRef = useRef<WingPartId | null>(null);
  const selectedIdRef = useRef<WingPartId | null>(selectedPartId);

  const cameraTargetPos = useRef<THREE.Vector3 | null>(null);
  const cameraTargetLookAt = useRef<THREE.Vector3 | null>(null);
  const preExplodeCamPos = useRef<THREE.Vector3 | null>(null);
  const preExplodeCamLookAt = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    targetExplodeRef.current = explodeProgress;
  }, [explodeProgress]);

  useEffect(() => {
    onSelectPartRef.current = onSelectPart;
  }, [onSelectPart]);

  useEffect(() => {
    selectedIdRef.current = selectedPartId;
    modelRef.current?.highlightPart(selectedPartId, hoveredIdRef.current);
  }, [selectedPartId]);

  useEffect(() => {
    modelRef.current?.updateServoAngle(servoAngle);
  }, [servoAngle]);

  useEffect(() => {
    modelRef.current?.setSeeThrough(seeThrough);
  }, [seeThrough]);

  useEffect(() => {
    modelRef.current?.setWireframe(wireframe);
  }, [wireframe]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    if (!modelRef.current) return;
    (Object.entries(partVisibility) as [WingPartId, boolean][]).forEach(([id, visible]) => {
      modelRef.current?.setPartVisibility(id, visible);
    });
  }, [partVisibility]);

  const computeFitTransform = useCallback(() => {
    if (!modelRef.current || !cameraRef.current || !controlsRef.current) return null;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const box = new THREE.Box3().setFromObject(modelRef.current.rootGroup);
    if (box.isEmpty()) return null;

    const center = new THREE.Vector3();
    box.getCenter(center);
    const size = new THREE.Vector3();
    box.getSize(size);

    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const aspect = camera.aspect || 1;
    const margin = 1.45;
    const distV = (size.y * margin) / (2 * Math.tan(fovRad / 2));
    const maxHoriz = Math.max(size.x, size.z) * margin;
    const distH = maxHoriz / (2 * Math.tan(fovRad / 2) * aspect);
    const dist = Math.max(distV, distH, 240);

    const dir = new THREE.Vector3().subVectors(camera.position, controls.target);
    if (dir.lengthSq() < 1e-4) dir.set(270, 200, -230);
    dir.normalize();

    return {
      pos: center.clone().addScaledVector(dir, dist),
      lookAt: center,
    };
  }, []);

  useEffect(() => {
    if (!cameraPresetTrigger || !cameraRef.current || !controlsRef.current) return;
    const { preset } = cameraPresetTrigger;
    const pos = new THREE.Vector3(270, 200, -230);
    const lookAt = new THREE.Vector3(0, 22, 80);

    switch (preset) {
      case 'fit': {
        const fit = computeFitTransform();
        if (fit) {
          pos.copy(fit.pos);
          lookAt.copy(fit.lookAt);
        }
        break;
      }
      case 'top':
        pos.set(0, 440, 80.1);
        lookAt.set(0, 20, 80);
        break;
      case 'side':
        pos.set(390, 45, 80);
        lookAt.set(0, 22, 80);
        break;
      case 'front':
        pos.set(0, 65, -280);
        lookAt.set(0, 24, 80);
        break;
      case 'servo-bay':
        pos.set(70, 85, -55);
        lookAt.set(0, 24, 5);
        break;
      case 'wing-hub':
        pos.set(95, 105, -25);
        lookAt.set(7.2, 38, 16);
        break;
    }

    cameraTargetPos.current = pos;
    cameraTargetLookAt.current = lookAt;
  }, [cameraPresetTrigger, computeFitTransform]);

  useEffect(() => {
    if (!resetCameraTrigger) return;
    cameraTargetPos.current = new THREE.Vector3(270, 200, -230);
    cameraTargetLookAt.current = new THREE.Vector3(0, 22, 80);
  }, [resetCameraTrigger]);

  useEffect(() => {
    if (!zoomTrigger || !cameraRef.current || !controlsRef.current) return;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const factor = zoomTrigger.type === 'in' ? 0.78 : 1.28;
    const curDist = camera.position.distanceTo(controls.target);
    const newDist = THREE.MathUtils.clamp(curDist * factor, controls.minDistance, controls.maxDistance);
    const dir = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
    cameraTargetPos.current = controls.target.clone().addScaledVector(dir, newDist);
    cameraTargetLookAt.current = controls.target.clone();
  }, [zoomTrigger]);

  // Auto-dolly on explode & restore on collapse
  useEffect(() => {
    if (!autoFitOnExplodeTrigger || !cameraRef.current || !controlsRef.current) return;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    preExplodeCamPos.current = camera.position.clone();
    preExplodeCamLookAt.current = controls.target.clone();

    const curDist = camera.position.distanceTo(controls.target);
    const minExplodeDist = 520;
    if (curDist < minExplodeDist) {
      const dir = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
      const targetLookAt = new THREE.Vector3(0, 65, 80);
      cameraTargetPos.current = targetLookAt.clone().addScaledVector(dir, minExplodeDist);
      cameraTargetLookAt.current = targetLookAt;
    }
  }, [autoFitOnExplodeTrigger]);

  useEffect(() => {
    if (!collapseRestoreTrigger || !preExplodeCamPos.current || !preExplodeCamLookAt.current) return;
    cameraTargetPos.current = preExplodeCamPos.current.clone();
    cameraTargetLookAt.current = preExplodeCamLookAt.current.clone();
  }, [collapseRestoreTrigger]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050608);
    scene.fog = new THREE.FogExp2(0x050608, 0.00055);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(45, width / height, 1, 5000);
    camera.position.set(270, 200, -230);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Lighting
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.95));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
    keyLight.position.set(240, 420, -180);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00e5ff, 0.55);
    rimLight.position.set(-240, 140, 280);
    scene.add(rimLight);

    // Holographic floor grid
    const grid = new THREE.GridHelper(900, 36, 0x0ea5e9, 0x172536);
    grid.position.y = -8;
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.35;
    });
    scene.add(grid);

    // Model
    const wingModel = buildWingModel(onStlError);
    scene.add(wingModel.rootGroup);
    modelRef.current = wingModel;
    wingModel.updateServoAngle(servoAngle);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 40;
    controls.maxDistance = 1800;
    controls.target.set(0, 22, 80);
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.1;
    controls.maxPolarAngle = Math.PI / 2 + 0.25;
    controlsRef.current = controls;

    // Raycasting for hover HUD & click selection
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let isDragging = false;
    let downPos = { x: 0, y: 0 };

    const findVisiblePartHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(wingModel.rootGroup.children, true);
      return hits.find((h) => {
        if (!h.object.userData?.partId) return false;
        let cur: THREE.Object3D | null = h.object;
        while (cur && cur !== wingModel.rootGroup) {
          if (!cur.visible) return false;
          cur = cur.parent;
        }
        return true;
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = false;
      downPos = { x: e.clientX, y: e.clientY };
      cameraTargetPos.current = null;
      cameraTargetLookAt.current = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) {
        isDragging = true;
      }
      if (isDragging) {
        container.style.cursor = 'grabbing';
        setHoverHud(null);
        return;
      }

      const hit = findVisiblePartHit(e.clientX, e.clientY);
      const hitId = (hit?.object.userData?.partId as WingPartId | undefined) ?? null;
      if (hitId) {
        container.style.cursor = 'pointer';
        if (hoveredIdRef.current !== hitId) {
          hoveredIdRef.current = hitId;
          wingModel.highlightPart(selectedIdRef.current, hitId);
        }
        const info = WING_PARTS.find((p) => p.id === hitId);
        if (info) {
          setHoverHud({
            partId: hitId,
            name: info.name,
            assembly: info.assembly,
            x: e.clientX,
            y: e.clientY,
          });
        }
      } else {
        container.style.cursor = 'grab';
        if (hoveredIdRef.current !== null) {
          hoveredIdRef.current = null;
          wingModel.highlightPart(selectedIdRef.current, null);
        }
        setHoverHud(null);
      }
    };

    const onPointerLeave = () => {
      if (hoveredIdRef.current !== null) {
        hoveredIdRef.current = null;
        wingModel.highlightPart(selectedIdRef.current, null);
      }
      setHoverHud(null);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isDragging) return;
      const hit = findVisiblePartHit(e.clientX, e.clientY);
      const hitId = (hit?.object.userData?.partId as WingPartId | undefined) ?? null;
      onSelectPartRef.current(hitId);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerleave', onPointerLeave);
    dom.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        }
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsedSec = performance.now() * 0.001;

      const target = targetExplodeRef.current;
      const current = currentExplodeRef.current;
      if (Math.abs(target - current) > 0.0005) {
        currentExplodeRef.current += (target - current) * 0.14;
        wingModel.updateExplosion(currentExplodeRef.current);
      } else if (current !== target) {
        currentExplodeRef.current = target;
        wingModel.updateExplosion(target);
      }

      if (cameraTargetPos.current && cameraTargetLookAt.current) {
        camera.position.lerp(cameraTargetPos.current, 0.1);
        controls.target.lerp(cameraTargetLookAt.current, 0.1);
        if (
          camera.position.distanceTo(cameraTargetPos.current) < 0.5 &&
          controls.target.distanceTo(cameraTargetLookAt.current) < 0.5
        ) {
          camera.position.copy(cameraTargetPos.current);
          controls.target.copy(cameraTargetLookAt.current);
          cameraTargetPos.current = null;
          cameraTargetLookAt.current = null;
        }
      }

      if (gestureInputRef.current && gestureInputRef.current.active) {
        const { rotateDeltaX, zoomDelta } = gestureInputRef.current;
        if (Math.abs(rotateDeltaX) > 0.0001) {
          cameraTargetPos.current = null;
          cameraTargetLookAt.current = null;
          const offset = camera.position.clone().sub(controls.target);
          offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotateDeltaX);
          camera.position.copy(controls.target).add(offset);
        }
        if (Math.abs(zoomDelta) > 0.001) {
          cameraTargetPos.current = null;
          cameraTargetLookAt.current = null;
          const curDist = camera.position.distanceTo(controls.target);
          const nextDist = THREE.MathUtils.clamp(curDist + zoomDelta * 45, controls.minDistance, controls.maxDistance);
          const dir = camera.position.clone().sub(controls.target).normalize();
          camera.position.copy(controls.target).addScaledVector(dir, nextDist);
        }
      }

      wingModel.updateHighlightAnimation(elapsedSec);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      grid.geometry.dispose();
      gridMats.forEach((m) => m.dispose());
      wingModel.dispose();
      renderer.dispose();
      if (container.contains(dom)) container.removeChild(dom);
    };
  }, []);

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full overflow-hidden">
      {hoverHud && (
        <div
          className="pointer-events-none fixed z-30 px-2.5 py-1.5 rounded-lg bg-[#05070d]/90 border border-cyan-400/50 backdrop-blur-md shadow-[0_0_16px_rgba(0,229,255,0.28)] font-tech text-[11px]"
          style={{ left: hoverHud.x + 14, top: hoverHud.y + 14 }}
        >
          <div className="text-[#00E5FF] font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]" />
            {hoverHud.name}
          </div>
          <div className="text-[10px] text-slate-400">{hoverHud.assembly} • Click to inspect</div>
        </div>
      )}
    </div>
  );
};
