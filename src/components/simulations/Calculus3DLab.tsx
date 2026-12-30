import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw, Sliders, Play, Pause, Eye, Info, Layers, Compass, Sparkles } from 'lucide-react';
import { FormattedMathText } from '../common/FormattedMathText';

type SurfaceType = 'paraboloid' | 'saddle' | 'gaussian' | 'wave';

export const Calculus3DLab: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);

  // Simulation State
  const [surfaceType, setSurfaceType] = useState<SurfaceType>('paraboloid');
  const [probeX, setProbeX] = useState<number>(0.8);
  const [probeY, setProbeY] = useState<number>(0.6);
  const [showWireframe, setShowWireframe] = useState<boolean>(true);
  const [showTangentPlane, setShowTangentPlane] = useState<boolean>(true);
  const [showGradientVector, setShowGradientVector] = useState<boolean>(true);
  const [isAutoRotating, setIsAutoRotating] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const isAutoRotatingRef = useRef<boolean>(false);

  useEffect(() => {
    isAutoRotatingRef.current = isAutoRotating;
  }, [isAutoRotating]);

  // Mathematical surface functions: z = f(x, y)
  const computeZ = (x: number, y: number, type: SurfaceType): number => {
    switch (type) {
      case 'paraboloid':
        return 0.3 * (x * x + y * y);
      case 'saddle':
        return 0.3 * (x * x - y * y);
      case 'gaussian':
        return 2.2 * Math.exp(-0.8 * (x * x + y * y));
      case 'wave':
        return 0.6 * Math.sin(1.8 * Math.sqrt(x * x + y * y));
    }
  };

  // Partial derivatives df/dx and df/dy
  const computeDerivatives = (x: number, y: number, type: SurfaceType): { dzdx: number; dzdy: number } => {
    const eps = 0.001;
    const z = computeZ(x, y, type);
    const dzdx = (computeZ(x + eps, y, type) - z) / eps;
    const dzdy = (computeZ(x, y + eps, type) - z) / eps;
    return { dzdx, dzdy };
  };

  const currentZ = computeZ(probeX, probeY, surfaceType);
  const { dzdx, dzdy } = computeDerivatives(probeX, probeY, surfaceType);
  const gradMagnitude = Math.sqrt(dzdx * dzdx + dzdy * dzdy);

  // References to dynamic Three.js objects
  const sceneRef = useRef<THREE.Scene | null>(null);
  const surfaceMeshRef = useRef<THREE.Mesh | null>(null);
  const wireMeshRef = useRef<THREE.Mesh | null>(null);
  const probeMeshRef = useRef<THREE.Mesh | null>(null);
  const tangentPlaneRef = useRef<THREE.Mesh | null>(null);
  const normalArrowRef = useRef<THREE.ArrowHelper | null>(null);
  const gradArrowRef = useRef<THREE.ArrowHelper | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  // Re-generate Surface Geometry when surfaceType changes
  const updateSurfaceGeometry = (type: SurfaceType) => {
    if (!surfaceMeshRef.current) return;

    const size = 5;
    const segments = 44;
    const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    // Align plane horizontally in XZ so math (x, y) matches Three.js (x, z) and height f(x, y) is +Y
    geometry.rotateX(-Math.PI / 2);
    const pos = geometry.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getZ(i);
      const z = computeZ(x, y, type);
      pos.setY(i, z);
    }
    geometry.computeVertexNormals();

    surfaceMeshRef.current.geometry.dispose();
    surfaceMeshRef.current.geometry = geometry;

    if (wireMeshRef.current) {
      wireMeshRef.current.geometry.dispose();
      wireMeshRef.current.geometry = geometry.clone();
    }
  };

  // Initial Three.js Scene Setup
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x090d16);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(5.5, 6.5, 6.5);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      console.warn('WebGL is not supported or context could not be created:', e);
      setWebglError('3D WebGL rendering is unavailable in this browser or device. Use the coordinate sliders below to inspect exact surface values and derivatives.');
      return;
    }
    setWebglError(null);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 2. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 + 0.2; // Don't flip under ground
    controls.minDistance = 3;
    controls.maxDistance = 20;

    // 3. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0x818cf8, 1.8);
    dirLight1.position.set(8, 12, 10);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x38bdf8, 1.0);
    dirLight2.position.set(-8, 5, -8);
    scene.add(dirLight2);

    // 4. Ground Grid & 3D Coordinate Reference Axes
    const gridHelper = new THREE.GridHelper(6, 12, 0x6366f1, 0x1e293b);
    gridHelper.position.y = -0.01;
    scene.add(gridHelper);

    // Axes Helpers (X: Red, Y: Green, Z: Blue in Three.js coordinate convention)
    const axesHelper = new THREE.AxesHelper(3.5);
    (axesHelper.material as any).linewidth = 2;
    scene.add(axesHelper);

    // 5. Parametric Surface Mesh
    const planeGeo = new THREE.PlaneGeometry(5, 5, 44, 44);
    // Orient plane so that X and Y correspond to horizontal ground, and Z is up in Three.js coordinates
    planeGeo.rotateX(-Math.PI / 2);

    const surfaceMat = new THREE.MeshStandardMaterial({
      color: 0x4f46e5,
      roughness: 0.35,
      metalness: 0.25,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    const surfaceMesh = new THREE.Mesh(planeGeo, surfaceMat);
    scene.add(surfaceMesh);
    surfaceMeshRef.current = surfaceMesh;

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xa5b4fc,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const wireMesh = new THREE.Mesh(planeGeo.clone(), wireMat);
    scene.add(wireMesh);
    wireMeshRef.current = wireMesh;

    // 6. Interactive Probe Sphere
    const probeGeo = new THREE.SphereGeometry(0.12, 24, 24);
    const probeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.8,
    });
    const probeMesh = new THREE.Mesh(probeGeo, probeMat);
    scene.add(probeMesh);
    probeMeshRef.current = probeMesh;

    // 7. Dynamic Tangent Plane Mesh
    const tangentGeo = new THREE.PlaneGeometry(1.6, 1.6);
    tangentGeo.rotateX(-Math.PI / 2);
    const tangentMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.5,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const tangentPlane = new THREE.Mesh(tangentGeo, tangentMat);
    scene.add(tangentPlane);
    tangentPlaneRef.current = tangentPlane;

    // 8. Normal Vector & Gradient Arrows
    const normalArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 0),
      1.2,
      0x10b981,
      0.2,
      0.12
    );
    scene.add(normalArrow);
    normalArrowRef.current = normalArrow;

    const gradArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, 0),
      1.0,
      0xf43f5e,
      0.2,
      0.12
    );
    scene.add(gradArrow);
    gradArrowRef.current = gradArrow;

    // Initial geometry build
    updateSurfaceGeometry('paraboloid');

    // Animation Loop with visibility & WebGL context-loss pause
    let animId = 0;
    let isContextLost = false;
    let isDisposed = false;

    const animate = () => {
      if (isDisposed || isContextLost || document.hidden) {
        animId = 0;
        return;
      }
      animId = requestAnimationFrame(animate);
      if (controlsRef.current) {
        controlsRef.current.autoRotate = isAutoRotatingRef.current;
        controlsRef.current.autoRotateSpeed = 1.2;
        controlsRef.current.update();
      }
      renderer.render(scene, camera);
    };

    const resumeAnimation = () => {
      if (!isDisposed && !isContextLost && !document.hidden && animId === 0) {
        animate();
      }
    };

    const pauseAnimation = () => {
      if (animId !== 0) {
        cancelAnimationFrame(animId);
        animId = 0;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) pauseAnimation();
      else resumeAnimation();
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      isContextLost = true;
      pauseAnimation();
      setWebglError('WebGL rendering context was lost. Waiting for GPU recovery...');
    };

    const handleContextRestored = () => {
      isContextLost = false;
      setWebglError(null);
      resumeAnimation();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);
    animate();

    // Resize Handler
    const handleResize = () => {
      if (!container || !container.clientWidth || !container.clientHeight) return;
      const newW = container.clientWidth;
      const newH = container.clientHeight;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      isDisposed = true;
      pauseAnimation();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      surfaceMesh.geometry.dispose();
      surfaceMat.dispose();
      wireMesh.geometry.dispose();
      wireMat.dispose();
      probeGeo.dispose();
      probeMat.dispose();
      tangentGeo.dispose();
      tangentMat.dispose();
      gridHelper.geometry.dispose();
      if (Array.isArray(gridHelper.material)) gridHelper.material.forEach((m) => m.dispose());
      else gridHelper.material.dispose();
      axesHelper.geometry.dispose();
      if (Array.isArray(axesHelper.material)) axesHelper.material.forEach((m) => m.dispose());
      else axesHelper.material.dispose();
      normalArrow.dispose();
      gradArrow.dispose();
      if (container && renderer?.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update Surface when surfaceType changes
  useEffect(() => {
    updateSurfaceGeometry(surfaceType);
  }, [surfaceType]);

  // Update Probe, Tangent Plane, and Vectors when probeX or probeY or surfaceType changes
  useEffect(() => {
    if (!sceneRef.current || !probeMeshRef.current || !tangentPlaneRef.current || !normalArrowRef.current || !gradArrowRef.current) {
      return;
    }

    // In Three.js: X is horizontal, Z is depth/other horizontal axis, Y is vertical height!
    // We map math coordinates (x, y) -> Three.js (x, z) and math z -> Three.js Y!
    const heightY = computeZ(probeX, probeY, surfaceType);
    const probePos = new THREE.Vector3(probeX, heightY, probeY);

    probeMeshRef.current.position.copy(probePos);

    // Tangent plane position
    tangentPlaneRef.current.position.copy(probePos);
    tangentPlaneRef.current.visible = showTangentPlane;

    // Normal vector: in math, for z = f(x, y), F(x, y, z) = f(x, y) - z = 0
    // Gradient of F is (dz/dx, dz/dy, -1) -> Normal vector pointing upwards is (-dz/dx, 1, -dz/dy)
    const { dzdx, dzdy } = computeDerivatives(probeX, probeY, surfaceType);
    const normal = new THREE.Vector3(-dzdx, 1, -dzdy).normalize();

    // Orient tangent plane to match normal
    tangentPlaneRef.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);

    // Update normal arrow
    normalArrowRef.current.position.copy(probePos);
    normalArrowRef.current.setDirection(normal);
    normalArrowRef.current.visible = showTangentPlane;

    // Gradient vector: in math (dz/dx, dz/dy) lying on horizontal coordinate ground
    const gradDir = new THREE.Vector3(dzdx, 0, dzdy);
    const gradLen = Math.max(0.3, Math.min(2.5, gradDir.length() * 0.8));
    if (gradDir.length() > 0.001) {
      gradArrowRef.current.setDirection(gradDir.normalize());
    }
    gradArrowRef.current.setLength(gradLen, 0.2, 0.12);
    // Position gradient vector slightly above ground at (x, 0.05, y)
    gradArrowRef.current.position.set(probeX, 0.05, probeY);
    gradArrowRef.current.visible = showGradientVector;

    // Wireframe toggle
    if (wireMeshRef.current) {
      wireMeshRef.current.visible = showWireframe;
    }
  }, [probeX, probeY, surfaceType, showTangentPlane, showGradientVector, showWireframe]);

  const resetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
    setProbeX(0.8);
    setProbeY(0.6);
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-subtle border border-line elev-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-ink-soft mr-1 flex items-center gap-1">
            <Compass className="w-3.5 h-3.5 text-brand-text" />
            <span>3D Surface:</span>
          </span>
          {[
            { id: 'paraboloid', label: 'Paraboloid (x² + y²)' },
            { id: 'saddle', label: 'Hyperbolic Saddle (x² - y²)' },
            { id: 'gaussian', label: 'Gaussian Peak' },
            { id: 'wave', label: 'Ripple Wave' },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setSurfaceType(s.id as SurfaceType)}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                surfaceType === s.id
                  ? 'bg-action text-white border-action dark:text-white dark:border-action elev-1'
                  : 'bg-surface text-ink border-line hover:bg-tint dark:hover:bg-hover'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            onClick={() => setIsAutoRotating(!isAutoRotating)}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 border transition-all cursor-pointer ${
              isAutoRotating
                ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-800 dark:text-emerald-300 border-[#34B88A] dark:border-[#1E6F54]'
                : 'bg-surface text-ink-soft border-line hover:bg-tint dark:hover:bg-hover'
            }`}
            title="Toggle 3D Auto-Rotation"
          >
            {isAutoRotating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Orbit</span>
          </button>

          <button
            onClick={resetCamera}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-surface hover:bg-tint dark:hover:bg-hover border border-line text-ink-soft text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
            title="Reset 3D Camera & Position"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Main 3D WebGL Viewport Container */}
      <div className="relative aspect-[16/9] w-full min-h-[380px] max-h-[560px] rounded-2xl overflow-hidden border border-line elev-3 bg-canvas">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {webglError && (
          <div
            role="alert"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-canvas/95 text-ink gap-2"
          >
            <Info className="w-7 h-7 text-amber-500" />
            <p className="text-sm font-bold">Interactive 3D Viewport Unavailable</p>
            <p className="text-xs text-ink-soft max-w-md">{webglError}</p>
          </div>
        )}

        {/* 3D HUD Overlay: Navigation Help */}
        <div className="absolute top-4 left-4 z-10 pointer-events-none flex flex-col gap-1.5">
          <div className="px-3.5 py-2 rounded-xl bg-surface border border-line text-ink text-caption flex items-center gap-2 elev-1">
            <span className="w-2 h-2 rounded-full bg-[#4CAF8E]" />
            <span>WebGL 3D Surface Engine • Left-Click + Drag to Rotate</span>
          </div>
          <div className="px-3 py-1 rounded-lg bg-subtle text-caption text-ink-soft font-mono border border-line">
            Scroll to Zoom • Right-Click + Drag to Pan
          </div>
        </div>

        {/* 3D HUD Overlay: Coordinate Axes Legend */}
        <div className="absolute top-4 right-4 z-10 pointer-events-none px-3.5 py-2.5 rounded-xl bg-surface border border-line text-ink text-caption space-y-1 elev-1">
          <div className="font-bold text-amber-600 dark:text-[#FFB84D] uppercase tracking-wider text-caption">Axes Orientation</div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#F25F5C]" />
            <span>X Axis (Ground Left/Right)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#3867D6]" />
            <span>Y Axis (Ground Depth)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#4CAF8E]" />
            <span>Z Axis (Vertical Height = f(x, y))</span>
          </div>
        </div>

        {/* 3D HUD Overlay: Live Derivative & Tangent Readout */}
        <div className="absolute bottom-4 left-4 right-4 z-10 pointer-events-none flex flex-wrap items-center justify-between gap-3">
          <div className="px-4 py-2.5 rounded-2xl bg-surface border border-line text-ink elev-1 flex flex-wrap items-center gap-4 tabular-nums">
            <div className="space-y-0.5">
              <span className="text-caption text-ink-muted font-bold uppercase tracking-wider block">Probe Coordinates</span>
              <span className="text-xs font-mono font-black text-amber-600 dark:text-amber-400">
                P({probeX.toFixed(2)}, {probeY.toFixed(2)}, {currentZ.toFixed(2)})
              </span>
            </div>
            <div className="h-6 w-px bg-line" />
            <div className="space-y-0.5">
              <span className="text-caption text-ink-muted font-bold uppercase tracking-wider block">∂z/∂x (Slope X)</span>
              <span className="text-xs font-mono font-black text-brand-text">
                {dzdx >= 0 ? `+${dzdx.toFixed(2)}` : dzdx.toFixed(2)}
              </span>
            </div>
            <div className="h-6 w-px bg-line" />
            <div className="space-y-0.5">
              <span className="text-caption text-ink-muted font-bold uppercase tracking-wider block">∂z/∂y (Slope Y)</span>
              <span className="text-xs font-mono font-black text-brand-text">
                {dzdy >= 0 ? `+${dzdy.toFixed(2)}` : dzdy.toFixed(2)}
              </span>
            </div>
            <div className="h-6 w-px bg-line" />
            <div className="space-y-0.5">
              <span className="text-caption text-ink-muted font-bold uppercase tracking-wider block">Steepest Gradient ||∇f||</span>
              <span className="text-xs font-mono font-black text-rose-400">
                {gradMagnitude.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Coordinate & Visual Layer Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Sliders for Probe X and Y */}
        <div className="p-4 rounded-2xl bg-surface border border-line elev-1 space-y-4">
          <h4 className="text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-brand-text" />
            <span>Interactive Coordinate Probing</span>
          </h4>

          {/* Slider X */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-ink-soft">X-Coordinate Position</span>
              <span className="font-mono font-bold text-brand-text tabular-nums">{probeX.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="-2"
              max="2"
              step="0.05"
              value={probeX}
              onChange={(e) => setProbeX(parseFloat(e.target.value))}
              className="w-full h-2 bg-tint dark:bg-[#2A2A36] rounded-lg appearance-none cursor-pointer accent-brand"
            />
          </div>

          {/* Slider Y */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-ink-soft">Y-Coordinate Position</span>
              <span className="font-mono font-bold text-brand-text tabular-nums">{probeY.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="-2"
              max="2"
              step="0.05"
              value={probeY}
              onChange={(e) => setProbeY(parseFloat(e.target.value))}
              className="w-full h-2 bg-tint dark:bg-[#2A2A36] rounded-lg appearance-none cursor-pointer accent-brand"
            />
          </div>
        </div>

        {/* Toggles for Visual Overlays */}
        <div className="p-4 rounded-2xl bg-surface border border-line elev-1 space-y-3">
          <h4 className="text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Geometric Layer Overlays</span>
          </h4>

          <div className="space-y-2">
            <label className="flex items-center justify-between p-2.5 min-h-[44px] rounded-xl bg-subtle border border-line cursor-pointer">
              <span className="text-xs font-medium text-ink">Show 3D Tangent Plane (Green)</span>
              <input
                type="checkbox"
                checked={showTangentPlane}
                onChange={(e) => setShowTangentPlane(e.target.checked)}
                className="w-4 h-4 accent-brand rounded-sm cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 min-h-[44px] rounded-xl bg-subtle border border-line cursor-pointer">
              <span className="text-xs font-medium text-ink">Show Gradient Vector ∇f (Red Arrow)</span>
              <input
                type="checkbox"
                checked={showGradientVector}
                onChange={(e) => setShowGradientVector(e.target.checked)}
                className="w-4 h-4 accent-brand rounded-sm cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 min-h-[44px] rounded-xl bg-subtle border border-line cursor-pointer">
              <span className="text-xs font-medium text-ink">Show Surface Wireframe Grid</span>
              <input
                type="checkbox"
                checked={showWireframe}
                onChange={(e) => setShowWireframe(e.target.checked)}
                className="w-4 h-4 accent-brand rounded-sm cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      {/* KaTeX Formatted Mathematical Derivation Note */}
      <div className="p-4 sm:p-5 rounded-2xl bg-tint border border-tint-strong elev-1 space-y-2">
        <div className="flex items-center gap-2 text-brand-text dark:text-[#A598FF] font-bold text-xs uppercase tracking-wider">
          <Sparkles className="w-4 h-4" />
          <span>Multivariable Analytical Invariants</span>
        </div>
        <div className="text-xs sm:text-sm text-ink leading-relaxed space-y-1">
          <p>
            The 3D tangent plane to the surface at point (x₀, y₀, z₀) is defined by:
          </p>
          <div className="py-1">
            <FormattedMathText
              text="z - z_0 = \frac{\partial f}{\partial x}(x - x_0) + \frac{\partial f}{\partial y}(y - y_0)"
              className="text-ink dark:text-[#E0DBFF] font-bold"
            />
          </div>
          <p className="text-caption text-ink-soft">
            The gradient vector ∇f = (∂f/∂x, ∂f/∂y) points in the direction of greatest rate of increase; its magnitude represents the maximum instantaneous slope.
          </p>
        </div>
      </div>
    </div>
  );
};
