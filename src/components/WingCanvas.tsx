import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildWingModel, BuiltWingModel } from '../three/wingModel';
import { DESIGN_CONFIGS } from '../data/wingData';
import { CameraPreset, DesignId, WingPartId } from '../types';
import { GestureCameraInput } from '../types/gesture';

export interface WingCommand {
  type: 'set' | 'target' | 'auto-on' | 'auto-off';
  deg?: number;
  id: number;
}

interface WingCanvasProps {
  designId: DesignId;
  wingCommand: WingCommand | null;
  onServoDisplayChange: (deg: number) => void;
  onAutoCycleStopped?: () => void;
  selectedPartId: WingPartId | null;
  onSelectPart: (partId: WingPartId | null) => void;
  explodeProgress: number;
  seeThrough: boolean;
  wireframe: boolean;
  autoRotate: boolean;
  partVisibility: Partial<Record<WingPartId, boolean>>;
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

declare global {
  interface Window {
    __WING_DEBUG__?: () => {
      design: DesignId | undefined;
      servo: number;
      explode: number;
      hasNaN: boolean;
      geometries: number;
      textures: number;
      programs: number;
    };
  }
}

export const WingCanvas: React.FC<WingCanvasProps> = ({
  designId,
  wingCommand,
  onServoDisplayChange,
  onAutoCycleStopped,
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
  const sceneRef = useRef<THREE.Scene | null>(null);
  const modelRef = useRef<BuiltWingModel | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  const [hoverHud, setHoverHud] = useState<HoverHudState | null>(null);

  // Live animation refs read by the single requestAnimationFrame loop
  const servoAngleRef = useRef(90);
  const lastReportedServoRef = useRef(90);
  const wingModeRef = useRef<'idle' | 'target' | 'auto'>('idle');
  const wingTargetDegRef = useRef<number>(90);
  const autoPhaseRef = useRef<number>(Math.PI / 2);

  const currentExplodeRef = useRef(explodeProgress);
  const targetExplodeRef = useRef(explodeProgress);
  const seeThroughRef = useRef(seeThrough);
  const wireframeRef = useRef(wireframe);
  const partVisibilityRef = useRef(partVisibility);
  const designIdRef = useRef<DesignId>(designId);
  const hoveredIdRef = useRef<WingPartId | null>(null);
  const selectedIdRef = useRef<WingPartId | null>(selectedPartId);

  const onSelectPartRef = useRef(onSelectPart);
  const onServoDisplayChangeRef = useRef(onServoDisplayChange);
  const onAutoCycleStoppedRef = useRef(onAutoCycleStopped);
  const onStlErrorRef = useRef(onStlError);

  const cameraTargetPos = useRef<THREE.Vector3 | null>(null);
  const cameraTargetLookAt = useRef<THREE.Vector3 | null>(null);
  const preExplodeCamPos = useRef<THREE.Vector3 | null>(null);
  const preExplodeCamLookAt = useRef<THREE.Vector3 | null>(null);
  const userOrbitedWhileExplodedRef = useRef<boolean>(false);

  useEffect(() => {
    onSelectPartRef.current = onSelectPart;
  }, [onSelectPart]);

  useEffect(() => {
    onServoDisplayChangeRef.current = onServoDisplayChange;
  }, [onServoDisplayChange]);

  useEffect(() => {
    onAutoCycleStoppedRef.current = onAutoCycleStopped;
  }, [onAutoCycleStopped]);

  useEffect(() => {
    onStlErrorRef.current = onStlError;
  }, [onStlError]);

  useEffect(() => {
    targetExplodeRef.current = explodeProgress;
  }, [explodeProgress]);

  useEffect(() => {
    seeThroughRef.current = seeThrough;
    modelRef.current?.setSeeThrough(seeThrough);
  }, [seeThrough]);

  useEffect(() => {
    wireframeRef.current = wireframe;
    modelRef.current?.setWireframe(wireframe);
  }, [wireframe]);

  useEffect(() => {
    partVisibilityRef.current = partVisibility;
    if (!modelRef.current) return;
    (Object.entries(partVisibility) as [WingPartId, boolean][]).forEach(([id, visible]) => {
      modelRef.current?.setPartVisibility(id, visible !== false);
    });
  }, [partVisibility]);

  useEffect(() => {
    designIdRef.current = designId;
  }, [designId]);

  useEffect(() => {
    selectedIdRef.current = selectedPartId;
    modelRef.current?.highlightPart(selectedPartId, hoveredIdRef.current);
  }, [selectedPartId]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Handle imperative wing commands without restarting or duplicating loops
  useEffect(() => {
    if (!wingCommand) return;
    if (wingCommand.type === 'set' && typeof wingCommand.deg === 'number') {
      const clamped = Math.max(0, Math.min(90, wingCommand.deg));
      wingModeRef.current = 'idle';
      servoAngleRef.current = clamped;
      modelRef.current?.updateServoAngle(clamped);
      const rounded = Math.round(clamped);
      if (lastReportedServoRef.current !== rounded) {
        lastReportedServoRef.current = rounded;
        onServoDisplayChangeRef.current(rounded);
      }
    } else if (wingCommand.type === 'target' && typeof wingCommand.deg === 'number') {
      wingTargetDegRef.current = Math.max(0, Math.min(90, wingCommand.deg));
      wingModeRef.current = 'target';
    } else if (wingCommand.type === 'auto-on') {
      // Start smoothly from the current angle without jumping
      const norm = THREE.MathUtils.clamp((servoAngleRef.current - 45) / 45, -1, 1);
      autoPhaseRef.current = Math.asin(norm);
      wingModeRef.current = 'auto';
    } else if (wingCommand.type === 'auto-off') {
      if (wingModeRef.current === 'auto') {
        wingModeRef.current = 'idle';
      }
    }
  }, [wingCommand]);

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

  const applyPreset = useCallback(
    (preset: CameraPreset) => {
      if (!cameraRef.current || !controlsRef.current) return;
      const cfg = DESIGN_CONFIGS[designIdRef.current];
      const pos = new THREE.Vector3(270, 200, -230);
      const lookAt = new THREE.Vector3(0, 22, cfg.centerZ);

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
          pos.set(0, 440, cfg.centerZ + 0.1);
          lookAt.set(0, 20, cfg.centerZ);
          break;
        case 'side':
          pos.set(390, 45, cfg.centerZ);
          lookAt.set(0, 22, cfg.centerZ);
          break;
        case 'front':
          pos.set(0, 65, -280);
          lookAt.set(0, 24, cfg.centerZ);
          break;
        case 'servo-bay':
          pos.set(70, 85, -55);
          lookAt.set(0, cfg.servoY + 2, 4);
          break;
        case 'wing-hub':
          if (cfg.hasLink) {
            pos.set(95, 105, -25);
            lookAt.set(7.2, 38, 16);
          } else {
            pos.set(80, 95, -45);
            lookAt.set(7.2, cfg.hubY, cfg.pivotZ);
          }
          break;
      }

      cameraTargetPos.current = pos;
      cameraTargetLookAt.current = lookAt;
    },
    [computeFitTransform]
  );

  // Swap 3D model ONLY when designId changes (never on servoAngle or inline callback changes)
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (modelRef.current?.config.id === designId) return;

    let cancelled = false;
    const prev = modelRef.current;
    if (prev) {
      scene.remove(prev.rootGroup);
      prev.dispose();
    }

    const cfg = DESIGN_CONFIGS[designId];
    const nextModel = buildWingModel(cfg, (msg) => onStlErrorRef.current?.(msg));
    nextModel.updateServoAngle(servoAngleRef.current);
    nextModel.updateExplosion(currentExplodeRef.current);
    nextModel.setSeeThrough(seeThroughRef.current);
    nextModel.setWireframe(wireframeRef.current);
    (Object.entries(partVisibilityRef.current) as [WingPartId, boolean][]).forEach(([id, visible]) => {
      nextModel.setPartVisibility(id, visible !== false);
    });
    nextModel.highlightPart(selectedIdRef.current, null);
    hoveredIdRef.current = null;
    setHoverHud(null);

    scene.add(nextModel.rootGroup);
    modelRef.current = nextModel;

    nextModel.stlLoadedPromise.then(() => {
      if (!cancelled) {
        applyPreset('fit');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [designId, applyPreset]);

  useEffect(() => {
    if (!cameraPresetTrigger) return;
    applyPreset(cameraPresetTrigger.preset);
  }, [cameraPresetTrigger, applyPreset]);

  useEffect(() => {
    if (!resetCameraTrigger) return;
    const cfg = DESIGN_CONFIGS[designIdRef.current];
    cameraTargetPos.current = new THREE.Vector3(270, 200, -230);
    cameraTargetLookAt.current = new THREE.Vector3(0, 22, cfg.centerZ);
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

  useEffect(() => {
    if (!autoFitOnExplodeTrigger || !cameraRef.current || !controlsRef.current) return;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    userOrbitedWhileExplodedRef.current = false;
    preExplodeCamPos.current = camera.position.clone();
    preExplodeCamLookAt.current = controls.target.clone();

    const cfg = DESIGN_CONFIGS[designIdRef.current];
    const curDist = camera.position.distanceTo(controls.target);
    const minExplodeDist = 520;
    if (curDist < minExplodeDist) {
      const dir = new THREE.Vector3().subVectors(camera.position, controls.target);
      if (dir.lengthSq() < 1e-4) dir.set(270, 200, -230);
      dir.normalize();
      const targetLookAt = new THREE.Vector3(0, 65, cfg.centerZ);
      cameraTargetPos.current = targetLookAt.clone().addScaledVector(dir, minExplodeDist);
      cameraTargetLookAt.current = targetLookAt;
    }
  }, [autoFitOnExplodeTrigger]);

  useEffect(() => {
    if (!collapseRestoreTrigger || !preExplodeCamPos.current || !preExplodeCamLookAt.current) return;
    if (!userOrbitedWhileExplodedRef.current) {
      cameraTargetPos.current = preExplodeCamPos.current.clone();
      cameraTargetLookAt.current = preExplodeCamLookAt.current.clone();
    }
  }, [collapseRestoreTrigger]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050608);
    scene.fog = new THREE.FogExp2(0x050608, 0.00055);
    sceneRef.current = scene;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const initialCfg = DESIGN_CONFIGS[designIdRef.current];
    const camera = new THREE.PerspectiveCamera(45, width / height, 1, 5000);
    camera.position.set(270, 200, -230);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.95));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
    keyLight.position.set(240, 420, -180);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.6;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00e5ff, 0.55);
    rimLight.position.set(-240, 140, 280);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(900, 36, 0x0ea5e9, 0x172536);
    grid.position.y = -8;
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.35;
    });
    scene.add(grid);

    const wingModel = buildWingModel(initialCfg, (msg) => onStlErrorRef.current?.(msg));
    wingModel.updateServoAngle(servoAngleRef.current);
    wingModel.updateExplosion(currentExplodeRef.current);
    wingModel.setSeeThrough(seeThroughRef.current);
    wingModel.setWireframe(wireframeRef.current);
    scene.add(wingModel.rootGroup);
    modelRef.current = wingModel;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 40;
    controls.maxDistance = 1800;
    controls.target.set(0, 22, initialCfg.centerZ);
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.1;
    controls.maxPolarAngle = Math.PI / 2 + 0.25;
    controlsRef.current = controls;

    // Never fight OrbitControls: cancel programmatic camera motion if user orbits manually
    const onControlsStart = () => {
      cameraTargetPos.current = null;
      cameraTargetLookAt.current = null;
      if (targetExplodeRef.current > 0.04 || currentExplodeRef.current > 0.04) {
        userOrbitedWhileExplodedRef.current = true;
      }
    };
    controls.addEventListener('start', onControlsStart);

    // Throttled raycasting for hover HUD & click selection
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let isDragging = false;
    let downPos = { x: 0, y: 0 };
    let lastHoverRayTime = 0;

    const findVisiblePartHit = (clientX: number, clientY: number) => {
      const currentModel = modelRef.current;
      if (!currentModel) return undefined;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return undefined;
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(currentModel.rootGroup.children, true);
      return hits.find((h) => {
        if (!h.object.userData?.partId) return false;
        let cur: THREE.Object3D | null = h.object;
        while (cur && cur !== currentModel.rootGroup) {
          if (!cur.visible) return false;
          cur = cur.parent;
        }
        return true;
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = false;
      downPos = { x: e.clientX, y: e.clientY };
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

      const now = performance.now();
      if (now - lastHoverRayTime < 40) return;
      lastHoverRayTime = now;

      const hit = findVisiblePartHit(e.clientX, e.clientY);
      const hitId = (hit?.object.userData?.partId as WingPartId | undefined) ?? null;
      if (hitId) {
        container.style.cursor = 'pointer';
        if (hoveredIdRef.current !== hitId) {
          hoveredIdRef.current = hitId;
          modelRef.current?.highlightPart(selectedIdRef.current, hitId);
        }
        const info = DESIGN_CONFIGS[designIdRef.current].parts.find((p) => p.id === hitId);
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
          modelRef.current?.highlightPart(selectedIdRef.current, null);
        }
        setHoverHud(null);
      }
    };

    const onPointerLeave = () => {
      if (hoveredIdRef.current !== null) {
        hoveredIdRef.current = null;
        modelRef.current?.highlightPart(selectedIdRef.current, null);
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

    const syncRendererSize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      }
    };

    const resizeObserver = new ResizeObserver(() => syncRendererSize());
    resizeObserver.observe(container);

    const onOrientationOrFs = () => {
      syncRendererSize();
      setTimeout(syncRendererSize, 80);
    };
    window.addEventListener('orientationchange', onOrientationOrFs);
    document.addEventListener('fullscreenchange', onOrientationOrFs);
    document.addEventListener('webkitfullscreenchange', onOrientationOrFs);

    // Expose read-only diagnostics for automated verification
    window.__WING_DEBUG__ = () => ({
      design: modelRef.current?.config.id,
      servo: servoAngleRef.current,
      explode: currentExplodeRef.current,
      hasNaN: modelRef.current?.hasNaNInWingGeometry() ?? false,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0,
    });

    // Single unified delta-time requestAnimationFrame loop
    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastHudSyncTime = 0;
    let isDisposed = false;

    const animate = (now: number) => {
      if (isDisposed || document.hidden) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);

      const dt = Math.min(Math.max((now - lastFrameTime) / 1000, 0), 0.05);
      lastFrameTime = now;
      const elapsedSec = now * 0.001;
      const currentModel = modelRef.current;

      // 1. Wing servo animation (delta-time driven)
      if (wingModeRef.current === 'target') {
        const targetDeg = wingTargetDegRef.current;
        const diff = targetDeg - servoAngleRef.current;
        if (Math.abs(diff) <= 0.35) {
          servoAngleRef.current = targetDeg;
          wingModeRef.current = 'idle';
          currentModel?.updateServoAngle(targetDeg);
          const rounded = Math.round(targetDeg);
          lastReportedServoRef.current = rounded;
          onServoDisplayChangeRef.current(rounded);
          onAutoCycleStoppedRef.current?.();
        } else {
          servoAngleRef.current += Math.sign(diff) * Math.min(Math.abs(diff), 135 * dt);
          currentModel?.updateServoAngle(servoAngleRef.current);
        }
      } else if (wingModeRef.current === 'auto') {
        autoPhaseRef.current += dt * 1.45;
        servoAngleRef.current = 45 + 45 * Math.sin(autoPhaseRef.current);
        currentModel?.updateServoAngle(servoAngleRef.current);
      }

      // Throttled HUD readout update (~20 Hz or when integer degree changes)
      if (wingModeRef.current !== 'idle' && now - lastHudSyncTime >= 50) {
        const rounded = Math.round(servoAngleRef.current);
        if (rounded !== lastReportedServoRef.current) {
          lastReportedServoRef.current = rounded;
          onServoDisplayChangeRef.current(rounded);
        }
        lastHudSyncTime = now;
      }

      // 2. Exploded view (delta-time exponential damping)
      const targetExp = targetExplodeRef.current;
      const currentExp = currentExplodeRef.current;
      if (Math.abs(targetExp - currentExp) > 0.002) {
        const dampExp = 1 - Math.exp(-9 * dt);
        currentExplodeRef.current += (targetExp - currentExp) * dampExp;
        currentModel?.updateExplosion(currentExplodeRef.current);
      } else if (currentExp !== targetExp) {
        currentExplodeRef.current = targetExp;
        currentModel?.updateExplosion(targetExp);
      }

      // 3. Camera preset / auto-dolly (delta-time exponential damping)
      if (cameraTargetPos.current && cameraTargetLookAt.current) {
        const dampCam = 1 - Math.exp(-8 * dt);
        camera.position.lerp(cameraTargetPos.current, dampCam);
        controls.target.lerp(cameraTargetLookAt.current, dampCam);
        if (
          camera.position.distanceTo(cameraTargetPos.current) < 0.6 &&
          controls.target.distanceTo(cameraTargetLookAt.current) < 0.6
        ) {
          camera.position.copy(cameraTargetPos.current);
          controls.target.copy(cameraTargetLookAt.current);
          cameraTargetPos.current = null;
          cameraTargetLookAt.current = null;
        }
      }

      // 4. Gesture camera motion (delta-time scaled)
      if (gestureInputRef.current && gestureInputRef.current.active) {
        const { rotateDeltaX, zoomDelta } = gestureInputRef.current;
        if (Math.abs(rotateDeltaX) > 0.0001) {
          cameraTargetPos.current = null;
          cameraTargetLookAt.current = null;
          const offset = camera.position.clone().sub(controls.target);
          offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotateDeltaX * Math.min(dt * 60, 2));
          camera.position.copy(controls.target).add(offset);
        }
        if (Math.abs(zoomDelta) > 0.001) {
          cameraTargetPos.current = null;
          cameraTargetLookAt.current = null;
          const curDist = camera.position.distanceTo(controls.target);
          const nextDist = THREE.MathUtils.clamp(
            curDist + zoomDelta * 45 * Math.min(dt * 60, 2),
            controls.minDistance,
            controls.maxDistance
          );
          const dir = camera.position.clone().sub(controls.target).normalize();
          camera.position.copy(controls.target).addScaledVector(dir, nextDist);
        }
      }

      currentModel?.updateHighlightAnimation(elapsedSec);
      controls.update();
      renderer.render(scene, camera);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!isDisposed && !rafId) {
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (!document.hidden) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      isDisposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('orientationchange', onOrientationOrFs);
      document.removeEventListener('fullscreenchange', onOrientationOrFs);
      document.removeEventListener('webkitfullscreenchange', onOrientationOrFs);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      grid.geometry.dispose();
      gridMats.forEach((m) => m.dispose());
      modelRef.current?.dispose();
      modelRef.current = null;
      sceneRef.current = null;
      rendererRef.current = null;
      renderer.dispose();
      delete window.__WING_DEBUG__;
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
