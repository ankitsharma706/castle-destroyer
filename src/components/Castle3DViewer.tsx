import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { ASSET_MANIFEST } from '../assets/manifest';
import { ChapterDefinition } from '../data/chapters';
import { MATERIALS } from '../data/materials';
import { WALL_TYPES } from '../data/walls';

interface Castle3DViewerProps {
  chapter: ChapterDefinition;
  className?: string;
}

type CameraPreset = 'iso' | 'front' | 'aerial';

// Pre-allocated scratch objects outside per-frame callbacks (zero GC churn)
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();

function probeWebGLSupport(): { available: boolean; isSoftware: boolean } {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return { available: false, isSoftware: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      available: true,
      isSoftware: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
    };
  } catch {
    return { available: false, isSoftware: true };
  }
}

function createProceduralMasonryTexture(
  baseHex: string,
  mortarHex: string,
  maxAnisotropy: number,
  isTimber = false,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (isTimber) {
    ctx.strokeStyle = mortarHex;
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + (Math.random() - 0.5) * 3);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = mortarHex;
    ctx.lineWidth = 3;
    const rowH = 32;
    for (let row = 0; row < 8; row++) {
      const y = row * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();

      const offset = (row % 2) * 32;
      for (let x = offset; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  }

  // Subtle organic stone noise
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, 'rgba(3, 10, 7, 0.55)');
  grad.addColorStop(0.65, 'rgba(3, 10, 7, 0.22)');
  grad.addColorStop(1, 'rgba(3, 10, 7, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function Castle3DViewer({ chapter, className = '' }: Castle3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [preset, setPreset] = useState<CameraPreset>('iso');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const explodeTargetRef = useRef(0);
  const presetTriggerRef = useRef<{ preset: CameraPreset; nonce: number }>({
    preset: 'iso',
    nonce: 0,
  });
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    explodeTargetRef.current = explodeFactor;
    requestRenderRef.current?.();
  }, [explodeFactor]);

  const applyCameraPreset = (next: CameraPreset) => {
    setPreset(next);
    presetTriggerRef.current = { preset: next, nonce: presetTriggerRef.current.nonce + 1 };
    requestRenderRef.current?.();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const webglStatus = probeWebGLSupport();
    if (!webglStatus.available) {
      setWebglUnavailable(true);
      return;
    }
    setWebglUnavailable(false);
    const isSoftwareGl = webglStatus.isSoftware;
    const dynastyPalette = ASSET_MANIFEST.dynasties[chapter.dynastyId].palette;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(dynastyPalette.fogHex);
    scene.fog = new THREE.FogExp2(dynastyPalette.fogHex, 0.022);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 180);
    camera.position.set(11.5, 9.2, 16.5);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Mandatory Studio Environment Reflections via RoomEnvironment + PMREMGenerator
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Balanced 3-point warm parchment outdoor studio lighting
    const hemiLight = new THREE.HemisphereLight(0xf8f0dc, 0x8c6d46, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
    keyLight.position.set(14, 22, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 60;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe8d9b5, 0.62);
    rimLight.position.set(-14, 10, -14);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 7;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.target.set(0, 3.2, 0);
    controls.update();

    const disposables: Array<{ dispose: () => void }> = [envTarget];
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Shared procedural PBR material library
    const matMap = new Map<string, THREE.MeshStandardMaterial>();
    for (const [key, spec] of Object.entries(MATERIALS)) {
      const tex = createProceduralMasonryTexture(
        spec.colors.base,
        spec.colors.mortar,
        maxAniso,
        key === 'wood',
      );
      disposables.push(tex);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: spec.colors.threeRoughness,
        metalness: spec.colors.threeMetalness,
      });
      disposables.push(mat);
      matMap.set(key, mat);
    }

    const accentBronzeMat = new THREE.MeshStandardMaterial({
      color: 0xc8923a,
      roughness: 0.34,
      metalness: 0.78,
    });
    const terrainMat = new THREE.MeshStandardMaterial({
      color:
        chapter.dynastyId === 'shadow'
          ? 0xb59c74
          : chapter.dynastyId === 'dragon'
            ? 0xc4ab82
            : 0xcab289,
      roughness: 0.94,
      metalness: 0.02,
    });
    const cliffMat = new THREE.MeshStandardMaterial({
      color: chapter.dynastyId === 'shadow' ? 0x5c4c3d : 0x7c6751,
      roughness: 0.92,
      metalness: 0.04,
    });
    disposables.push(accentBronzeMat, terrainMat, cliffMat);

    // Natural extended outdoor terrain + rocky stepped castle plinth (no boxed walls!)
    const groundGeo = new THREE.CircleGeometry(75, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMesh = new THREE.Mesh(groundGeo, terrainMat);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);
    disposables.push(groundGeo);

    // River / sea water plane for River & Shadow dynasties
    if (chapter.dynastyId === 'river' || chapter.dynastyId === 'shadow' || chapter.dynastyId === 'princess') {
      const waterGeo = new THREE.RingGeometry(8.5, 45, 40);
      waterGeo.rotateX(-Math.PI / 2);
      const waterMat = new THREE.MeshStandardMaterial({
        color: chapter.dynastyId === 'shadow' ? 0x465d6e : 0x5d8294,
        roughness: 0.22,
        metalness: 0.32,
      });
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.position.y = 0.04;
      scene.add(waterMesh);
      disposables.push(waterGeo, waterMat);
    }

    // Stepped stone foundation plateau beneath fortress
    const plinthGeo = new THREE.CylinderGeometry(8.2, 9.6, 0.72, 16);
    const plinthMesh = new THREE.Mesh(plinthGeo, cliffMat);
    plinthMesh.position.y = 0.36;
    plinthMesh.receiveShadow = true;
    plinthMesh.castShadow = !isSoftwareGl;
    scene.add(plinthMesh);
    disposables.push(plinthGeo);

    // Soft radial contact shadow directly on the plinth surface (offset >= 0.02 to avoid Z-fighting)
    const shadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(14.5, 10.5);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.y = 0.74;
    scene.add(shadowPlane);
    disposables.push(shadowTex, shadowPlaneGeo, shadowPlaneMat);

    // Composite Procedural Castle Group built faithfully from the chapter blueprint
    const castleGroup = new THREE.Group();
    castleGroup.position.y = 0.72;
    scene.add(castleGroup);

    const scale3D = 0.031;
    const explodedParts: Array<{ obj: THREE.Object3D; baseY: number; tier: number }> = [];

    // Lathe finial profile for royal spires
    const finialPts = [
      new THREE.Vector2(0.0, 0),
      new THREE.Vector2(0.14, 0.08),
      new THREE.Vector2(0.06, 0.24),
      new THREE.Vector2(0.1, 0.36),
      new THREE.Vector2(0.0, 0.62),
    ];
    const finialGeo = new THREE.LatheGeometry(finialPts, 10);
    disposables.push(finialGeo);

    chapter.blocks.forEach((bp, idx) => {
      const w = Math.max(0.45, bp.w * scale3D);
      const h = Math.max(0.42, bp.h * scale3D);
      const d = bp.role === 'tower' || bp.role === 'main_tower' || bp.shape === 'roof' ? Math.max(2.1, w * 0.95) : Math.max(1.55, w * 0.65);

      const x = bp.dx * scale3D;
      const baseY = bp.bottomY * scale3D + h / 2;
      const tier = Math.floor(bp.bottomY / 95);

      const partGroup = new THREE.Group();
      partGroup.position.set(x, baseY, (bp.z ?? 0) * scale3D);

      const matId = bp.material ?? WALL_TYPES[bp.wallType].material;
      const mat = matMap.get(matId) ?? terrainMat;

      if (bp.shape === 'roof') {
        const coneGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.68, h * 1.15, 4);
        coneGeo.rotateY(Math.PI / 4);
        const roofMesh = new THREE.Mesh(coneGeo, mat);
        roofMesh.castShadow = !isSoftwareGl;
        roofMesh.receiveShadow = true;
        partGroup.add(roofMesh);
        disposables.push(coneGeo);

        // Bronze spire finial on top of pitched roofs
        const finial = new THREE.Mesh(finialGeo, accentBronzeMat);
        finial.position.y = h * 0.52;
        partGroup.add(finial);
      } else {
        const boxGeo = new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(boxGeo, mat);
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = true;
        partGroup.add(mesh);
        disposables.push(boxGeo);

        // Secondary architectural detailing: stone coping trim or battlements on towers/walls
        if (bp.role === 'tower' || bp.role === 'main_tower' || bp.role === 'wall' || bp.role === 'battlement') {
          const merlonGeo = new THREE.BoxGeometry(w * 0.24, 0.24, d * 0.24);
          disposables.push(merlonGeo);
          [-w * 0.34, w * 0.34].forEach((mx) => {
            [-d * 0.34, d * 0.34].forEach((mz) => {
              const merlon = new THREE.Mesh(merlonGeo, mat);
              merlon.position.set(mx, h / 2 + 0.12, mz);
              partGroup.add(merlon);
            });
          });
        }

        // Accent trim band on beams/lintels
        if (bp.role === 'beam' && idx % 2 === 0) {
          const trimGeo = new THREE.BoxGeometry(w + 0.12, 0.12, d + 0.12);
          const trimMesh = new THREE.Mesh(trimGeo, accentBronzeMat);
          trimMesh.position.y = h / 2 - 0.04;
          partGroup.add(trimMesh);
          disposables.push(trimGeo);
        }
      }

      castleGroup.add(partGroup);
      explodedParts.push({ obj: partGroup, baseY, tier });
    });

    // Instanced conifer forest perimeter framing the castle island (24 trees)
    const treeCount = 28;
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.9, 6);
    const foliageGeo = new THREE.ConeGeometry(0.68, 2.2, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3523, roughness: 0.92 });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: chapter.dynastyId === 'shadow' ? 0x6b5440 : 0x8a6432,
      roughness: 0.88,
    });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopies = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2 + (i % 3) * 0.14;
      const dist = 11.2 + (i % 5) * 2.2;
      const scale = 0.85 + (i % 4) * 0.15;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;

      dummy.position.set(tx, 0.45 * scale, tz);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 1.75 * scale, tz);
      dummy.updateMatrix();
      canopies.setMatrixAt(i, dummy.matrix);

      tint.setHSL(0.41 + (i % 3) * 0.015, 0.34, 0.17 + (i % 4) * 0.025);
      canopies.setColorAt(i, tint);
    }
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    scene.add(trunks, canopies);
    disposables.push(trunkGeo, foliageGeo, trunkMat, foliageMat);

    // Pre-warm shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced on-demand render loop + Software WebGL afterDraw pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let currentExplode = 0;
    let lastPresetNonce = 0;
    let transitioningCamera = false;
    let lastTickMs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min((now - lastTickMs) / 1000, 0.05);
        lastTickMs = now;

        let needsFollowUp = false;

        // Smooth camera preset transition (cancelled immediately if user grabs OrbitControls)
        if (presetTriggerRef.current.nonce !== lastPresetNonce) {
          lastPresetNonce = presetTriggerRef.current.nonce;
          transitioningCamera = true;
          const p = presetTriggerRef.current.preset;
          if (p === 'iso') {
            _camGoal.set(11.5, 9.2, 16.5);
            _camTarget.set(0, 3.2, 0);
          } else if (p === 'front') {
            _camGoal.set(0, 5.2, 19.5);
            _camTarget.set(0, 3.5, 0);
          } else {
            _camGoal.set(0, 21, 9.5);
            _camTarget.set(0, 2.2, 0);
          }
        }

        if (transitioningCamera) {
          const factor = 1 - Math.exp(-7 * dt);
          camera.position.lerp(_camGoal, factor);
          controls.target.lerp(_camTarget, factor);
          if (camera.position.distanceTo(_camGoal) < 0.08) {
            camera.position.copy(_camGoal);
            controls.target.copy(_camTarget);
            transitioningCamera = false;
          } else {
            needsFollowUp = true;
          }
        }

        // Smooth exploded-layer architectural separation
        if (Math.abs(currentExplode - explodeTargetRef.current) > 0.002) {
          currentExplode = THREE.MathUtils.damp(currentExplode, explodeTargetRef.current, 7, dt);
          for (const part of explodedParts) {
            part.obj.position.y = part.baseY + part.tier * currentExplode * 1.45;
          }
          needsFollowUp = true;
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsFollowUp) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;

    const handleControlStart = () => {
      transitioningCamera = false;
    };
    const handleControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      requestRenderRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [chapter]);

  if (webglUnavailable) {
    return (
      <div
        role="region"
        aria-label="Architectural Fortress Summary"
        className={`relative flex flex-col items-center justify-center overflow-hidden rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-6 text-center ${className}`}
      >
        <p className="font-cinzel text-xs font-semibold tracking-[0.22em] text-[var(--accent-2-ink)] uppercase">
          3D Preview Unavailable
        </p>
        <h3 className="font-manrope mt-2 text-lg font-semibold text-[var(--text)]">
          {chapter.title} · Structural Blueprint
        </h3>
        <p className="mt-2 max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
          Hardware-accelerated WebGL is unavailable or disabled in this browser context. You can
          still review fortress mass composition below and launch the 2D rigid-body siege normally.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3 text-xs text-[var(--text)] tabular-nums">
          <span className="rounded border border-[var(--panel-border)] bg-[var(--bg)] px-3 py-1.5">
            {chapter.blocks.length} Rigid Bodies
          </span>
          <span className="rounded border border-[var(--panel-border)] bg-[var(--bg)] px-3 py-1.5">
            Target Destruction: {chapter.requiredDestructionPercent}%
          </span>
          <span className="rounded border border-[var(--panel-border)] bg-[var(--bg)] px-3 py-1.5">
            Required Score: {chapter.requiredScore.toLocaleString()}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] ${className}`}>
      {/* Isolated WebGL mount container (no React sibling re-mounts) */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Minimal top-left architectural caption (solid/rgba surface, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 rounded border border-[var(--panel-border)]/70 bg-[var(--panel)]/92 px-3 py-1.5 text-xs text-[var(--text)]">
        <span className="font-cinzel tracking-wide text-[var(--text)]">3D Structural Model</span>
        <span className="mx-2 text-[var(--text-muted)]">·</span>
        <span className="tabular-nums text-[var(--text-muted)]">{chapter.blocks.length} Rigid Bodies</span>
      </div>

      {/* Collapsible compact bottom control dock (zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1 flex items-center gap-1.5 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-2.5 py-1 text-[11px] font-medium text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{dockCollapsed ? 'Show 3D Controls' : 'Hide Controls'}</span>
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-[var(--panel-border)] bg-[var(--panel)]/95 px-3.5 py-2 text-xs text-[var(--text)] shadow-md">
            <div className="flex items-center gap-2">
              <label htmlFor="explode-layers" className="whitespace-nowrap text-[11px] text-[var(--text-muted)]">
                Inspect Layers
              </label>
              <input
                id="explode-layers"
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={explodeFactor}
                onChange={(e) => setExplodeFactor(Number(e.target.value))}
                className="w-24 accent-[var(--accent)]"
              />
            </div>

            <div className="h-4 w-px bg-[var(--panel-border)]/60" />

            <div className="flex items-center gap-1">
              {(['iso', 'front', 'aerial'] as CameraPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyCameraPreset(p)}
                  className={`rounded border px-2 py-1 text-[11px] capitalize transition-colors ${
                    preset === p
                      ? 'border-[var(--panel-border)] bg-[var(--accent)] text-[var(--bg)]'
                      : 'border-transparent text-[var(--text-muted)] hover:border-[var(--panel-border)] hover:text-[var(--text)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setExplodeFactor(0);
                applyCameraPreset('iso');
              }}
              title="Reset 3D View"
              className="rounded border border-[var(--panel-border)] bg-[var(--accent)] p-1 text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
