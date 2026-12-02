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
      return;
    }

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
      transmission: 0.65,
      transparent: true,
      opacity: 0.32,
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
    const boxLines = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({ color: 0x6c5ce7 }));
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
    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      if (isSoftwareGl && now - lastSoftTick < 80) return;
      lastSoftTick = now;

      const isBeaker = modeRef.current === 'beaker';
      beakerGroup.visible = isBeaker;
      kineticsGroup.visible = !isBeaker;

      if (isBeaker) {
        const rx = reactionRef.current;
        liquidMat.color.lerp(new THREE.Color(rx.resultColor), 0.12);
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
    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      controls.dispose();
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
      molGeoA.dispose();
      molGeoB.dispose();
      matA.dispose();
      matB.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  const handleMix = () => {
    setHasMixed(true);
    onExperimentRun?.();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38]">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-[#CCFF00]">
            Interactive 3D Chemistry Suite
          </span>
          <h2 className="text-lg sm:text-xl font-black text-[#191536] dark:text-[#FFFFFF]">
            3D Chemical Beaker Mixer &amp; Molecular Collision Kinetics
          </h2>
          <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-1">
            Combine 35 aqueous acids, bases, salts, oxidizers &amp; metals with real precipitate &amp; gas evolution or simulate Arrhenius collision kinetics.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
          <button
            type="button"
            onClick={() => setLabMode('beaker')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              labMode === 'beaker'
                ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                : 'text-[#48436E] dark:text-[#B8B8C6]'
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
                ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                : 'text-[#48436E] dark:text-[#B8B8C6]'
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
              <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-black text-[#191536] dark:text-[#FFFFFF]">Reagent A ({reagentA})</span>
                  <select
                    value={reagentA}
                    onChange={(e) => setReagentA(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF]"
                  >
                    {CHEM_REAGENTS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.formula} — {r.name} ({r.state})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-black text-[#191536] dark:text-[#FFFFFF]">Reagent B ({reagentB})</span>
                  <select
                    value={reagentB}
                    onChange={(e) => setReagentB(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF]"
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
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-xs font-black cursor-pointer flex items-center justify-center gap-1.5"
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
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] cursor-pointer"
                    title="Load Fe(SCN)2+ preset"
                  >
                    <Sparkles className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  </button>
                </div>
              </div>

              {hasMixed && (
                <div className="p-4 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#6C5CE7] dark:border-[#CCFF00] space-y-2.5">
                  <div className="text-[10px] font-mono font-black uppercase tracking-wider text-[#6C5CE7] dark:text-[#CCFF00]">
                    {reaction.reactionType}
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] font-mono text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                    {reaction.equation}
                  </div>
                  <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    {reaction.observation}
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums text-[11px] font-bold">
                    <div className="p-2 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38]">
                      <span className="text-[#48436E] dark:text-[#9494A3] block text-[10px]">Precipitate</span>
                      <span className="text-[#191536] dark:text-[#FFFFFF]">{reaction.hasPrecipitate ? 'Yes' : 'None'}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38]">
                      <span className="text-[#48436E] dark:text-[#9494A3] block text-[10px]">Gas Evolution</span>
                      <span className="text-[#191536] dark:text-[#FFFFFF]">{reaction.hasGasBubbles ? 'Yes (↑)' : 'None'}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38]">
                      <span className="text-[#48436E] dark:text-[#9494A3] block text-[10px]">ΔH Heat</span>
                      <span className="text-[#D97706] dark:text-[#FCD34D]">{Math.round(reaction.exothermicHeat * 100)}%</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-[#191536] dark:text-[#FFFFFF]">Temperature (T)</span>
                  <span className="font-mono text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">{temperatureK} K</span>
                </div>
                <input
                  type="range"
                  min={220}
                  max={680}
                  step={10}
                  value={temperatureK}
                  onChange={(e) => setTemperatureK(Number(e.target.value))}
                  className="w-full accent-[#6C5CE7]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-[#191536] dark:text-[#FFFFFF]">Activation Energy (Eₐ)</span>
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

              <div className="p-3 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1 font-mono text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#48436E] dark:text-[#9494A3]">Effective Collisions:</span>
                  <span className="font-black text-emerald-700 dark:text-[#6EE7B7]">{reactionRate}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#48436E] dark:text-[#9494A3]">Boltzmann Factor:</span>
                  <span className="font-bold text-[#191536] dark:text-[#FFFFFF]">
                    k = A·e^(-Eₐ/RT)
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          <div className="rounded-xl bg-[#09090B] border-2 border-[#2C2C38] overflow-hidden shadow-[0_3px_0_#202028]">
            <div className="px-4 py-2.5 bg-[#111114] border-b-2 border-[#232329] flex items-center justify-between text-xs font-mono text-[#D4D4D8]">
              <span className="flex items-center gap-2 font-bold">
                {labMode === 'beaker' ? <Flame className="w-4 h-4 text-amber-400" /> : <Atom className="w-4 h-4 text-[#CCFF00]" />}
                {labMode === 'beaker' ? '3D Reaction Vessel (Drag to Orbit · Scroll to Zoom)' : '3D Maxwell-Boltzmann Collision Chamber'}
              </span>
              <span className="text-[#CCFF00] font-bold">WebGL PBR · Active</span>
            </div>
            <div ref={mountRef} className="w-full h-[360px] sm:h-[420px]" />
          </div>
        </div>
      </div>
    </div>
  );
};
