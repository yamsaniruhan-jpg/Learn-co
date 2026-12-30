import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Beaker, Flame, Atom, RotateCcw, Sparkles, CheckCircle2 } from 'lucide-react';
import { CHEM_REAGENTS, evaluateChemicalReaction } from '../../data/achieversData';

interface Chemistry3DBeakerLabProps {
  onExperimentRun?: () => void;
}

export const Chemistry3DBeakerLab: React.FC<Chemistry3DBeakerLabProps> = ({ onExperimentRun }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [labMode, setLabMode] = useState<'beaker' | 'kinetics'>('beaker');
  const [reagentA, setReagentA] = useState<string>('Pb(NO3)2');
  const [reagentB, setReagentB] = useState<string>('KI');
  const [temperatureK, setTemperatureK] = useState<number>(298);
  const [activationEnergy, setActivationEnergy] = useState<number>(45);
  const [hasMixed, setHasMixed] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  const reaction = useMemo(() => evaluateChemicalReaction(reagentA, reagentB), [reagentA, reagentB]);
  const reactionRef = useRef(reaction);
  reactionRef.current = reaction;
  const modeRef = useRef(labMode);
  modeRef.current = labMode;
  const tempRef = useRef(temperatureK);
  tempRef.current = temperatureK;
  const eaRef = useRef(activationEnergy);
  eaRef.current = activationEnergy;

  // Arrhenius fraction f = exp(-Ea / (R*T)) scaled for visibility
  const reactionRate = useMemo(() => {
    const ratio = (activationEnergy * 1000) / (8.314 * temperatureK);
    return Math.min(100, Math.max(2, Math.round(Math.exp(-ratio * 0.14) * 100)));
  }, [temperatureK, activationEnergy]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d16);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 3.2, 6.2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError('3D WebGL rendering is unavailable on this browser or device. Use the controls on the left to evaluate reactions and kinetics.');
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
    controls.minDistance = 3.2;
    controls.maxDistance = 12;

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);
    scene.add(new THREE.AmbientLight(0x94a3b8, 0.5));

    const grid = new THREE.GridHelper(8, 16, 0x6c5ce7, 0x1e293b);
    grid.position.y = -1.45;
    scene.add(grid);

    // Beaker Group
    const beakerGroup = new THREE.Group();
    scene.add(beakerGroup);

    const glassWallGeo = new THREE.CylinderGeometry(1.35, 1.28, 2.7, 36, 1, true);
    const glassWallMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.65,
      transparent: true,
      opacity: isSoftwareGl ? 0.28 : 0.32,
      side: THREE.DoubleSide,
    });
    const glassWall = new THREE.Mesh(glassWallGeo, glassWallMat);
    beakerGroup.add(glassWall);

    const rimGeo = new THREE.TorusGeometry(1.35, 0.045, 12, 36);
    rimGeo.rotateX(Math.PI / 2);
    const rimMesh = new THREE.Mesh(rimGeo, glassWallMat);
    rimMesh.position.y = 1.35;
    beakerGroup.add(rimMesh);

    const liquidGeo = new THREE.CylinderGeometry(1.25, 1.2, 1.65, 32);
    const liquidMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(reactionRef.current.resultColor),
      roughness: 0.25,
      metalness: 0.1,
    });
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
    liquidMesh.position.y = -0.45;
    beakerGroup.add(liquidMesh);

    const precipGroup = new THREE.Group();
    beakerGroup.add(precipGroup);
    const precipSpheres: THREE.Mesh[] = [];
    const precipGeo = new THREE.SphereGeometry(0.06, 10, 10);
    const precipMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.6 });
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(precipGeo, precipMat);
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.95;
      m.position.set(Math.cos(ang) * rad, -1.2 + Math.random() * 0.25, Math.sin(ang) * rad);
      precipGroup.add(m);
      precipSpheres.push(m);
    }

    const bubbleGroup = new THREE.Group();
    beakerGroup.add(bubbleGroup);
    const bubbles: Array<{ mesh: THREE.Mesh; speed: number }> = [];
    const bubbleGeo = new THREE.SphereGeometry(0.045, 10, 10);
    const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.1 });
    for (let i = 0; i < 28; i++) {
      const b = new THREE.Mesh(bubbleGeo, bubbleMat);
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.95;
      b.position.set(Math.cos(ang) * rad, -1.2 + Math.random() * 1.5, Math.sin(ang) * rad);
      bubbleGroup.add(b);
      bubbles.push({ mesh: b, speed: 0.015 + Math.random() * 0.025 });
    }

    // Kinetics Group
    const kineticsGroup = new THREE.Group();
    scene.add(kineticsGroup);

    const boxGeo = new THREE.BoxGeometry(3.4, 2.5, 3.4);
    const boxEdges = new THREE.EdgesGeometry(boxGeo);
    const boxLineMat = new THREE.LineBasicMaterial({ color: 0x6c5ce7 });
    const boxLines = new THREE.LineSegments(boxEdges, boxLineMat);
    kineticsGroup.add(boxLines);

    const molCount = 34;
    const molecules: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; radius: number }> = [];
    const molGeoA = new THREE.SphereGeometry(0.11, 16, 16);
    const molGeoB = new THREE.SphereGeometry(0.09, 16, 16);
    const matA = new THREE.MeshStandardMaterial({ color: 0x6c5ce7, roughness: 0.2, metalness: 0.3 });
    const matB = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.2, metalness: 0.3 });
    for (let i = 0; i < molCount; i++) {
      const isA = i % 2 === 0;
      const m = new THREE.Mesh(isA ? molGeoA : molGeoB, isA ? matA : matB);
      m.position.set((Math.random() - 0.5) * 2.8, (Math.random() - 0.5) * 2.0, (Math.random() - 0.5) * 2.8);
      kineticsGroup.add(m);
      molecules.push({
        mesh: m,
        vel: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        radius: isA ? 0.11 : 0.09,
      });
    }

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let animId = 0;
    let lastSoftTick = 0;
    let isContextLost = false;
    let isDisposed = false;
    const targetLiquidColor = new THREE.Color();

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
      if (isSoftwareGl && now - lastSoftTick < 80) return;
      lastSoftTick = now;

      const isBeaker = modeRef.current === 'beaker';
      beakerGroup.visible = isBeaker;
      kineticsGroup.visible = !isBeaker;

      if (isBeaker) {
        const rx = reactionRef.current;
        targetLiquidColor.set(rx.resultColor);
        liquidMat.color.lerp(targetLiquidColor, 0.12);
        precipGroup.visible = rx.hasPrecipitate;
        if (rx.precipitateColor) {
          precipMat.color.set(rx.precipitateColor);
        }
        bubbleGroup.visible = rx.hasGasBubbles;
        if (rx.hasGasBubbles) {
          for (const b of bubbles) {
            b.mesh.position.y += b.speed * (1 + rx.exothermicHeat);
            if (b.mesh.position.y > 0.35) b.mesh.position.y = -1.2;
          }
        }
      } else {
        const speedFactor = 0.015 + ((tempRef.current - 200) / 500) * 0.055;
        const limitX = 1.55;
        const limitY = 1.1;
        const limitZ = 1.55;
        for (const mol of molecules) {
          mol.mesh.position.addScaledVector(mol.vel, speedFactor);
          if (Math.abs(mol.mesh.position.x) > limitX) {
            mol.mesh.position.x = Math.sign(mol.mesh.position.x) * limitX;
            mol.vel.x *= -1;
          }
          if (Math.abs(mol.mesh.position.y) > limitY) {
            mol.mesh.position.y = Math.sign(mol.mesh.position.y) * limitY;
            mol.vel.y *= -1;
          }
          if (Math.abs(mol.mesh.position.z) > limitZ) {
            mol.mesh.position.z = Math.sign(mol.mesh.position.z) * limitZ;
            mol.vel.z *= -1;
          }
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
      glassWallGeo.dispose();
      glassWallMat.dispose();
      rimGeo.dispose();
      liquidGeo.dispose();
      liquidMat.dispose();
      precipGeo.dispose();
      precipMat.dispose();
      bubbleGeo.dispose();
      bubbleMat.dispose();
      boxGeo.dispose();
      boxEdges.dispose();
      boxLineMat.dispose();
      molGeoA.dispose();
      molGeoB.dispose();
      matA.dispose();
      matB.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleMix = () => {
    setHasMixed(true);
    onExperimentRun?.();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line">
        <div>
          <span className="text-caption font-black uppercase tracking-wider text-emerald-700 dark:text-brand-text">
            Interactive 3D Chemistry Suite
          </span>
          <h2 className="text-lg sm:text-xl font-black text-ink">
            3D Chemical Beaker Mixer &amp; Molecular Collision Kinetics
          </h2>
          <p className="text-xs text-ink-soft mt-1">
            Combine 35 aqueous acids, bases, salts, oxidizers &amp; metals with real precipitate &amp; gas evolution or simulate Arrhenius collision kinetics.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-subtle border border-line">
          <button
            type="button"
            onClick={() => setLabMode('beaker')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              labMode === 'beaker'
                ? 'bg-action text-white dark:text-white'
                : 'text-ink-soft'
            }`}
          >
            3D Beaker Mixer
          </button>
          <button
            type="button"
            onClick={() => {
              setLabMode('kinetics');
              onExperimentRun?.();
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              labMode === 'kinetics'
                ? 'bg-action text-white dark:text-white'
                : 'text-ink-soft'
            }`}
          >
            3D Collision Kinetics
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {labMode === 'beaker' ? (
            <>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-black text-ink">Reagent A ({reagentA})</span>
                  <select
                    value={reagentA}
                    onChange={(e) => setReagentA(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-line text-xs font-bold text-ink"
                  >
                    {CHEM_REAGENTS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.formula} — {r.name} ({r.state})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-black text-ink">Reagent B ({reagentB})</span>
                  <select
                    value={reagentB}
                    onChange={(e) => setReagentB(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-line text-xs font-bold text-ink"
                  >
                    {CHEM_REAGENTS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.formula} — {r.name} ({r.state})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleMix}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-action text-white border border-action text-xs font-black cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Beaker className="w-4 h-4" />
                    Mix Reagents
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReagentA('FeCl3');
                      setReagentB('KSCN');
                      onExperimentRun?.();
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-line text-xs font-bold text-ink cursor-pointer"
                    title="Load Fe(SCN)2+ preset"
                  >
                    <Sparkles className="w-4 h-4 text-brand-text" />
                  </button>
                </div>
              </div>

              {hasMixed && (
                <div className="p-4 rounded-xl bg-surface border border-brand space-y-2.5">
                  <div className="text-caption font-black uppercase tracking-wider text-brand-text">
                    {reaction.reactionType}
                  </div>
                  <div className="p-2.5 rounded-lg bg-subtle border border-line font-mono text-xs font-bold text-ink">
                    {reaction.equation}
                  </div>
                  <p className="text-xs font-medium text-ink-soft leading-relaxed">
                    {reaction.observation}
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums text-caption font-bold">
                    <div className="p-2 rounded-lg bg-subtle border border-line">
                      <span className="text-ink-soft dark:text-ink-muted block text-caption">Precipitate</span>
                      <span className="text-ink">{reaction.hasPrecipitate ? 'Yes' : 'None'}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-subtle border border-line">
                      <span className="text-ink-soft dark:text-ink-muted block text-caption">Gas Evolution</span>
                      <span className="text-ink">{reaction.hasGasBubbles ? 'Yes (↑)' : 'None'}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-subtle border border-line">
                      <span className="text-ink-soft dark:text-ink-muted block text-caption">ΔH Heat</span>
                      <span className="text-[#D97706] dark:text-[#FCD34D]">{Math.round(reaction.exothermicHeat * 100)}%</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-4 rounded-xl bg-subtle border border-line space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-ink">Temperature (T)</span>
                  <span className="font-mono text-brand-text tabular-nums">{temperatureK} K</span>
                </div>
                <input
                  type="range"
                  min={220}
                  max={680}
                  step={10}
                  value={temperatureK}
                  onChange={(e) => setTemperatureK(Number(e.target.value))}
                  className="w-full accent-brand"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-ink">Activation Energy (Eₐ)</span>
                  <span className="font-mono text-amber-700 dark:text-amber-400 tabular-nums">{activationEnergy} kJ/mol</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={95}
                  step={5}
                  value={activationEnergy}
                  onChange={(e) => setActivationEnergy(Number(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>

              <div className="p-3 rounded-lg bg-surface border border-line space-y-1 font-mono text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-ink-soft dark:text-ink-muted">Effective Collisions:</span>
                  <span className="font-black text-emerald-700 dark:text-[#6EE7B7]">{reactionRate}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-soft dark:text-ink-muted">Boltzmann Factor:</span>
                  <span className="font-bold text-ink">
                    k = A·e^(-Eₐ/RT)
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          <div className="rounded-xl bg-canvas border border-line overflow-hidden elev-1">
            <div className="px-4 py-2.5 bg-surface border-b border-line flex items-center justify-between text-xs font-mono text-ink">
              <span className="flex items-center gap-2 font-bold">
                {labMode === 'beaker' ? <Flame className="w-4 h-4 text-amber-500 dark:text-amber-400" /> : <Atom className="w-4 h-4 text-brand-text" />}
                {labMode === 'beaker' ? '3D Reaction Vessel (Drag to Orbit · Scroll to Zoom)' : '3D Maxwell-Boltzmann Collision Chamber'}
              </span>
              <span className={`font-bold ${webglError ? 'text-amber-600 dark:text-amber-400' : 'text-brand-text'}`}>
                {webglError ? 'WebGL Unavailable' : 'WebGL PBR · Active'}
              </span>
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
