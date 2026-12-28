import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPreset,
  CarRoute,
  HudSnapshot,
  LevelConfig,
  LevelScoreRecord,
  STRUCTURE_SPECS,
  SimulationEvent,
  StructureType,
  ToolMode,
} from '../types/game';
import { GameAudio } from './audio';
import {
  AnimatedStructureHandle,
  createBuilding,
  createCar,
  createHouse,
  createMarketStall,
  createStreetlight,
  createStructureModel,
  createTree,
} from './models';
import {
  SimState,
  buildLevelRecord,
  canPlaceStructure,
  createSimState,
  demolishStructure,
  placeStructure,
  stepSimulation,
} from './simulation';
import { ProceduralTextureSet, createProceduralTextures } from './textures';

const TILE_SIZE = 3.0;

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _colorTmp = new THREE.Color();
const _colorShallow = new THREE.Color(0x38bdf8);
const _colorMid = new THREE.Color(0x0284c7);
const _colorDeep = new THREE.Color(0x1e4e5f);

interface CarEntity {
  mesh: THREE.Group;
  route: CarRoute;
  progress: number; // -half .. +half in world units along axis
  speed: number;
  baseSpeed: number;
  splashTimer: number;
}

interface SplashParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onEvent: (event: SimulationEvent) => void;
  onLevelEnd: (record: LevelScoreRecord) => void;
}

export class FloodEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private audio: GameAudio;

  // Lighting refs for storm lightning & level atmosphere
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private lightningTimer = 6;
  private lightningFlash = 0;

  // Scene groups
  private envGroup = new THREE.Group();
  private levelGroup = new THREE.Group();
  private structuresGroup = new THREE.Group();
  private carsGroup = new THREE.Group();

  // Dynamic water mesh
  private waterMesh: THREE.Mesh | null = null;
  private waterGeo: THREE.PlaneGeometry | null = null;
  private waterMat: THREE.MeshPhysicalMaterial | null = null;

  // Rain & splash particles
  private rainLines!: THREE.LineSegments;
  private rainCount = 950;
  private rainPositions!: Float32Array;
  private splashPoints!: THREE.Points;
  private splashMax = 180;
  private splashPool: SplashParticle[] = [];
  private splashPositions!: Float32Array;

  // Hover blueprint cursor
  private cursorGroup = new THREE.Group();
  private cursorBox!: THREE.Mesh;
  private cursorRing!: THREE.Mesh;
  private cursorMat!: THREE.MeshBasicMaterial;
  private ringMat!: THREE.MeshBasicMaterial;

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(-10, -10);
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.18);
  private lastHoverTile: { x: number; z: number } | null = null;
  private lastMoveTime = 0;
  private pointerDownPos = { x: 0, y: 0 };

  // Simulation & runtime state
  private sim: SimState | null = null;
  private isPlaying = false;
  private activeTool: ToolMode = 'drain_pipe';
  private structureHandles = new Map<string, AnimatedStructureHandle>();
  private cars: CarEntity[] = [];

  // Camera smooth transition state
  private camTargetPos: THREE.Vector3 | null = null;
  private camTargetLook: THREE.Vector3 | null = null;

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private lastHudPush = 0;

  // Resize & event listeners bound refs
  private handleResizeBound: () => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;
  private handleContextMenuBound: (e: MouseEvent) => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.audio = new GameAudio();

    // 1. Detect software WebGL strictly for rendering cost
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer with studio ACES pipeline
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x6b829b);
    this.scene.fog = new THREE.FogExp2(0x6b829b, 0.011);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.5, 280);
    this.camera.position.set(24, 22, 26);

    // 4. Studio Environment Reflections (PMREM + RoomEnvironment) on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 5. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    this.controls.minPolarAngle = 0.2;
    this.controls.minDistance = 10;
    this.controls.maxDistance = 68;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    this.controls.addEventListener('start', () => {
      // Cancel scripted camera transition immediately so user controls never fight
      this.camTargetPos = null;
      this.camTargetLook = null;
    });

    // 6. Procedural PBR textures
    this.textures = createProceduralTextures(this.renderer);

    // 7. Build lighting, surrounding landscape, rain, splashes, cursor
    this.setupLighting();
    this.setupSurroundingLandscape();
    this.setupRainAndSplashes();
    this.setupCursor();

    this.scene.add(this.envGroup);
    this.scene.add(this.levelGroup);
    this.scene.add(this.structuresGroup);
    this.scene.add(this.carsGroup);
    this.scene.add(this.cursorGroup);

    // Bind listeners
    this.handleResizeBound = this.onResize.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
    this.handleContextMenuBound = (e: MouseEvent) => e.preventDefault();
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    };
    this.handleContextRestoredBound = () => {
      this.lastTime = performance.now();
      this.scheduleNext();
    };

    window.addEventListener('resize', this.handleResizeBound);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.handlePointerMoveBound);
    canvas.addEventListener('pointerdown', this.handlePointerDownBound);
    canvas.addEventListener('pointerup', this.handlePointerUpBound);
    canvas.addEventListener('contextmenu', this.handleContextMenuBound);
    canvas.addEventListener('webglcontextlost', this.handleContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.scheduleNext();
  }

  private setupLighting(): void {
    // Cool sky / warm earth hemisphere fill (monsoon daylight)
    this.hemiLight = new THREE.HemisphereLight(0xbcd4f0, 0x3b4838, 0.85);
    this.scene.add(this.hemiLight);

    // Warm sun break directional key light
    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    this.keyLight.position.set(28, 38, 20);
    this.keyLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.camera.near = 5;
      this.keyLight.shadow.camera.far = 110;
      const d = 32;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.keyLight);

    // Cool rim backlight for separation
    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.rimLight.position.set(-28, 18, -26);
    this.scene.add(this.rimLight);
  }

  private setupSurroundingLandscape(): void {
    // Huge seamless ground extending to horizon fog (no floating rectangular island!)
    this.textures.grass.repeat.set(26, 26);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.grass,
      roughness: 0.94,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    ground.receiveShadow = true;
    this.envGroup.add(ground);

    // Natural perimeter distant rolling hills
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3b5c43, roughness: 0.95, metalness: 0.0 });
    const hillAngles = [0, 0.85, 1.7, 2.5, 3.3, 4.15, 5.0, 5.75];
    hillAngles.forEach((angle, i) => {
      const dist = 58 + (i % 3) * 14;
      const h = 8 + (i % 4) * 3.5;
      const r = 18 + (i % 3) * 7;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), hillMat);
      hill.position.set(Math.cos(angle) * dist, h / 2 - 1.2, Math.sin(angle) * dist);
      hill.scale.set(1.6, 1, 1.2);
      this.envGroup.add(hill);
    });

    // Scattered perimeter trees (instanced via simple groups around outskirts)
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2 + (i % 3) * 0.08;
      const dist = 28 + (i % 5) * 4.2;
      const tree = createTree(0.95 + (i % 4) * 0.22, i * 0.37);
      tree.position.set(Math.cos(angle) * dist, -0.06, Math.sin(angle) * dist);
      this.envGroup.add(tree);
    }
  }

  private setupRainAndSplashes(): void {
    // Rain streaks as crisp slanted LineSegments
    this.rainPositions = new Float32Array(this.rainCount * 2 * 3);
    for (let i = 0; i < this.rainCount; i++) {
      const x = (Math.random() - 0.5) * 68;
      const y = Math.random() * 34;
      const z = (Math.random() - 0.5) * 68;
      const idx = i * 6;
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      this.rainPositions[idx + 3] = x - 0.22;
      this.rainPositions[idx + 4] = y - 1.45;
      this.rainPositions[idx + 5] = z + 0.1;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // Water splash particle pool for cars & pumps
    this.splashPositions = new Float32Array(this.splashMax * 3);
    for (let i = 0; i < this.splashMax; i++) {
      this.splashPool.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0 });
      this.splashPositions[i * 3 + 1] = -10;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(this.splashPositions, 3));
    const sMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.28,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.splashPoints = new THREE.Points(sGeo, sMat);
    this.splashPoints.frustumCulled = false;
    this.scene.add(this.splashPoints);
  }

  private setupCursor(): void {
    this.cursorMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.cursorBox = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.96, 0.24, TILE_SIZE * 0.96), this.cursorMat);
    this.cursorBox.position.y = 0.26;
    this.cursorGroup.add(this.cursorBox);

    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.cursorRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 32), this.ringMat);
    this.cursorRing.rotation.x = -Math.PI / 2;
    this.cursorRing.position.y = 0.28;
    this.cursorGroup.add(this.cursorRing);
    this.cursorGroup.visible = false;
  }

  private gridToWorld(gx: number, gz: number, size: number): { wx: number; wz: number } {
    const half = ((size - 1) * TILE_SIZE) / 2;
    return { wx: gx * TILE_SIZE - half, wz: gz * TILE_SIZE - half };
  }

  private worldToGrid(wx: number, wz: number, size: number): { gx: number; gz: number } {
    const half = ((size - 1) * TILE_SIZE) / 2;
    return {
      gx: Math.round((wx + half) / TILE_SIZE),
      gz: Math.round((wz + half) / TILE_SIZE),
    };
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
        const mat = (obj as THREE.Mesh).material;
        if (mat) {
          if (Array.isArray(mat)) {
            mat.forEach((m) => m.dispose());
          } else {
            mat.dispose();
          }
        }
      });
    }
  }

  public loadLevel(level: LevelConfig, autoPlay: boolean): void {
    this.sim = createSimState(level);
    this.isPlaying = autoPlay;
    this.structureHandles.clear();
    this.cars = [];
    this.clearGroup(this.levelGroup);
    this.clearGroup(this.structuresGroup);
    this.clearGroup(this.carsGroup);

    // Update sky & horizon fog for level storm mood
    this.scene.background = new THREE.Color(level.skyColor);
    this.scene.fog = new THREE.FogExp2(level.skyColor, level.fogDensity);

    const size = level.gridSize;
    const grid = this.sim.grid;
    const mapSpan = size * TILE_SIZE;

    // Subtle concrete apron beneath city block so roads feel grounded
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(mapSpan + 2.4, 0.2, mapSpan + 2.4),
      new THREE.MeshStandardMaterial({ color: 0x3f543d, roughness: 0.95 })
    );
    apron.position.y = -0.14;
    apron.receiveShadow = true;
    this.levelGroup.add(apron);

    // Shared materials inside level for fast draw calls
    const roadMatX = new THREE.MeshStandardMaterial({ map: this.textures.asphaltX, roughness: 0.42, metalness: 0.08 });
    const roadMatZ = new THREE.MeshStandardMaterial({ map: this.textures.asphaltZ, roughness: 0.42, metalness: 0.08 });
    const roadMatCross = new THREE.MeshStandardMaterial({ map: this.textures.asphaltCross, roughness: 0.42, metalness: 0.08 });
    const sidewalkMat = new THREE.MeshStandardMaterial({ map: this.textures.sidewalk, roughness: 0.85, metalness: 0.02 });
    const marketMat = new THREE.MeshStandardMaterial({ map: this.textures.marketTile, roughness: 0.82, metalness: 0.02 });
    const parkMat = new THREE.MeshStandardMaterial({ color: 0x457d44, roughness: 0.92, metalness: 0.0 });
    const emptyMat = new THREE.MeshStandardMaterial({ color: 0x5c7c4e, roughness: 0.94, metalness: 0.0 });
    const canalBankMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85 });

    const tileGeo = new THREE.BoxGeometry(TILE_SIZE, 0.55, TILE_SIZE);

    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const t = grid[z][x];
        const { wx, wz } = this.gridToWorld(x, z, size);

        let mat = emptyMat;
        if (t.kind === 'road') mat = t.roadDir === 'z' ? roadMatZ : roadMatX;
        else if (t.kind === 'road_cross') mat = roadMatCross;
        else if (t.kind === 'sidewalk') mat = sidewalkMat;
        else if (t.kind === 'market') mat = marketMat;
        else if (t.kind === 'park') mat = parkMat;
        else if (t.kind === 'canal_natural') mat = canalBankMat;
        else if (t.kind === 'building' || t.kind === 'house') mat = sidewalkMat;

        const mesh = new THREE.Mesh(tileGeo, mat);
        // Top of tile sits exactly at t.elevation
        mesh.position.set(wx, t.elevation - 0.275, wz);
        mesh.receiveShadow = true;
        this.levelGroup.add(mesh);

        // Place props grounded strictly at t.elevation
        if (t.kind === 'house') {
          const house = createHouse(t.variant ?? 0);
          house.position.set(wx, t.elevation, wz);
          house.rotation.y = ((Math.floor((t.variant ?? 0) * 4) % 4) * Math.PI) / 2;
          this.levelGroup.add(house);
        } else if (t.kind === 'building') {
          const b = createBuilding(t.variant ?? 0, this.textures);
          b.position.set(wx, t.elevation, wz);
          this.levelGroup.add(b);
        } else if (t.kind === 'market') {
          if ((x + z) % 2 === 0) {
            const stall = createMarketStall(t.variant ?? 0);
            stall.position.set(wx, t.elevation, wz);
            stall.rotation.y = x % 2 === 0 ? 0 : Math.PI / 2;
            this.levelGroup.add(stall);
          }
        } else if (t.kind === 'park') {
          const tree = createTree(0.88 + (t.variant ?? 0) * 0.2, t.variant ?? 0);
          tree.position.set(wx - 0.65, t.elevation, wz - 0.6);
          this.levelGroup.add(tree);
        } else if (t.kind === 'sidewalk' && (x + z) % 5 === 0) {
          const lamp = createStreetlight();
          lamp.position.set(wx + 0.88, t.elevation, wz + 0.88);
          this.levelGroup.add(lamp);
        }
      }
    }

    // Create continuous smooth PBR flood water mesh covering the whole grid
    const segs = size * 2;
    this.waterGeo = new THREE.PlaneGeometry(mapSpan, mapSpan, segs, segs);
    this.waterGeo.rotateX(-Math.PI / 2);

    const vertCount = this.waterGeo.attributes.position.count;
    const colors = new Float32Array(vertCount * 3);
    this.waterGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.waterMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      bumpMap: this.textures.waterBump,
      bumpScale: 0.06,
      depthWrite: false,
    });
    this.waterMesh = new THREE.Mesh(this.waterGeo, this.waterMat);
    this.waterMesh.renderOrder = 2;
    this.levelGroup.add(this.waterMesh);

    // Spawn Thai city vehicles along routes
    const carColors = [0xef4444, 0xf8fafc, 0x2563eb, 0x94a3b8, 0xfacc15, 0xec4899];
    level.routes.forEach((route, rIdx) => {
      const carsPerRoute = 2;
      for (let c = 0; c < carsPerRoute; c++) {
        const isTaxi = (rIdx + c) % 3 === 0;
        const color = isTaxi ? 0xfacc15 : carColors[(rIdx * 2 + c) % carColors.length];
        const carMesh = createCar(color, isTaxi);
        const startProg = -mapSpan * 0.4 + c * (mapSpan * 0.5);
        this.carsGroup.add(carMesh);
        this.cars.push({
          mesh: carMesh,
          route,
          progress: startProg,
          speed: 3.2,
          baseSpeed: 3.4 + ((rIdx + c) % 2) * 0.9,
          splashTimer: 0,
        });
      }
    });

    this.updateWaterSurface(0);
    this.setCameraPreset('overview', true);
    this.pushHud(true);
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (playing) {
      this.audio.unlock();
    } else {
      this.cursorGroup.visible = false;
    }
    this.pushHud(true);
  }

  public setTool(tool: ToolMode): void {
    this.activeTool = tool;
    this.updateCursorAppearance();
    this.pushHud(true);
  }

  public setMuted(muted: boolean): void {
    this.audio.unlock();
    this.audio.setMuted(muted);
  }

  public setCameraPreset(preset: CameraPreset, instant = false): void {
    if (!this.sim) return;
    const span = this.sim.level.gridSize * TILE_SIZE;
    let targetPos = new THREE.Vector3(span * 0.72, span * 0.62, span * 0.78);
    let targetLook = new THREE.Vector3(0, 0.2, 0);

    if (preset === 'top') {
      targetPos.set(0, span * 1.18, 0.5);
      targetLook.set(0, 0, 0);
    } else if (preset === 'street') {
      targetPos.set(-span * 0.48, 5.8, span * 0.26);
      targetLook.set(span * 0.12, 0.5, 0);
    }

    if (instant) {
      this.camera.position.copy(targetPos);
      this.controls.target.copy(targetLook);
      this.controls.update();
      this.camTargetPos = null;
      this.camTargetLook = null;
    } else {
      this.camTargetPos = targetPos;
      this.camTargetLook = targetLook;
    }
  }

  public resetCurrentLevel(): void {
    if (!this.sim) return;
    this.loadLevel(this.sim.level, true);
  }

  private updateCursorAppearance(): void {
    if (!this.lastHoverTile || !this.sim || !this.isPlaying) {
      this.cursorGroup.visible = false;
      return;
    }
    const { x, z } = this.lastHoverTile;
    const size = this.sim.level.gridSize;
    if (x < 0 || z < 0 || x >= size || z >= size) {
      this.cursorGroup.visible = false;
      return;
    }
    const tile = this.sim.grid[z][x];
    const { wx, wz } = this.gridToWorld(x, z, size);
    this.cursorGroup.visible = true;
    this.cursorGroup.position.set(wx, tile.elevation, wz);

    if (this.activeTool === 'inspect') {
      this.cursorMat.color.setHex(0x38bdf8);
      this.cursorRing.visible = false;
    } else if (this.activeTool === 'demolish') {
      this.cursorMat.color.setHex(tile.structure ? 0xef4444 : 0x64748b);
      this.cursorRing.visible = false;
    } else {
      const check = canPlaceStructure(this.sim, x, z, this.activeTool);
      this.cursorMat.color.setHex(check.ok ? 0x10b981 : 0xef4444);
      const spec = STRUCTURE_SPECS[this.activeTool];
      const radWorld = spec.radius * TILE_SIZE + TILE_SIZE * 0.4;
      this.cursorRing.visible = true;
      this.cursorRing.scale.setScalar(radWorld);
      this.ringMat.color.setHex(check.ok ? 0x38bdf8 : 0xf87171);
    }
  }

  private sampleWaterDepth(wx: number, wz: number): number {
    if (!this.sim) return 0;
    const size = this.sim.level.gridSize;
    const half = ((size - 1) * TILE_SIZE) / 2;
    const fx = (wx + half) / TILE_SIZE;
    const fz = (wz + half) / TILE_SIZE;

    const ix = Math.max(0, Math.min(size - 1, Math.round(fx)));
    const iz = Math.max(0, Math.min(size - 1, Math.round(fz)));
    const t = this.sim.grid[iz][ix];
    return t.waterDepth;
  }

  private updateWaterSurface(time: number): void {
    if (!this.sim || !this.waterGeo) return;
    const size = this.sim.level.gridSize;
    const grid = this.sim.grid;
    const half = ((size - 1) * TILE_SIZE) / 2;

    const posAttr = this.waterGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = this.waterGeo.attributes.color as THREE.BufferAttribute;

    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wz = posAttr.getZ(i);
      const gx = THREE.MathUtils.clamp(Math.round((wx + half) / TILE_SIZE), 0, size - 1);
      const gz = THREE.MathUtils.clamp(Math.round((wz + half) / TILE_SIZE), 0, size - 1);
      const t = grid[gz][gx];

      const d = t.waterDepth;
      if (d <= 0.015 || t.kind === 'building' || t.kind === 'house') {
        // Tuck below terrain cleanly when dry
        posAttr.setY(i, t.elevation - 0.16);
      } else {
        const wave = Math.sin(wx * 1.4 + time * 3.1) * Math.cos(wz * 1.3 + time * 2.5) * 0.022;
        posAttr.setY(i, t.elevation + d * 0.92 + 0.02 + wave);
      }

      // Color gradient from clear sky-blue shallow puddle to deep teal floodwater
      const norm = THREE.MathUtils.clamp(d / 0.42, 0, 1);
      if (norm < 0.45) {
        _colorTmp.lerpColors(_colorShallow, _colorMid, norm / 0.45);
      } else {
        _colorTmp.lerpColors(_colorMid, _colorDeep, (norm - 0.45) / 0.55);
      }
      colAttr.setXYZ(i, _colorTmp.r, _colorTmp.g, _colorTmp.b);
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    this.waterGeo.computeVertexNormals();

    if (this.waterMat?.bumpMap) {
      this.waterMat.bumpMap.offset.x = (time * 0.08) % 1;
      this.waterMat.bumpMap.offset.y = (time * 0.05) % 1;
    }
  }

  private spawnSplash(x: number, y: number, z: number, count = 2): void {
    let spawned = 0;
    for (let i = 0; i < this.splashMax && spawned < count; i++) {
      const p = this.splashPool[i];
      if (p.life <= 0) {
        p.x = x + (Math.random() - 0.5) * 0.45;
        p.y = y + 0.08;
        p.z = z + (Math.random() - 0.5) * 0.45;
        p.vx = (Math.random() - 0.5) * 1.4;
        p.vy = 1.6 + Math.random() * 1.4;
        p.vz = (Math.random() - 0.5) * 1.4;
        p.life = 0.42 + Math.random() * 0.25;
        spawned++;
      }
    }
  }

  private updateParticles(dt: number): void {
    const surgeBoost = this.sim?.rainSurge ? 1.55 : 1.0;
    const speedY = 24 * surgeBoost;
    const pos = this.rainPositions;

    for (let i = 0; i < this.rainCount; i++) {
      const idx = i * 6;
      pos[idx] -= 3.2 * dt * surgeBoost;
      pos[idx + 1] -= speedY * dt;
      pos[idx + 2] += 1.4 * dt * surgeBoost;
      if (pos[idx + 1] < 0) {
        const nx = (Math.random() - 0.5) * 68;
        const ny = 24 + Math.random() * 12;
        const nz = (Math.random() - 0.5) * 68;
        pos[idx] = nx;
        pos[idx + 1] = ny;
        pos[idx + 2] = nz;
      }
      pos[idx + 3] = pos[idx] - 0.22 * surgeBoost;
      pos[idx + 4] = pos[idx + 1] - (1.35 * surgeBoost);
      pos[idx + 5] = pos[idx + 2] + 0.12;
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;

    // Update splash droplets
    for (let i = 0; i < this.splashMax; i++) {
      const p = this.splashPool[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 7.8 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        this.splashPositions[i * 3] = p.x;
        this.splashPositions[i * 3 + 1] = p.life > 0 ? p.y : -10;
        this.splashPositions[i * 3 + 2] = p.z;
      } else {
        this.splashPositions[i * 3 + 1] = -10;
      }
    }
    this.splashPoints.geometry.attributes.position.needsUpdate = true;
  }

  private updateCars(dt: number): void {
    if (!this.sim) return;
    const size = this.sim.level.gridSize;
    const mapSpan = size * TILE_SIZE;
    const halfSpan = mapSpan / 2;

    this.cars.forEach((car) => {
      const r = car.route;
      let wx = 0;
      let wz = 0;
      if (r.axis === 'x') {
        wx = car.progress;
        wz = this.gridToWorld(0, r.fixedIndex, size).wz + r.laneOffset;
        car.mesh.rotation.y = r.direction === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        wx = this.gridToWorld(r.fixedIndex, 0, size).wx + r.laneOffset;
        wz = car.progress;
        car.mesh.rotation.y = r.direction === 1 ? 0 : Math.PI;
      }

      const depth = this.sampleWaterDepth(wx, wz);
      // Cars slow down in floodwater and stall gently if depth > 30 cm
      const targetSpeed = depth > 0.3 ? 0.45 : depth > 0.14 ? car.baseSpeed * 0.45 : car.baseSpeed;
      car.speed = THREE.MathUtils.damp(car.speed, targetSpeed, 3.5, dt);
      car.progress += r.direction * car.speed * dt;
      if (car.progress > halfSpan + 1.5) car.progress = -halfSpan - 1.5;
      if (car.progress < -halfSpan - 1.5) car.progress = halfSpan + 1.5;

      const { gx, gz } = this.worldToGrid(wx, wz, size);
      const safeGx = THREE.MathUtils.clamp(gx, 0, size - 1);
      const safeGz = THREE.MathUtils.clamp(gz, 0, size - 1);
      const roadElev = this.sim!.grid[safeGz][safeGx].elevation;
      car.mesh.position.set(wx, roadElev + 0.01, wz);

      // Kick up water splashes when driving through flooded puddles
      if (depth > 0.09 && car.speed > 0.8) {
        car.splashTimer -= dt;
        if (car.splashTimer <= 0) {
          this.spawnSplash(wx, roadElev + depth * 0.7, wz, 2);
          car.splashTimer = 0.14;
        }
      }
    });
  }

  private scheduleNext(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.08);
    this.lastTime = now;
    this.elapsed += dt;

    // Gentle orbit motion on title screen
    if (!this.isPlaying && this.sim && !this.camTargetPos) {
      const span = this.sim.level.gridSize * TILE_SIZE;
      const a = this.elapsed * 0.14;
      this.camera.position.set(Math.cos(a) * span * 0.85, span * 0.56, Math.sin(a) * span * 0.85);
      this.camera.lookAt(0, 0.5, 0);
    } else if (this.camTargetPos && this.camTargetLook) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camTargetPos.x, 5.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camTargetPos.y, 5.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camTargetPos.z, 5.5, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camTargetLook.x, 5.5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camTargetLook.y, 5.5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camTargetLook.z, 5.5, dt);
      this.controls.update();
      if (this.camera.position.distanceTo(this.camTargetPos) < 0.15) {
        this.camTargetPos = null;
        this.camTargetLook = null;
      }
    } else {
      this.controls.update();
    }

    // Step flood simulation when playing
    if (this.sim && this.isPlaying && !this.sim.ended) {
      const events = stepSimulation(this.sim, dt);
      this.audio.setRainIntensity(this.sim.rainSurge);
      events.forEach((ev) => {
        if (ev.type === 'flood_cleared') this.audio.playMilestone();
        if (ev.type === 'win') {
          this.audio.playWin();
          this.isPlaying = false;
          this.callbacks.onLevelEnd(buildLevelRecord(this.sim!));
        }
        if (ev.type === 'lose') {
          this.audio.playLose();
          this.isPlaying = false;
          this.callbacks.onLevelEnd(buildLevelRecord(this.sim!));
        }
        this.callbacks.onEvent(ev);
      });
    }

    // Subtle lightning flash on heavy storm levels (4 & 5)
    if (this.sim?.level.lightning) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 7 + Math.random() * 9;
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
        this.hemiLight.intensity = 0.85 + this.lightningFlash * 1.4;
      } else {
        this.hemiLight.intensity = 0.85;
      }
    } else {
      this.hemiLight.intensity = 0.85;
    }

    // Update animated engineering structures
    if (this.sim) {
      this.structureHandles.forEach((handle, key) => {
        const [gxStr, gzStr] = key.split(',');
        const gx = Number(gxStr);
        const gz = Number(gzStr);
        const t = this.sim!.grid[gz]?.[gx];
        handle.update(this.elapsed, dt, t ? t.storedWater : 0);
        if (handle.type === 'water_pump' && t && Math.random() < 0.28) {
          const { wx, wz } = this.gridToWorld(gx, gz, this.sim!.level.gridSize);
          this.spawnSplash(wx + 1.25, t.elevation + 0.55, wz + 0.72, 1);
        }
      });
    }

    this.updateWaterSurface(this.elapsed);
    this.updateParticles(dt);
    this.updateCars(dt);

    this.renderer.render(this.scene, this.camera);

    // Push HUD snapshot ~8 Hz so React never churns every frame
    if (now - this.lastHudPush > 120) {
      this.pushHud(false);
      this.lastHudPush = now;
    }

    this.scheduleNext();
  }

  private pushHud(force: boolean): void {
    if (!this.sim) return;
    let hoveredInfo: HudSnapshot['hoveredTileInfo'] = null;
    if (this.lastHoverTile && this.isPlaying) {
      const { x, z } = this.lastHoverTile;
      const size = this.sim.level.gridSize;
      if (x >= 0 && z >= 0 && x < size && z < size) {
        const t = this.sim.grid[z][x];
        let canPlace = false;
        let reason = 'โหมดสำรวจพื้นที่';
        if (this.activeTool === 'demolish') {
          canPlace = Boolean(t.structure);
          reason = t.structure ? 'คลิกเพื่อรื้อถอน (คืนงบ 75%)' : 'ไม่มีสิ่งก่อสร้าง';
        } else if (this.activeTool !== 'inspect') {
          const res = canPlaceStructure(this.sim, x, z, this.activeTool);
          canPlace = res.ok;
          reason = res.reason;
        }
        hoveredInfo = {
          x,
          z,
          kind: t.kind,
          waterCm: Math.round(t.waterDepth * 100 * 10) / 10,
          structure: t.structure,
          canPlace,
          reason,
        };
      }
    }

    const snap: HudSnapshot = {
      phase: this.sim.ended ? (this.sim.won ? 'won' : 'lost') : this.isPlaying ? 'playing' : 'start',
      levelId: this.sim.level.id,
      timeLeft: this.sim.timeLeft,
      timeLimit: this.sim.level.timeLimit,
      budget: this.sim.budget,
      budgetTotal: this.sim.budgetTotal,
      score: this.sim.score,
      avgRoadCm: Math.round(this.sim.avgRoadCm * 10) / 10,
      maxRoadCm: Math.round(this.sim.maxRoadCm * 10) / 10,
      targetAvgCm: this.sim.level.targetAvgCm,
      targetMaxCm: this.sim.level.targetMaxCm,
      floodedRoadTiles: this.sim.floodedRoadTiles,
      totalRoadTiles: this.sim.totalRoadTiles,
      holdProgress: Math.min(1, this.sim.holdTimer / Math.max(0.1, this.sim.level.holdSeconds)),
      structuresBuilt: this.sim.structuresBuilt,
      floodClearCount: this.sim.floodClearCount,
      rainSurge: this.sim.rainSurge,
      drainEfficiency: Math.round(this.sim.drainEfficiency),
      hoveredTileInfo: hoveredInfo,
    };
    if (force) this.lastHudPush = performance.now();
    this.callbacks.onHudUpdate(snap);
  }

  private getTileFromPointer(clientX: number, clientY: number): { x: number; z: number } | null {
    if (!this.sim) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, _vec3A);
    if (!hit) return null;
    const { gx, gz } = this.worldToGrid(hit.x, hit.z, this.sim.level.gridSize);
    if (gx < 0 || gz < 0 || gx >= this.sim.level.gridSize || gz >= this.sim.level.gridSize) {
      return null;
    }
    return { x: gx, z: gz };
  }

  private onPointerMove(e: PointerEvent): void {
    const now = performance.now();
    if (now - this.lastMoveTime < 30) return;
    this.lastMoveTime = now;
    this.lastHoverTile = this.getTileFromPointer(e.clientX, e.clientY);
    this.updateCursorAppearance();
  }

  private onPointerDown(e: PointerEvent): void {
    this.audio.unlock();
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.sim || !this.isPlaying || this.sim.ended) return;
    const moveDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    // Ignore drag-to-orbit gestures
    if (moveDist > 6) return;

    const tileCoords = this.getTileFromPointer(e.clientX, e.clientY);
    if (!tileCoords) return;
    const { x, z } = tileCoords;

    // Right-click or Demolish mode removes structure
    if (e.button === 2 || this.activeTool === 'demolish') {
      const ev = demolishStructure(this.sim, x, z);
      if (ev.type === 'demolish') {
        const key = `${x},${z}`;
        const handle = this.structureHandles.get(key);
        if (handle) {
          this.structuresGroup.remove(handle.group);
          this.structureHandles.delete(key);
        }
        this.audio.playDemolish();
      } else {
        this.audio.playError();
      }
      this.callbacks.onEvent(ev);
      this.updateCursorAppearance();
      this.pushHud(true);
      return;
    }

    if (this.activeTool === 'inspect' || e.button !== 0) return;

    const ev = placeStructure(this.sim, x, z, this.activeTool);
    if (ev.type === 'build') {
      const t = this.sim.grid[z][x];
      const handle = createStructureModel(this.activeTool, this.textures);
      const { wx, wz } = this.gridToWorld(x, z, this.sim.level.gridSize);
      handle.group.position.set(wx, t.elevation, wz);
      this.structuresGroup.add(handle.group);
      this.structureHandles.set(`${x},${z}`, handle);
      this.spawnSplash(wx, t.elevation + 0.15, wz, 8);
      this.audio.playBuild();
    } else {
      this.audio.playError();
    }
    this.callbacks.onEvent(ev);
    this.updateCursorAppearance();
    this.pushHud(true);
  }

  private onResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.handlePointerMoveBound);
    canvas.removeEventListener('pointerdown', this.handlePointerDownBound);
    canvas.removeEventListener('pointerup', this.handlePointerUpBound);
    canvas.removeEventListener('contextmenu', this.handleContextMenuBound);
    canvas.removeEventListener('webglcontextlost', this.handleContextLostBound);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.clearGroup(this.levelGroup);
    this.clearGroup(this.structuresGroup);
    this.clearGroup(this.carsGroup);
    this.clearGroup(this.envGroup);

    this.textures.dispose();
    this.audio.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
    void _vec3B;
  }
}
