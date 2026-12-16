import React, { useState, useCallback, useEffect, useRef } from 'react';
import { WingCanvas } from './components/WingCanvas';
import { HudHeader, EngineeringModalTab } from './components/HudHeader';
import { PartsList } from './components/PartsList';
import { PartInfoPanel } from './components/PartInfoPanel';
import { ControlBar } from './components/ControlBar';
import { EngineeringModal } from './components/EngineeringModal';
import { GestureManager } from './components/GestureControl/GestureManager';
import { CameraPreset, DesignId, WingPartId } from './types';
import { GestureCameraInput } from './types/gesture';
import { DESIGN_CONFIGS } from './data/wingData';
import {
  MousePointer,
  ChevronLeft,
  ChevronRight,
  Layers,
  Sliders,
  X,
  AlertTriangle,
} from 'lucide-react';

function getInitialDesignFromUrl(): DesignId {
  const params = new URLSearchParams(window.location.search);
  return params.get('design') === 'original' ? 'original' : 'wind-tunnel';
}

export default function App() {
  const [designId, setDesignId] = useState<DesignId>(getInitialDesignFromUrl);
  const [servoAngle, setServoAngle] = useState<number>(90);
  const [wingTargetAngle, setWingTargetAngle] = useState<number | null>(null);
  const [isAutoCycling, setIsAutoCycling] = useState<boolean>(false);

  const [selectedPartId, setSelectedPartId] = useState<WingPartId | null>(null);
  const [isExploded, setIsExploded] = useState<boolean>(false);
  const [explodeProgress, setExplodeProgress] = useState<number>(0);
  const [seeThrough, setSeeThrough] = useState<boolean>(false);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [partVisibility, setPartVisibility] = useState<Partial<Record<WingPartId, boolean>>>({});

  const [cameraPresetTrigger, setCameraPresetTrigger] = useState<{ preset: CameraPreset; id: number } | null>(null);
  const [resetCameraTrigger, setResetCameraTrigger] = useState<number>(0);
  const [zoomTrigger, setZoomTrigger] = useState<{ type: 'in' | 'out'; id: number } | null>(null);
  const [autoFitOnExplodeTrigger, setAutoFitOnExplodeTrigger] = useState<number>(0);
  const [collapseRestoreTrigger, setCollapseRestoreTrigger] = useState<number>(0);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalTab, setModalTab] = useState<EngineeringModalTab>('comparison');

  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showLeftInFullscreen, setShowLeftInFullscreen] = useState<boolean>(false);
  const [showRightInFullscreen, setShowRightInFullscreen] = useState<boolean>(false);

  const [mobileTab, setMobileTab] = useState<'parts' | 'info' | 'none'>('none');

  const [isGestureControlActive, setIsGestureControlActive] = useState<boolean>(false);
  const [gestureError, setGestureError] = useState<string | null>(null);
  const [stlError, setStlError] = useState<string | null>(null);
  const gestureInputRef = useRef<GestureCameraInput>({ rotateDeltaX: 0, zoomDelta: 0, active: false });
  const servoAngleRef = useRef<number>(90);

  useEffect(() => {
    servoAngleRef.current = servoAngle;
  }, [servoAngle]);

  const activeConfig = DESIGN_CONFIGS[designId];
  const selectedPart = activeConfig.parts.find((p) => p.id === selectedPartId) || null;

  // Sync URL ?design=original without reloading page
  const handleSelectDesign = useCallback((nextDesign: DesignId) => {
    setDesignId(nextDesign);
    setStlError(null);
    setSelectedPartId((prev) => {
      if (!prev) return null;
      return DESIGN_CONFIGS[nextDesign].parts.some((p) => p.id === prev) ? prev : null;
    });
    if (nextDesign === 'original') {
      setModalTab((t) => (t === 'wind-tunnel' ? 'comparison' : t));
    }

    const url = new URL(window.location.href);
    if (nextDesign === 'original') {
      url.searchParams.set('design', 'original');
    } else {
      url.searchParams.delete('design');
    }
    window.history.replaceState(null, '', url.toString());
  }, []);

  // Smooth wing animation for Auto-cycle and Open / Close targets
  useEffect(() => {
    if (!isAutoCycling && wingTargetAngle === null) return;
    let rafId = 0;
    let lastT = performance.now();

    const step = (t: number) => {
      const dt = Math.min((t - lastT) / 1000, 0.25);
      lastT = t;

      if (isAutoCycling) {
        const next = 45 + 45 * Math.sin(t / 700);
        servoAngleRef.current = next;
        setServoAngle(next);
        rafId = requestAnimationFrame(step);
      } else if (wingTargetAngle !== null) {
        const prev = servoAngleRef.current;
        const diff = wingTargetAngle - prev;
        if (Math.abs(diff) <= 0.6) {
          servoAngleRef.current = wingTargetAngle;
          setServoAngle(wingTargetAngle);
          setWingTargetAngle(null);
        } else {
          const next = prev + Math.sign(diff) * Math.min(Math.abs(diff), 120 * dt);
          servoAngleRef.current = next;
          setServoAngle(next);
          rafId = requestAnimationFrame(step);
        }
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isAutoCycling, wingTargetAngle]);

  const handleServoAngleChange = useCallback((deg: number) => {
    setIsAutoCycling(false);
    setWingTargetAngle(null);
    setServoAngle(deg);
  }, []);

  const handleOpenWings = useCallback(() => {
    setIsAutoCycling(false);
    setWingTargetAngle(90);
  }, []);

  const handleCloseWings = useCallback(() => {
    setIsAutoCycling(false);
    setWingTargetAngle(0);
  }, []);

  const handleToggleAutoCycle = useCallback(() => {
    setWingTargetAngle(null);
    setIsAutoCycling((prev) => !prev);
  }, []);

  const handleWingGestureCommand = useCallback((open: boolean) => {
    setIsAutoCycling(false);
    setWingTargetAngle(open ? 90 : 0);
  }, []);

  const handleToggleExplode = useCallback(() => {
    setIsExploded((prev) => {
      const next = !prev;
      setExplodeProgress(next ? 1 : 0);
      if (next) {
        setAutoFitOnExplodeTrigger(Date.now());
      } else {
        setCollapseRestoreTrigger(Date.now());
      }
      return next;
    });
  }, []);

  const handleExplodeProgressChange = useCallback((val: number) => {
    setExplodeProgress(val);
    setIsExploded(val > 0.04);
  }, []);

  const handleTogglePartVisibility = useCallback((partId: WingPartId) => {
    setPartVisibility((prev) => ({
      ...prev,
      [partId]: prev[partId] === false,
    }));
  }, []);

  const handleSelectPart = useCallback(
    (partId: WingPartId | null) => {
      setSelectedPartId(partId);
      if (partId && window.innerWidth < 768) {
        setMobileTab('info');
      }
      if (partId && isFullscreen) {
        setShowRightInFullscreen(true);
      }
    },
    [isFullscreen]
  );

  const handleSelectPreset = useCallback((preset: CameraPreset) => {
    setCameraPresetTrigger({ preset, id: Date.now() });
  }, []);

  const handleResetCamera = useCallback(() => {
    setResetCameraTrigger(Date.now());
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoomTrigger({ type: 'in', id: Date.now() });
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoomTrigger({ type: 'out', id: Date.now() });
  }, []);

  const handleOpenModal = useCallback((tab: EngineeringModalTab) => {
    setModalTab(tab);
    setModalOpen(true);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const doc = document as unknown as {
      fullscreenElement?: Element | null;
      webkitFullscreenElement?: Element | null;
      exitFullscreen?: () => Promise<void>;
      webkitExitFullscreen?: () => void;
      documentElement: HTMLElement & {
        requestFullscreen?: () => Promise<void>;
        webkitRequestFullscreen?: () => void;
      };
    };

    const nativeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
    if (!nativeFs && !isFullscreen) {
      if (doc.documentElement.requestFullscreen) {
        doc.documentElement.requestFullscreen().catch(() => setIsFullscreen(true));
      } else if (doc.documentElement.webkitRequestFullscreen) {
        doc.documentElement.webkitRequestFullscreen();
      } else {
        setIsFullscreen(true);
      }
    } else {
      if (nativeFs && doc.exitFullscreen) {
        doc.exitFullscreen().catch(() => setIsFullscreen(false));
      } else if (nativeFs && doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      } else {
        setIsFullscreen(false);
        setShowLeftInFullscreen(false);
        setShowRightInFullscreen(false);
      }
    }
  }, [isFullscreen]);

  useEffect(() => {
    const onFsChange = () => {
      const doc = document as unknown as {
        fullscreenElement?: Element | null;
        webkitFullscreenElement?: Element | null;
      };
      const active = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        setShowLeftInFullscreen(false);
        setShowRightInFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleExplode();
      } else if (e.key === 'd' || e.key === 'D') {
        handleSelectDesign(designId === 'wind-tunnel' ? 'original' : 'wind-tunnel');
      } else if (e.key === '0') {
        handleSelectPreset('fit');
      } else if (e.key === '1') {
        handleSelectPreset('top');
      } else if (e.key === '2') {
        handleSelectPreset('side');
      } else if (e.key === '3') {
        handleSelectPreset('front');
      } else if (e.key === '4') {
        handleSelectPreset('servo-bay');
      } else if (e.key === '5') {
        handleSelectPreset('wing-hub');
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (e.key === 's' || e.key === 'S') {
        setSeeThrough((prev) => !prev);
      } else if (e.key === 'w' || e.key === 'W') {
        setWireframe((prev) => !prev);
      } else if (e.key === 'a' || e.key === 'A') {
        setAutoRotate((prev) => !prev);
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetCamera();
      } else if (e.key === 'Escape') {
        if (modalOpen) {
          setModalOpen(false);
        } else if (isFullscreen) {
          handleToggleFullscreen();
        } else {
          setSelectedPartId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    designId,
    handleSelectDesign,
    handleToggleExplode,
    handleSelectPreset,
    handleZoomIn,
    handleZoomOut,
    handleToggleFullscreen,
    handleResetCamera,
    modalOpen,
    isFullscreen,
  ]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050608] text-slate-100 font-sans select-none">
      <WingCanvas
        designId={designId}
        servoAngle={servoAngle}
        selectedPartId={selectedPartId}
        onSelectPart={handleSelectPart}
        explodeProgress={explodeProgress}
        seeThrough={seeThrough}
        wireframe={wireframe}
        autoRotate={autoRotate}
        partVisibility={partVisibility}
        cameraPresetTrigger={cameraPresetTrigger}
        resetCameraTrigger={resetCameraTrigger}
        zoomTrigger={zoomTrigger}
        autoFitOnExplodeTrigger={autoFitOnExplodeTrigger}
        collapseRestoreTrigger={collapseRestoreTrigger}
        gestureInputRef={gestureInputRef}
        onStlError={(msg) => setStlError(msg)}
      />

      <div className="pointer-events-none absolute inset-0 bg-radial-[circle_at_center,transparent_50%,rgba(2,4,7,0.8)_100%]" />

      {stlError && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-red-950/95 border border-red-500/60 text-xs font-tech text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <span>{stlError}</span>
        </div>
      )}

      {isFullscreen && (
        <>
          <div className="fixed left-0 top-1/2 -translate-y-1/2 z-30 pointer-events-auto">
            <button
              type="button"
              onClick={() => setShowLeftInFullscreen((p) => !p)}
              title="Toggle Assembly Tree"
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-r-lg bg-[#05070d]/90 hover:bg-cyan-950/60 border-t border-r border-b border-cyan-500/40 text-cyan-300 font-tech text-xs backdrop-blur-md cursor-pointer"
            >
              <Layers className="w-4 h-4 text-[#00E5FF]" />
              <span className="hidden sm:inline font-bold">Structure</span>
              {showLeftInFullscreen ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showLeftInFullscreen && (
            <div className="fixed left-3 top-20 bottom-32 z-40 w-80 max-w-[calc(100vw-2rem)] pointer-events-auto overflow-y-auto">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowLeftInFullscreen(false)}
                  className="absolute top-2 right-2 p-1 text-slate-400 hover:text-white rounded bg-black/50 border border-cyan-500/30 z-10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <PartsList
                  designId={designId}
                  selectedPartId={selectedPartId}
                  onSelectPart={handleSelectPart}
                  onFocusPreset={handleSelectPreset}
                  partVisibility={partVisibility}
                  onTogglePartVisibility={handleTogglePartVisibility}
                />
              </div>
            </div>
          )}

          <div className="fixed right-0 top-1/2 -translate-y-1/2 z-30 pointer-events-auto">
            <button
              type="button"
              onClick={() => setShowRightInFullscreen((p) => !p)}
              title="Toggle Subsystem Inspector"
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-l-lg bg-[#05070d]/90 hover:bg-cyan-950/60 border-t border-l border-b border-cyan-500/40 text-cyan-300 font-tech text-xs backdrop-blur-md cursor-pointer"
            >
              {showRightInFullscreen ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline font-bold">Inspector</span>
              <Sliders className="w-4 h-4 text-[#00E5FF]" />
            </button>
          </div>

          {showRightInFullscreen && (
            <div className="fixed right-3 top-20 bottom-32 z-40 w-96 max-w-[calc(100vw-2rem)] pointer-events-auto overflow-y-auto">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowRightInFullscreen(false)}
                  className="absolute top-2 right-2 p-1 text-slate-400 hover:text-white rounded bg-black/50 border border-cyan-500/30 z-10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <PartInfoPanel
                  designId={designId}
                  selectedPartId={selectedPartId}
                  onClose={() => setSelectedPartId(null)}
                  onFocusCameraPreset={handleSelectPreset}
                  onOpenModal={handleOpenModal}
                />
              </div>
            </div>
          )}
        </>
      )}

      <div className={`pointer-events-none absolute inset-0 flex flex-col justify-between ${isFullscreen ? 'p-2 md:p-3' : 'p-2.5 md:p-4'}`}>
        <HudHeader
          designId={designId}
          servoAngle={servoAngle}
          isExploded={isExploded}
          selectedPartName={selectedPart?.name ?? null}
          onOpenModal={handleOpenModal}
        />

        {!isFullscreen ? (
          <div className="pointer-events-none flex-1 flex justify-between items-start my-2 gap-4 min-h-0 overflow-hidden">
            <div className="hidden md:block pointer-events-auto shrink-0 max-h-full">
              <PartsList
                designId={designId}
                selectedPartId={selectedPartId}
                onSelectPart={handleSelectPart}
                onFocusPreset={handleSelectPreset}
                partVisibility={partVisibility}
                onTogglePartVisibility={handleTogglePartVisibility}
              />
            </div>

            <div className="hidden xl:flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-cyan-500/25 text-[11px] font-tech text-slate-300 mx-auto">
              <span className="flex items-center gap-1.5 text-cyan-200">
                <MousePointer className="w-3.5 h-3.5 text-[#00E5FF]" />
                Drag to Orbit
              </span>
              <span className="text-cyan-500/40">•</span>
              <span>Click Part to Inspect</span>
              <span className="text-cyan-500/40">•</span>
              <span>[D] Switch Design</span>
              <span className="text-cyan-500/40">•</span>
              <span>[F] Fullscreen</span>
            </div>

            <div className="hidden md:block pointer-events-auto shrink-0 max-h-full">
              <PartInfoPanel
                designId={designId}
                selectedPartId={selectedPartId}
                onClose={() => setSelectedPartId(null)}
                onFocusCameraPreset={handleSelectPreset}
                onOpenModal={handleOpenModal}
              />
            </div>
          </div>
        ) : (
          <div className="pointer-events-none flex-1 flex justify-center items-start my-1">
            <div className="hidden lg:flex items-center gap-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-cyan-500/25 text-[11px] font-tech text-slate-300">
              <span className="text-cyan-300 font-bold">FULLSCREEN MODE</span>
              <span className="text-cyan-500/40">•</span>
              <span>Press [F] or [Esc] to exit</span>
              <span className="text-cyan-500/40">•</span>
              <span>Edge tabs toggle Structure & Inspector</span>
            </div>
          </div>
        )}

        {!isFullscreen && (
          <div className="md:hidden pointer-events-auto flex items-center justify-center gap-2 mb-1.5 font-tech">
            <button
              type="button"
              onClick={() => setMobileTab(mobileTab === 'parts' ? 'none' : 'parts')}
              className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                mobileTab === 'parts'
                  ? 'bg-cyan-500 text-black font-bold border-cyan-300'
                  : 'bg-[#05070d]/90 text-slate-300 border-cyan-500/25'
              }`}
            >
              Assembly ({activeConfig.parts.length})
            </button>
            <button
              type="button"
              onClick={() => setMobileTab(mobileTab === 'info' ? 'none' : 'info')}
              className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                mobileTab === 'info'
                  ? 'bg-cyan-500 text-black font-bold border-cyan-300'
                  : 'bg-[#05070d]/90 text-slate-300 border-cyan-500/25'
              }`}
            >
              Inspector
            </button>
            <button
              type="button"
              onClick={() => handleOpenModal(designId === 'wind-tunnel' ? 'wind-tunnel' : 'comparison')}
              className="px-3 py-1.5 rounded-lg text-xs bg-cyan-950/40 border border-cyan-400/50 text-cyan-200 cursor-pointer"
            >
              {designId === 'wind-tunnel' ? 'Tunnel / BOM' : 'Compare / BOM'}
            </button>
          </div>
        )}

        {!isFullscreen && mobileTab === 'parts' && (
          <div className="md:hidden pointer-events-auto mb-2 max-h-[45vh] overflow-y-auto">
            <PartsList
              designId={designId}
              selectedPartId={selectedPartId}
              onSelectPart={(id) => {
                handleSelectPart(id);
                if (id) setMobileTab('info');
              }}
              onFocusPreset={handleSelectPreset}
              partVisibility={partVisibility}
              onTogglePartVisibility={handleTogglePartVisibility}
            />
          </div>
        )}

        {!isFullscreen && mobileTab === 'info' && (
          <div className="md:hidden pointer-events-auto mb-2 max-h-[45vh] overflow-y-auto">
            <PartInfoPanel
              designId={designId}
              selectedPartId={selectedPartId}
              onClose={() => {
                setSelectedPartId(null);
                setMobileTab('none');
              }}
              onFocusCameraPreset={handleSelectPreset}
              onOpenModal={handleOpenModal}
            />
          </div>
        )}

        <ControlBar
          designId={designId}
          onSelectDesign={handleSelectDesign}
          servoAngle={servoAngle}
          onServoAngleChange={handleServoAngleChange}
          onOpenWings={handleOpenWings}
          onCloseWings={handleCloseWings}
          isAutoCycling={isAutoCycling}
          onToggleAutoCycle={handleToggleAutoCycle}
          isExploded={isExploded}
          explodeProgress={explodeProgress}
          onToggleExplode={handleToggleExplode}
          onExplodeProgressChange={handleExplodeProgressChange}
          seeThrough={seeThrough}
          onToggleSeeThrough={() => setSeeThrough((p) => !p)}
          wireframe={wireframe}
          onToggleWireframe={() => setWireframe((p) => !p)}
          autoRotate={autoRotate}
          onToggleAutoRotate={() => setAutoRotate((p) => !p)}
          onResetCamera={handleResetCamera}
          onSelectPreset={handleSelectPreset}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          isGestureControlActive={isGestureControlActive}
          onToggleGestureControl={() => {
            setGestureError(null);
            setIsGestureControlActive((p) => !p);
          }}
          gestureError={gestureError}
          onDismissGestureError={() => setGestureError(null)}
        />
      </div>

      <EngineeringModal
        designId={designId}
        isOpen={modalOpen}
        activeTab={modalTab}
        onTabChange={setModalTab}
        onClose={() => setModalOpen(false)}
      />

      <GestureManager
        isActive={isGestureControlActive}
        onDeactivate={() => setIsGestureControlActive(false)}
        onWingCommand={handleWingGestureCommand}
        gestureInputRef={gestureInputRef}
        onError={(msg) => {
          setGestureError(msg);
          setIsGestureControlActive(false);
        }}
      />
    </div>
  );
}
