import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Compass, Play, RotateCcw, Target, Layers } from 'lucide-react';

interface Physics3DTrajectoryLabProps {
  onExperimentRun?: () => void;
}

export const Physics3DTrajectoryLab: React.FC<Physics3DTrajectoryLabProps> = ({ onExperimentRun }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'trajectory' | 'vectors'>('trajectory');
  const [webglError, setWebglError] = useState<string | null>(null);

  // Projectile params
  const [speed, setSpeed] = useState<number>(18);
  const [angleDeg, setAngleDeg] = useState<number>(48);
  const [gravity, setGravity] = useState<number>(9.81);
  const [airDrag, setAirDrag] = useState<number>(0.02);
  const [launchCount, setLaunchCount] = useState<number>(0);

  // Vector params A & B
  const [vecAx, setVecAx] = useState<number>(2.0);
  const [vecAy, setVecAy] = useState<number>(1.2);
  const [vecAz, setVecAz] = useState<number>(0.5);
  const [vecBx, setVecBx] = useState<number>(0.8);
  const [vecBy, setVecBy] = useState<number>(1.6);
  const [vecBz, setVecBz] = useState<number>(-1.2);

  const trajectorySummary = useMemo(() => {
    const rad = (angleDeg * Math.PI) / 180;
    const vx = speed * Math.cos(rad);
    const vy = speed * Math.sin(rad);
    const tFlight = (2 * vy) / gravity;
    const maxH = (vy * vy) / (2 * gravity);
    const rangeIdeal = vx * tFlight;
    const rangeDrag = rangeIdeal * Math.max(0.45, 1 - airDrag * 2.2);
    const hitTarget = Math.abs(rangeDrag - 24) <= 2.2;
    return { tFlight, maxH, rangeDrag, hitTarget };
  }, [speed, angleDeg, gravity, airDrag]);

  const vectorSummary = useMemo(() => {
    const a = new THREE.Vector3(vecAx, vecAy, vecAz);
    const b = new THREE.Vector3(vecBx, vecBy, vecBz);
    const cross = new THREE.Vector3().crossVectors(a, b);
    const dot = a.dot(b);
    return { dot, cross, magA: a.length(), magB: b.length(), magCross: cross.length() };
  }, [vecAx, vecAy, vecAz, vecBx, vecBy, vecBz]);

  const stateRef = useRef({
    mode,
    speed,
    angleDeg,
    gravity,
    airDrag,
    vecAx,
    vecAy,
    vecAz,
    vecBx,
    vecBy,
    vecBz,
    resetBall: true,
  });

  useEffect(() => {
    stateRef.current = {
      ...stateRef.current,
      mode,
      speed,
      angleDeg,
      gravity,
      airDrag,
      vecAx,
      vecAy,
      vecAz,
      vecBx,
      vecBy,
      vecBz,
      resetBall: true,
    };
  }, [mode, speed, angleDeg, gravity, airDrag, vecAx, vecAy, vecAz, vecBx, vecBy, vecBz, launchCount]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d16);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 150);
    camera.position.set(10, 8, 16);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError('3D WebGL rendering is unavailable on this browser or device. Use the parameter controls to inspect live trajectory and vector calculations.');
      return;
    }
    setWebglError(null);

    const gl = renderer.getContext();
    const debugInfo = gl?.getExtension('WEBGL_debug_renderer_info');
    const glRenderer = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|softpipe/i.test(glRenderer);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(5, 2, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight.position.set(12, 18, 12);
    scene.add(dirLight);

    const grid = new THREE.GridHelper(36, 36, 0x38bdf8, 0x1e293b);
    grid.position.x = 8;
    scene.add(grid);

    // Trajectory group
    const trajGroup = new THREE.Group();
    scene.add(trajGroup);

    const cannonGeo = new THREE.CylinderGeometry(0.28, 0.36, 1.4, 20);
    const cannonMat = new THREE.MeshStandardMaterial({ color: 0x6c5ce7, metalness: 0.4, roughness: 0.3 });
    const cannonMesh = new THREE.Mesh(cannonGeo, cannonMat);
    trajGroup.add(cannonMesh);

    const targetGeo = new THREE.RingGeometry(0.65, 1.05, 32);
    targetGeo.rotateX(-Math.PI / 2);
    const targetMat = new THREE.MeshBasicMaterial({ color: 0xccff00, side: THREE.DoubleSide });
    const targetMesh = new THREE.Mesh(targetGeo, targetMat);
    targetMesh.position.set(12, 0.03, 0); // scaled 1 unit = 2 meters -> 24m
    trajGroup.add(targetMesh);

    const ballGeo = new THREE.SphereGeometry(0.28, 20, 20);
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.3, roughness: 0.25 });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    trajGroup.add(ballMesh);

    const arcMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const arcLine = new THREE.Line(new THREE.BufferGeometry(), arcMat);
    trajGroup.add(arcLine);

    // Vector group
    const vectorGroup = new THREE.Group();
    scene.add(vectorGroup);
    const axesHelper = new THREE.AxesHelper(4.5);
    vectorGroup.add(axesHelper);

    const arrowA = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 2, 0x6c5ce7, 0.35, 0.22);
    const arrowB = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 2, 0x10b981, 0.35, 0.22);
    const arrowCross = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 2, 0xf59e0b, 0.38, 0.24);
    vectorGroup.add(arrowA, arrowB, arrowCross);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let simT = 0;
    let bx = 0;
    let by = 0.28;
    let vx = 0;
    let vy = 0;
    let animId = 0;
    let lastSoft = 0;
    let isContextLost = false;
    let isDisposed = false;
    const vecA = new THREE.Vector3();
    const vecB = new THREE.Vector3();
    const vecCross = new THREE.Vector3();
    const vecNorm = new THREE.Vector3();

    const rebuildArc = () => {
      const s = stateRef.current;
      const rad = (s.angleDeg * Math.PI) / 180;
      let px = 0;
      let py = 0.28;
      let pvx = s.speed * Math.cos(rad);
      let pvy = s.speed * Math.sin(rad);
      const pts: THREE.Vector3[] = [];
      const dt = 0.05;
      for (let step = 0; step < 160; step++) {
        pts.push(new THREE.Vector3(px * 0.5, py * 0.5, 0));
        pvy -= s.gravity * dt;
        pvx *= Math.max(0, 1 - s.airDrag * dt * 2.2);
        px += pvx * dt;
        py += pvy * dt;
        if (py < 0 && step > 2) break;
      }
      arcLine.geometry.dispose();
      arcLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    };

    const pauseAnimation = () => {
      if (animId !== 0) {
        cancelAnimationFrame(animId);
        animId = 0;
      }
    };

    const animate = (now: number) => {
      if (isDisposed || isContextLost || document.hidden) {
        animId = 0;
        return;
      }
      animId = requestAnimationFrame(animate);
      if (isSoftwareGl && now - lastSoft < 80) return;
      lastSoft = now;

      const s = stateRef.current;
      const isTraj = s.mode === 'trajectory';
      trajGroup.visible = isTraj;
      vectorGroup.visible = !isTraj;

      if (isTraj) {
        if (s.resetBall) {
          s.resetBall = false;
          simT = 0;
          const rad = (s.angleDeg * Math.PI) / 180;
          bx = 0;
          by = 0.56;
          vx = s.speed * Math.cos(rad);
          vy = s.speed * Math.sin(rad);
          cannonMesh.rotation.z = rad - Math.PI / 2;
          cannonMesh.position.set(0.3 * Math.cos(rad), 0.3 * Math.sin(rad) + 0.2, 0);
          rebuildArc();
        }
        const dt = 0.032;
        simT += dt;
        vy -= s.gravity * dt;
        vx *= Math.max(0, 1 - s.airDrag * dt * 2.2);
        bx += vx * dt;
        by += vy * dt;
        if (by < 0.28 && simT > 0.2) {
          s.resetBall = true;
        }
        ballMesh.position.set(bx * 0.5, Math.max(0.28, by * 0.5), 0);
      } else {
        vecA.set(s.vecAx, s.vecAy, s.vecAz);
        vecB.set(s.vecBx, s.vecBy, s.vecBz);
        vecCross.crossVectors(vecA, vecB);
        const lenA = vecA.length();
        const lenB = vecB.length();
        const lenCross = vecCross.length();
        if (lenA > 0.01) {
          arrowA.setDirection(vecNorm.copy(vecA).divideScalar(lenA));
          arrowA.setLength(lenA);
        }
        if (lenB > 0.01) {
          arrowB.setDirection(vecNorm.copy(vecB).divideScalar(lenB));
          arrowB.setLength(lenB);
        }
        if (lenCross > 0.01) {
          arrowCross.setDirection(vecNorm.copy(vecCross).divideScalar(lenCross));
          arrowCross.setLength(lenCross);
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    const resumeAnimation = () => {
      if (!isDisposed && !isContextLost && !document.hidden && animId === 0) {
        animId = requestAnimationFrame(animate);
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
    animId = requestAnimationFrame(animate);

    return () => {
      isDisposed = true;
      pauseAnimation();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      ro.disconnect();
      controls.dispose();
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) grid.material.forEach((m) => m.dispose());
      else grid.material.dispose();
      axesHelper.geometry.dispose();
      if (Array.isArray(axesHelper.material)) axesHelper.material.forEach((m) => m.dispose());
      else axesHelper.material.dispose();
      arrowA.dispose();
      arrowB.dispose();
      arrowCross.dispose();
      cannonGeo.dispose();
      cannonMat.dispose();
      targetGeo.dispose();
      targetMat.dispose();
      ballGeo.dispose();
      ballMat.dispose();
      arcLine.geometry.dispose();
      arcMat.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line">
        <div>
          <span className="text-caption font-black uppercase tracking-wider text-sky-700 dark:text-brand-text">
            Interactive 3D Physics Suite
          </span>
          <h2 className="text-lg sm:text-xl font-black text-ink">
            3D Trajectory Calibration Sandbox &amp; 3D Vector Explorer
          </h2>
          <p className="text-xs text-ink-soft mt-1">
            Launch 3D projectiles toward the 24m target pad with gravity &amp; air drag or inspect 3D Dot &amp; Cross Products (A × B).
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-subtle border border-line">
          <button
            type="button"
            onClick={() => setMode('trajectory')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              mode === 'trajectory'
                ? 'bg-action text-white dark:text-white'
                : 'text-ink-soft'
            }`}
          >
            3D Trajectory
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('vectors');
              onExperimentRun?.();
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              mode === 'vectors'
                ? 'bg-action text-white dark:text-white'
                : 'text-ink-soft'
            }`}
          >
            3D Vectors (A×B)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {mode === 'trajectory' ? (
            <div className="p-4 rounded-xl bg-subtle border border-line space-y-3.5">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-ink">Launch Velocity (v₀)</span>
                  <span className="font-mono text-brand-text tabular-nums">{speed} m/s</span>
                </div>
                <input type="range" min={8} max={35} step={1} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-full accent-brand" />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-ink">Elevation Angle (θ)</span>
                  <span className="font-mono text-sky-700 dark:text-sky-400 tabular-nums">{angleDeg}°</span>
                </div>
                <input type="range" min={15} max={80} step={1} value={angleDeg} onChange={(e) => setAngleDeg(Number(e.target.value))} className="w-full accent-sky-600" />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-ink">Gravity (g)</span>
                  <span className="font-mono text-amber-700 dark:text-amber-400 tabular-nums">{gravity.toFixed(2)} m/s²</span>
                </div>
                <input type="range" min={1.6} max={20} step={0.2} value={gravity} onChange={(e) => setGravity(Number(e.target.value))} className="w-full accent-amber-600" />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-ink">Air Drag Coeff (k)</span>
                  <span className="font-mono text-ink tabular-nums">{airDrag.toFixed(2)}</span>
                </div>
                <input type="range" min={0} max={0.18} step={0.01} value={airDrag} onChange={(e) => setAirDrag(Number(e.target.value))} className="w-full accent-brand" />
              </div>

              <button
                type="button"
                onClick={() => {
                  setLaunchCount((c) => c + 1);
                  onExperimentRun?.();
                }}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-action text-white border border-action text-xs font-black cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Play className="w-4 h-4" />
                Fire Calibration Shot
              </button>

              <div className="p-3 rounded-lg bg-surface border border-line font-mono text-xs space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-ink-soft dark:text-ink-muted">Range (w/ Drag):</span>
                  <span className="font-black text-ink">{trajectorySummary.rangeDrag.toFixed(1)} m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-soft dark:text-ink-muted">Peak Altitude:</span>
                  <span className="font-bold text-sky-700 dark:text-sky-400">{trajectorySummary.maxH.toFixed(1)} m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-soft dark:text-ink-muted">24m Target Status:</span>
                  <span className={`font-black ${trajectorySummary.hitTarget ? 'text-emerald-600 dark:text-brand-text' : 'text-amber-600 dark:text-amber-400'}`}>
                    {trajectorySummary.hitTarget ? 'DIRECT HIT!' : 'Adjust θ / v₀'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-subtle border border-line space-y-3">
              <div className="text-xs font-black text-brand-text">Vector A (Purple Arrow)</div>
              <div className="grid grid-cols-3 gap-2">
                {(['X', 'Y', 'Z'] as const).map((axis, i) => {
                  const val = i === 0 ? vecAx : i === 1 ? vecAy : vecAz;
                  const setter = i === 0 ? setVecAx : i === 1 ? setVecAy : setVecAz;
                  return (
                    <label key={`A-${axis}`} className="text-caption font-bold text-ink">
                      A{axis}: {val.toFixed(1)}
                      <input type="range" min={-3} max={3} step={0.2} value={val} onChange={(e) => setter(Number(e.target.value))} className="w-full accent-brand" />
                    </label>
                  );
                })}
              </div>

              <div className="text-xs font-black text-emerald-700 dark:text-emerald-400 pt-1">Vector B (Emerald Arrow)</div>
              <div className="grid grid-cols-3 gap-2">
                {(['X', 'Y', 'Z'] as const).map((axis, i) => {
                  const val = i === 0 ? vecBx : i === 1 ? vecBy : vecBz;
                  const setter = i === 0 ? setVecBx : i === 1 ? setVecBy : setVecBz;
                  return (
                    <label key={`B-${axis}`} className="text-caption font-bold text-ink">
                      B{axis}: {val.toFixed(1)}
                      <input type="range" min={-3} max={3} step={0.2} value={val} onChange={(e) => setter(Number(e.target.value))} className="w-full accent-emerald-600" />
                    </label>
                  );
                })}
              </div>

              <div className="p-3 rounded-lg bg-surface border border-line font-mono text-xs space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-ink-soft dark:text-ink-muted">Dot Product A·B:</span>
                  <span className="font-black text-ink">{vectorSummary.dot.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-soft dark:text-ink-muted">Cross A × B (Gold):</span>
                  <span className="font-black text-amber-600 dark:text-amber-400">
                    ({vectorSummary.cross.x.toFixed(1)}, {vectorSummary.cross.y.toFixed(1)}, {vectorSummary.cross.z.toFixed(1)})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-soft dark:text-ink-muted">Parallelogram Area:</span>
                  <span className="font-bold text-brand-text">{vectorSummary.magCross.toFixed(2)} u²</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          <div className="rounded-xl bg-canvas border border-line overflow-hidden elev-1">
            <div className="px-4 py-2.5 bg-surface border-b border-line flex items-center justify-between text-xs font-mono text-ink">
              <span className="flex items-center gap-2 font-bold">
                {mode === 'trajectory' ? <Target className="w-4 h-4 text-brand-text" /> : <Compass className="w-4 h-4 text-sky-500 dark:text-sky-400" />}
                {mode === 'trajectory' ? '3D Ballistic Arena (Target Ring = 24m)' : '3D Euclidean Vector Basis'}
              </span>
              <span className="text-sky-600 dark:text-sky-400 font-bold">Drag to Orbit · Scroll to Zoom</span>
            </div>
            <div className="relative w-full h-[360px] sm:h-[420px]">
              <div ref={mountRef} className="w-full h-full" />
              {webglError && (
                <div
                  role="alert"
                  className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-canvas/95 text-ink gap-2"
                >
                  <p className="text-sm font-bold">Interactive 3D Viewport Unavailable</p>
                  <p className="text-xs text-ink-soft max-w-md">{webglError}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
