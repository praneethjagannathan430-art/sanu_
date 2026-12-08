import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import type {
  CherryBehavior,
  InteractableInfo,
  SaniaAction,
  SaniaExpression,
  StoryNote,
  WorldId,
} from '../types/world';
import { useWorldStore } from '../state/useWorldStore';
import { WorldAudioEngine } from './audio';
import { createCherryCat, updateCherryRig, type CherryRig } from './cherryModel';
import { CollectiblesVisualManager } from './collectiblesVisuals';
import {
  checkCollectiblePickups,
  computeParabolicArc,
  getWorldCollectionProgress,
} from './gameplay';
import {
  computeMovementVector,
  computeResponsiveFov,
  decideNextCherryBehavior,
  findNearestInteractable,
  resolveGroundTapTarget,
  resolvePlayerMovement,
  WORLD_META,
} from './physics';
import { hasUnlockedAllTreasuresGift } from './wishes';
import { createProceduralTextures, type TextureLibrary } from './textures';
import { createTravelerAvatar, updateTravelerRig, type TravelerRig } from './travelerModel';
import { buildBedroomWorld } from './worlds/bedroom';
import { buildGardenWorld } from './worlds/garden';
import { buildCottageWorld } from './worlds/cottage';
import { buildBirthdayWorld } from './worlds/birthday';
import type { BuiltWorld } from './worlds/types';

// Pre-allocated scratch math helpers (zero per-frame GC)
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _cherryLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class WorldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TextureLibrary;
  private audio = new WorldAudioEngine();
  private cherry: CherryRig;
  private traveler: TravelerRig;
  private collectibles = new CollectiblesVisualManager();
  private currentBuiltWorld: BuiltWorld | null = null;
  private currentWorldId: WorldId = 'bedroom';
  private isSoftwareGl: boolean;

  private raycaster = new THREE.Raycaster();
  private keysPressed = new Set<string>();
  private joystickInput = { x: 0, y: 0 };

  private playerPos = { x: 0.6, z: 2.3 };
  private playerYaw = 0;
  private cameraYaw = 0.28;
  private cameraPitch = 0.26;
  private cameraDist = 4.2;

  private introBlend = 0; // 0 = title window frame, 1 = full gameplay follow
  private expressionTimer = 0;
  private reactionCameraTimer = 0;
  private saniaAction: SaniaAction = 'idle';
  private saniaActionTimer = 0;
  private saniaActionDuration = 1;
  private saniaActionNext: (() => void) | null = null;
  private pendingInteraction: {
    interactId: string;
    targetX: number;
    targetZ: number;
    stopRadius: number;
  } | null = null;
  private cherryBehavior: CherryBehavior = 'sleeping';
  private cherryPos = { x: -1.45, y: 0, z: -2.55 };
  private cherryYaw = 0.5;
  private cherryTarget = { x: -1.45, z: -2.55 };
  private cherryTimer = 6;
  private cherryRestingOnBed = false;
  private cherryJump: {
    sx: number;
    sy: number;
    sz: number;
    ex: number;
    ey: number;
    ez: number;
    t: number;
    dur: number;
    onLand?: () => void;
  } | null = null;
  private cherryArriveCallback: (() => void) | null = null;
  private cherryMunchTimer = 0;
  private cherryCelebrateTimer = 0;

  // Interactive 3D feedback rings, tossed red yarn ball toy & footstep puffs
  private walkRing: THREE.Mesh;
  private walkRingTimer = 0;
  private interactRing: THREE.Mesh;
  private yarnBallGroup: THREE.Group;
  private yarnBallState: {
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
  } = { active: false, x: 0, y: 0.14, z: 0, vx: 0, vy: 0, vz: 0, life: 0 };
  private footPuffMeshes: { mesh: THREE.Mesh; life: number; vx: number; vz: number }[] = [];
  private footPuffSpawnAccum = 0;

  private isPointerDown = false;
  private pointerStart = { x: 0, y: 0 };
  private pointerLast = { x: 0, y: 0 };
  private pointerMoved = false;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudThrottleTimer = 0;
  private noteTimer: number | null = null;
  private wishTimeoutId: number | null = null;
  private fireworksTimeoutId: number | null = null;
  private giftTimeoutId: number | null = null;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    const store = useWorldStore.getState();
    store.setLoadingProgress(25);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      store.setWebglError('WebGL graphics could not be initialized on this browser.');
      throw new Error('WebGL unavailable');
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const initialAspect = width / Math.max(1, height);
    this.camera = new THREE.PerspectiveCamera(
      computeResponsiveFov(initialAspect, 50),
      initialAspect,
      0.1,
      140,
    );

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.09,
        0.3,
        0.96,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // Subtle RoomEnvironment IBL reflections (low intensity so walls/grass stay cozy matte)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.22;
    pmrem.dispose();

    store.setLoadingProgress(55);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.cherry = createCherryCat(this.textures.contactShadow);
    this.traveler = createTravelerAvatar(this.textures.contactShadow);

    // 3D Walk-To Ripple Ring
    this.walkRing = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.3, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffdf9e,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.walkRing.rotation.x = -Math.PI / 2;
    this.walkRing.position.y = 0.032;
    this.walkRing.visible = false;

    // 3D Active Interactable Target Ring
    this.interactRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.56, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf3c38d,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.interactRing.rotation.x = -Math.PI / 2;
    this.interactRing.position.y = 0.035;
    this.interactRing.visible = false;

    // Interactive Red Yarn Ball Toy for Cherry
    this.yarnBallGroup = new THREE.Group();
    const yarnMat = new THREE.MeshStandardMaterial({ color: 0xe36b66, roughness: 0.78 });
    const yarnCore = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), yarnMat);
    const yarnWrap1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.128, 0.015, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xf6a69c, roughness: 0.75 }),
    );
    const yarnWrap2 = yarnWrap1.clone();
    yarnWrap2.rotation.y = Math.PI / 2;
    yarnWrap2.rotation.x = 0.45;
    this.yarnBallGroup.add(yarnCore, yarnWrap1, yarnWrap2);
    this.yarnBallGroup.visible = false;

    // Pooled subtle footstep dust puffs
    const puffGeo = new THREE.SphereGeometry(0.05, 6, 6);
    const puffMat = new THREE.MeshBasicMaterial({
      color: 0xf5eadc,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(puffGeo, puffMat.clone());
      m.visible = false;
      this.scene.add(m);
      this.footPuffMeshes.push({ mesh: m, life: 0, vx: 0, vz: 0 });
    }

    this.scene.add(
      this.cherry.root,
      this.traveler.root,
      this.collectibles.group,
      this.walkRing,
      this.interactRing,
      this.yarnBallGroup,
    );

    store.setLoadingProgress(80);
    this.loadWorldSync('bedroom');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    store.setLoadingProgress(100);

    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Check ?autostart=1
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startExperience(true);
    }

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private unbindEvents(): void {
    const canvas = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    useWorldStore.getState().setWebglError('Graphics context paused. Attempting recovery...');
  };

  private onContextRestored = () => {
    useWorldStore.getState().setWebglError(null);
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);
    this.camera.fov = computeResponsiveFov(aspect, 50);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
      this.bloomPass?.resolution.set(width, height);
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private onBlur = () => {
    this.keysPressed.clear();
    this.isPointerDown = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keysPressed.clear();
      this.isPointerDown = false;
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const state = useWorldStore.getState();

    // Discreet creator-only shortcut (Ctrl+Shift+M) to inspect wishes on creator device
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyM') {
      e.preventDefault();
      this.keysPressed.clear();
      state.setCreatorWishesOpen(!state.creatorWishesOpen);
      return;
    }

    // Never intercept typing inside text fields/textareas
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      if (e.code === 'Escape') {
        this.keysPressed.clear();
        if (state.creatorWishesOpen) state.setCreatorWishesOpen(false);
        else if (state.wishModalOpen) state.setWishModalOpen(false);
      }
      return;
    }

    if (state.creatorWishesOpen || state.wishModalOpen || state.giftModalOpen) {
      if (e.code === 'Escape') {
        this.keysPressed.clear();
        if (state.creatorWishesOpen) state.setCreatorWishesOpen(false);
        else if (state.wishModalOpen) state.setWishModalOpen(false);
        else if (state.giftModalOpen) state.setGiftModalOpen(false);
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (state.mode === 'playing') {
        if (state.birthdayLetterOpen) {
          state.setBirthdayLetterOpen(false);
          return;
        }
        if (state.windowFocused) {
          state.setWindowFocused(false);
          this.audio.setWorld(this.currentWorldId, false);
          return;
        }
        if (state.sittingOnBench) {
          state.setSittingOnBench(false);
          return;
        }
        this.keysPressed.clear();
        state.setMode('paused');
        document.body.dataset.state = 'paused';
      } else if (state.mode === 'paused') {
        state.setMode('playing');
        document.body.dataset.state = 'playing';
      }
      return;
    }

    if (state.mode !== 'playing') return;

    this.keysPressed.add(e.code);

    if (e.code === 'KeyE') {
      this.triggerPrimaryInteraction();
    } else if (e.code === 'KeyC') {
      this.callCherry();
    } else if (e.code === 'KeyT') {
      this.tossYarnBall();
    } else if (e.code === 'KeyF') {
      this.inspectSaniaReaction('shocked');
    } else if (e.code === 'KeyH') {
      state.toggleHudCollapsed();
    } else if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (e.code === 'Digit1') {
      this.transitionToWorld('bedroom');
    } else if (e.code === 'Digit2') {
      this.transitionToWorld('garden');
    } else if (e.code === 'Digit3') {
      this.transitionToWorld('cottage');
    } else if (e.code === 'Digit4') {
      this.transitionToWorld('birthday');
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    const state = useWorldStore.getState();
    if (
      state.mode !== 'playing' ||
      state.wishModalOpen ||
      state.giftModalOpen ||
      state.creatorWishesOpen ||
      state.birthdayLetterOpen
    ) {
      return;
    }
    this.isPointerDown = true;
    this.pointerMoved = false;
    this.pointerStart = { x: e.clientX, y: e.clientY };
    this.pointerLast = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isPointerDown) return;
    const dx = e.clientX - this.pointerLast.x;
    const dy = e.clientY - this.pointerLast.y;
    if (
      Math.hypot(e.clientX - this.pointerStart.x, e.clientY - this.pointerStart.y) > 6
    ) {
      this.pointerMoved = true;
      this.reactionCameraTimer = 0;
    }
    this.cameraYaw -= dx * 0.0055;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.004, 0.08, 0.72);
    this.pointerLast = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;
    if (!this.pointerMoved && useWorldStore.getState().mode === 'playing') {
      this.handleCanvasTap(e.clientX, e.clientY);
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (useWorldStore.getState().mode !== 'playing') return;
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + e.deltaY * 0.0025, 2.4, 7.2);
  };

  private handleCanvasTap(clientX: number, clientY: number): void {
    if (!this.currentBuiltWorld) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_ndc, this.camera);
    const targets = [...this.currentBuiltWorld.clickTargets, this.cherry.hitProxy];
    const hits = this.raycaster.intersectObjects(targets, false);

    if (hits.length > 0) {
      const interactId = hits[0].object.userData?.interactId as string | undefined;
      if (interactId) {
        this.executeInteraction(interactId);
        return;
      }
    }

    // Tap anywhere on walkable ground to walk smoothly there with a golden ring cue
    const walkable = this.currentBuiltWorld.walkableMeshes;
    if (walkable && walkable.length > 0) {
      const groundHits = this.raycaster.intersectObjects(walkable, false);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        const resolved = resolveGroundTapTarget(
          { x: pt.x, z: pt.z },
          this.currentBuiltWorld.bounds,
          0.4,
          this.currentBuiltWorld.boxes,
          this.currentBuiltWorld.circles,
        );
        const store = useWorldStore.getState();
        if (store.sittingOnBench) store.setSittingOnBench(false);
        if (store.windowFocused) {
          store.setWindowFocused(false);
          this.audio.setWorld(this.currentWorldId, false);
        }
        this.pendingInteraction = {
          interactId: '__walk__',
          targetX: resolved.x,
          targetZ: resolved.z,
          stopRadius: 0.22,
        };
        this.walkRing.position.set(resolved.x, 0.032, resolved.z);
        this.walkRing.visible = true;
        this.walkRingTimer = 0.85;
      }
    }
  }

  public startExperience(instant = false): void {
    const store = useWorldStore.getState();
    this.audio.unlock();
    this.audio.setWorld(this.currentWorldId, false);
    store.setMode('playing');
    document.body.dataset.state = 'playing';

    if (instant) {
      this.introBlend = 1;
      this.updateCamera(1.0);
    } else {
      const anim = { t: this.introBlend };
      gsap.to(anim, {
        t: 1,
        duration: 2.2,
        ease: 'power2.inOut',
        onUpdate: () => {
          this.introBlend = anim.t;
        },
        onComplete: () => {
          const isMobile = window.innerWidth < 640;
          this.presentNote({
            id: 'welcome',
            title: 'The Rainy Bedroom',
            body: isMobile
              ? 'Cherry is curled up near the rainy window. Use the thumb stick or tap the floor to walk, and tap Cherry to say hello.'
              : 'Cherry is curled up near the rainy window. Walk around with WASD / Arrows or click the floor, and click Cherry to say hello.',
          });
        },
      });
    }
  }

  public restartExperience(): void {
    const store = useWorldStore.getState();
    store.resetExperience();
    document.body.dataset.state = 'title';
    this.introBlend = 0;
    this.loadWorldSync('bedroom');
  }

  public transitionToWorld(nextWorld: WorldId): void {
    if (nextWorld === this.currentWorldId) return;
    const store = useWorldStore.getState();
    if (store.transitioning) return;

    this.audio.unlock();
    this.audio.playSoftChime();
    store.setTransitionState(true, 0);

    const fade = { val: 0 };
    gsap.to(fade, {
      val: 1,
      duration: 0.55,
      ease: 'power2.inOut',
      onUpdate: () => {
        useWorldStore.getState().setTransitionState(true, fade.val);
      },
      onComplete: () => {
        this.loadWorldSync(nextWorld);
        this.audio.setWorld(nextWorld, false);
        gsap.to(fade, {
          val: 0,
          duration: 0.65,
          ease: 'power2.out',
          onUpdate: () => {
            useWorldStore.getState().setTransitionState(true, fade.val);
          },
          onComplete: () => {
            useWorldStore.getState().setTransitionState(false, 0);
            if (nextWorld === 'birthday') {
              this.presentNote({
                id: 'birthday_enter',
                title: 'January 16, 2027',
                body: 'Cherry trots excitedly toward the birthday table. Click the birthday cake when you are ready.',
              });
            }
          },
        });
      },
    });
  }

  private loadWorldSync(worldId: WorldId): void {
    if (this.currentBuiltWorld) {
      this.scene.remove(this.currentBuiltWorld.group);
      this.currentBuiltWorld.dispose();
      this.currentBuiltWorld = null;
    }

    let built: BuiltWorld;
    switch (worldId) {
      case 'bedroom':
        built = buildBedroomWorld(this.textures, this.isSoftwareGl);
        break;
      case 'garden':
        built = buildGardenWorld(this.textures, this.isSoftwareGl);
        break;
      case 'cottage':
        built = buildCottageWorld(this.textures, this.isSoftwareGl);
        break;
      case 'birthday':
        built = buildBirthdayWorld(this.textures, this.isSoftwareGl);
        break;
    }

    this.currentWorldId = worldId;
    this.currentBuiltWorld = built;
    this.scene.add(built.group);
    this.scene.background = built.background;
    this.scene.fog = built.fog;

    const meta = WORLD_META[worldId];
    this.playerPos = { x: meta.spawn.x, z: meta.spawn.z };
    this.playerYaw = meta.spawn.yaw;
    this.cameraYaw = worldId === 'bedroom' ? 0.25 : 0;
    this.cameraPitch = worldId === 'garden' || worldId === 'birthday' ? 0.19 : 0.16;
    this.cameraDist = worldId === 'garden' || worldId === 'birthday' ? 4.5 : 3.55;

    if (this.wishTimeoutId !== null) {
      clearTimeout(this.wishTimeoutId);
      this.wishTimeoutId = null;
    }
    if (this.fireworksTimeoutId !== null) {
      clearTimeout(this.fireworksTimeoutId);
      this.fireworksTimeoutId = null;
    }
    if (this.giftTimeoutId !== null) {
      clearTimeout(this.giftTimeoutId);
      this.giftTimeoutId = null;
    }

    this.pendingInteraction = null;
    this.saniaAction = 'idle';
    this.saniaActionTimer = 0;
    this.saniaActionDuration = 1;
    this.saniaActionNext = null;
    this.cherryJump = null;
    this.cherryArriveCallback = null;
    this.cherryMunchTimer = 0;
    this.cherryCelebrateTimer = 0;
    this.walkRing.visible = false;
    this.walkRingTimer = 0;
    this.interactRing.visible = false;
    this.yarnBallState.active = false;
    this.yarnBallGroup.visible = false;
    this.footPuffMeshes.forEach((p) => {
      p.life = 0;
      p.mesh.visible = false;
    });

    this.cherryPos = { x: meta.cherrySpawn.x, y: 0, z: meta.cherrySpawn.z };
    this.cherryTarget = { x: meta.cherrySpawn.x, z: meta.cherrySpawn.z };
    this.cherryBehavior = meta.cherrySpawn.behavior;
    this.cherryRestingOnBed = false;
    this.cherryTimer = 4.5;

    this.traveler.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.traveler.root.rotation.y = this.playerYaw;
    this.cherry.root.position.set(this.cherryPos.x, 0, this.cherryPos.z);

    const store = useWorldStore.getState();
    store.setCurrentWorld(worldId);
    store.setCherryBehavior(this.cherryBehavior);
    store.setSaniaExpression('calm');
    this.expressionTimer = 0;
    this.reactionCameraTimer = 0;

    this.collectibles.rebuildForWorld(worldId, new Set(store.collectedIds), this.textures.glowOrb);

    if (worldId === 'birthday') {
      store.setBirthdayCakeStage('unlit');
      store.setBirthdayLetterOpen(false);
      // Cherry walks up to the birthday table
      this.cherryBehavior = 'walking';
      this.cherryTarget = { x: 1.35, z: 1.05 };
      this.cherryTimer = 4.5;
      store.setCherryBehavior('walking');
    }

    // Snap camera, interaction hint, and draw immediately so transitions never lag behind React state
    const initialNearest = findNearestInteractable(this.playerPos, built.interactables);
    store.setNearbyInteractable(initialNearest);
    this.updateCamera(1.0);
    this.renderer.render(this.scene, this.camera);
  }

  private playSaniaAction(
    action: SaniaAction,
    duration: number,
    onComplete?: () => void,
  ): void {
    this.saniaAction = action;
    this.saniaActionTimer = duration;
    this.saniaActionDuration = Math.max(0.01, duration);
    this.saniaActionNext = onComplete ?? null;
  }

  private faceTarget(tx: number, tz: number): void {
    const dx = tx - this.playerPos.x;
    const dz = tz - this.playerPos.z;
    if (Math.hypot(dx, dz) > 0.05) {
      this.playerYaw = Math.atan2(dx, dz);
    }
  }

  public triggerSaniaReaction(
    expression: SaniaExpression,
    duration = 3.2,
    frameFace = false,
  ): void {
    useWorldStore.getState().setSaniaExpression(expression);
    this.expressionTimer = duration;
    if (frameFace) {
      this.reactionCameraTimer = Math.min(duration, 3.2);
    }
  }

  public inspectSaniaReaction(expression: SaniaExpression = 'shocked'): void {
    this.audio.unlock();
    this.audio.playSurpriseSparkle();
    this.triggerSaniaReaction(expression, 3.6, true);
    this.playSaniaAction('gasp', 1.65, () => {
      this.playSaniaAction('cheer', 1.85);
    });
    this.cherryCelebrateTimer = Math.max(this.cherryCelebrateTimer, 1.2);
    this.presentNote({
      id: 'sania_amazed',
      title: 'Pure Wonder',
      body: 'Sania gasps with her hands on her cheeks and cheers happily with Cherry right beside her.',
    });
  }

  public callCherry(): void {
    if (!this.currentBuiltWorld) return;
    const store = useWorldStore.getState();
    if (store.mode !== 'playing') return;

    this.audio.unlock();
    this.audio.playMeow();
    this.faceTarget(this.cherryPos.x, this.cherryPos.z);
    this.playSaniaAction('call', 0.95);
    this.triggerSaniaReaction('happy', 2.8, false);

    this.cherryRestingOnBed = false;
    this.cherryJump = null;
    this.cherryPos.y = 0;
    this.cherryBehavior = 'following';
    this.cherryTimer = 5.5;
    store.setCherryBehavior('following');
    this.cherryArriveCallback = () => {
      this.cherryBehavior = 'petted';
      this.cherryTimer = 3.0;
      useWorldStore.getState().setCherryBehavior('petted');
      useWorldStore.getState().addScorePoints(10);
      this.audio.playPurr();
    };
    this.presentNote({
      id: 'call_cherry',
      title: 'Here, Cherry!',
      body: 'Sania waves warmly and Cherry trots straight over to curl up beside her.',
    });
  }

  public tossYarnBall(): void {
    if (!this.currentBuiltWorld) return;
    const store = useWorldStore.getState();
    if (store.mode !== 'playing') return;

    this.audio.unlock();
    this.audio.playSoftChime();
    this.playSaniaAction('toss', 0.65, () => {
      this.playSaniaAction('dance', 1.6);
    });
    this.triggerSaniaReaction('happy', 3.0, false);

    // Toss red yarn ball cleanly onto open floor 2.3m in front of Sania
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    const land = resolveGroundTapTarget(
      { x: this.playerPos.x + fx * 2.35, z: this.playerPos.z + fz * 2.35 },
      this.currentBuiltWorld.bounds,
      0.24,
      this.currentBuiltWorld.boxes,
      this.currentBuiltWorld.circles,
    );
    const startX = this.playerPos.x + fx * 0.35;
    const startZ = this.playerPos.z + fz * 0.35;
    this.yarnBallState = {
      active: true,
      x: startX,
      y: 0.72,
      z: startZ,
      vx: (land.x - startX) / 0.85,
      vy: 2.6,
      vz: (land.z - startZ) / 0.85,
      life: 9.0,
    };
    this.yarnBallGroup.position.set(startX, 0.72, startZ);
    this.yarnBallGroup.visible = true;

    this.cherryRestingOnBed = false;
    this.cherryJump = null;
    this.cherryPos.y = 0;
    this.cherryBehavior = 'chasing';
    this.cherryTarget = { x: land.x, z: land.z };
    this.cherryTimer = 5.0;
    store.setCherryBehavior('chasing');
    this.cherryArriveCallback = () => {
      this.cherryBehavior = 'pouncing';
      this.cherryTimer = 3.2;
      useWorldStore.getState().setCherryBehavior('pouncing');
      useWorldStore.getState().addScorePoints(20);
      this.audio.playMeow();
    };
    this.presentNote({
      id: 'yarn_play',
      title: 'Yarn Ball Play!',
      body: 'Sania tosses a bright red yarn ball and Cherry sprints over to pounce and bat at it!',
    });
  }

  public launchFireworks(): void {
    if (this.currentWorldId !== 'birthday') return;
    const store = useWorldStore.getState();
    this.audio.unlock();
    this.audio.playFireworkPop();
    this.currentBuiltWorld?.onAction?.('fireworks');
    store.setFireworksActive(true);
    store.addScorePoints(40);
    this.cherryCelebrateTimer = 1.6;
    this.triggerSaniaReaction('shocked', 3.8, true);
    this.playSaniaAction('gasp', 1.55, () => {
      this.playSaniaAction('cheer', 1.9);
    });
    this.presentNote({
      id: 'fireworks_show',
      title: 'Sunset Fireworks!',
      body: 'Rockets streak across the evening sky and burst — Sania gasps and cheers in total awe!',
    });
    if (this.fireworksTimeoutId !== null) clearTimeout(this.fireworksTimeoutId);
    this.fireworksTimeoutId = window.setTimeout(() => {
      this.fireworksTimeoutId = null;
      if (!this.disposed) {
        useWorldStore.getState().setFireworksActive(false);
      }
    }, 3400);
  }

  public triggerPrimaryInteraction(): void {
    const store = useWorldStore.getState();
    if (store.windowFocused) {
      store.setWindowFocused(false);
      this.audio.setWorld(this.currentWorldId, false);
      return;
    }
    if (store.sittingOnBench) {
      store.setSittingOnBench(false);
      return;
    }

    // Check proximity to Cherry first if within 1.9m
    const cherryDist = Math.hypot(
      this.playerPos.x - this.cherryPos.x,
      this.playerPos.z - this.cherryPos.z,
    );
    const nearest = store.nearbyInteractable;
    if (cherryDist < 1.85 && (!nearest || cherryDist < Math.hypot(this.playerPos.x - nearest.x, this.playerPos.z - nearest.z))) {
      this.executeInteraction('cherry');
      return;
    }
    if (nearest) {
      this.executeInteraction(nearest.id);
    }
  }

  public executeInteraction(interactId: string, skipWalk = false): void {
    const store = useWorldStore.getState();
    this.audio.unlock();

    // Auto-walk Sania smoothly up to distant clicked objects before triggering choreography
    if (!skipWalk && this.currentBuiltWorld) {
      let walkTarget: { x: number; z: number; radius: number } | null = null;
      if (interactId === 'cherry') {
        walkTarget = { x: this.cherryPos.x, z: this.cherryPos.z, radius: 1.25 };
      } else {
        const info = this.currentBuiltWorld.interactables.find((i) => i.id === interactId);
        const alreadyOpen =
          (interactId === 'window' && store.windowFocused) ||
          (interactId === 'cottage_window' && store.windowFocused) ||
          (interactId === 'bench' && store.sittingOnBench) ||
          (interactId === 'hearth_chair' && store.sittingOnBench);
        if (info && !alreadyOpen) {
          const stopRad =
            interactId === 'cake' ? 2.15 : Math.min(1.8, info.radius);
          walkTarget = { x: info.x, z: info.z, radius: stopRad };
        }
      }

      if (walkTarget) {
        const dist = Math.hypot(this.playerPos.x - walkTarget.x, this.playerPos.z - walkTarget.z);
        if (dist > walkTarget.radius) {
          if (store.sittingOnBench) store.setSittingOnBench(false);
          if (store.windowFocused) {
            store.setWindowFocused(false);
            this.audio.setWorld(this.currentWorldId, false);
          }
          this.pendingInteraction = {
            interactId,
            targetX: walkTarget.x,
            targetZ: walkTarget.z,
            stopRadius: walkTarget.radius,
          };
          return;
        }
      }
    }

    if (interactId === '__walk__') {
      this.walkRing.visible = false;
      return;
    }

    if (interactId === 'cherry') {
      this.faceTarget(this.cherryPos.x, this.cherryPos.z);
      this.cherryRestingOnBed = false;
      this.cherryJump = null;
      this.cherryPos.y = 0;

      if (this.cherryBehavior === 'sleeping') {
        this.cherryBehavior = 'waking';
        this.cherryTimer = 1.6;
        store.setCherryBehavior('waking');
        this.playSaniaAction('pet', 1.4);
        this.audio.playMeow();
        this.presentNote({
          id: 'cherry_wake',
          title: 'Cherry',
          body: 'Cherry blinks slowly, stretches his orange paws, and lets out a soft little meow.',
        });
      } else {
        this.cherryBehavior = 'petted';
        this.cherryTimer = 3.2;
        store.setCherryBehavior('petted');
        store.incrementCherryCuddles();
        store.addScorePoints(15);
        this.triggerSaniaReaction('happy', 2.8, false);
        this.playSaniaAction('pet', 2.6);
        this.audio.playPurr();
        const messages = [
          'Cherry leans into your hand with a warm purr — he always comes to Sania for cuddles.',
          'The sweetest light-orange cat, born October 22 and named Cherry by her dad.',
          'He goes to her mom whenever he wants food, then trots straight back to Sania for cuddles.',
        ];
        this.presentNote({
          id: 'cherry_pet',
          title: 'Sweetest Cherry',
          body: messages[store.cherryCuddles % messages.length],
        });
      }
      return;
    }

    if (interactId === 'window') {
      const nextFocus = !store.windowFocused;
      store.setWindowFocused(nextFocus);
      this.audio.setWorld('bedroom', nextFocus);
      if (nextFocus) {
        this.faceTarget(-1.0, -3.9);
        this.triggerSaniaReaction('impressed', 2.8, false);
        this.presentNote({
          id: 'window_rain',
          title: 'Rainy Afternoon',
          body: 'Quiet raindrops trace down the glass while the trees sway softly outside.',
        });
      }
      return;
    }

    if (interactId === 'bed') {
      const bedTarget = this.currentBuiltWorld?.bedTarget;
      if (bedTarget) {
        this.faceTarget(bedTarget.x, bedTarget.z);
        this.cherryArriveCallback = null;
        this.cherryRestingOnBed = false;
        this.cherryJump = {
          sx: this.cherryPos.x,
          sy: this.cherryPos.y,
          sz: this.cherryPos.z,
          ex: bedTarget.x,
          ey: bedTarget.y,
          ez: bedTarget.z,
          t: 0,
          dur: 0.72,
          onLand: () => {
            this.cherryRestingOnBed = true;
            this.cherryBehavior = 'sleeping';
            this.cherryTimer = 12;
            useWorldStore.getState().setCherryBehavior('sleeping');
            this.audio.playPurr();
          },
        };
        store.addScorePoints(15);
        this.triggerSaniaReaction('happy', 2.6, false);
        this.playSaniaAction('pet', 1.2);
        this.audio.playMeow();
        this.presentNote({
          id: 'bed_nap',
          title: 'Cozy Nap',
          body: 'Cherry leaps gracefully onto the quilt and curls up — right where he loves to sleep beside Sania.',
        });
      }
      return;
    }

    if (interactId === 'books') {
      this.faceTarget(2.55, -2.55);
      this.audio.playSoftChime();
      this.triggerSaniaReaction('happy', 2.2, false);
      this.playSaniaAction('scoop', 0.7);
      this.presentNote({
        id: 'books_note',
        title: 'Little Details',
        body: 'Warm tea, soft rain, quiet daydreaming, and a sleepy orange cat waiting nearby.',
      });
      return;
    }

    if (interactId === 'treat_jar') {
      this.faceTarget(-2.75, -2.55);
      this.playSaniaAction('pour', 0.75, () => {
        this.playSaniaAction('gasp', 2.5);
      });
      this.currentBuiltWorld?.onAction?.('give_treat');
      this.cherryRestingOnBed = false;
      this.cherryJump = null;
      this.cherryPos.y = 0;
      this.cherryBehavior = 'walking';
      this.cherryTarget = { x: -2.35, z: -2.1 };
      this.cherryTimer = 5.0;
      this.cherryArriveCallback = () => {
        this.cherryMunchTimer = 1.5;
        this.cherryCelebrateTimer = 1.4;
      };
      store.setCherryBehavior('walking');
      store.addScorePoints(30);
      this.audio.playMeow();
      this.audio.playSurpriseSparkle();
      this.triggerSaniaReaction('impressed', 3.4, true);
      this.presentNote({
        id: 'treat_note',
        title: 'Treat Time!',
        body: 'Golden treats arc into Cherry’s bowl — he munches happily and does a joyful spin!',
      });
      return;
    }

    if (interactId === 'record_player') {
      this.faceTarget(-4.0, -0.4);
      this.playSaniaAction('scoop', 0.65, () => {
        this.playSaniaAction('gasp', 1.6);
      });
      this.currentBuiltWorld?.onAction?.('toggle_record');
      this.audio.playCollectChime();
      store.addScorePoints(20);
      this.triggerSaniaReaction('happy', 2.8, false);
      this.presentNote({
        id: 'record_note',
        title: 'Rainy Vinyl Melody',
        body: 'A gentle warm record spins softly beside the bookshelf while the rain taps on the glass.',
      });
      return;
    }

    if (interactId === 'bench') {
      const sitting = !store.sittingOnBench;
      store.setSittingOnBench(sitting);
      this.audio.playSoftChime();
      if (sitting) {
        this.playerPos = { x: -2.05, z: -1.45 };
        this.playerYaw = 0.52;
        this.cherryBehavior = 'sitting';
        this.cherryTarget = { x: -1.1, z: -1.1 };
        this.cherryTimer = 8;
        store.setCherryBehavior('sitting');
        this.triggerSaniaReaction('happy', 2.5, false);
        this.presentNote({
          id: 'bench_rest',
          title: 'Peaceful Walk',
          body: 'A quiet wooden bench under the sunlight. Cherry sits right beside you in the breeze.',
        });
      }
      return;
    }

    if (interactId === 'flowers') {
      this.faceTarget(2.4, 1.2);
      this.audio.playSoftChime();
      this.triggerSaniaReaction('impressed', 2.6, false);
      this.playSaniaAction('scoop', 0.6, () => {
        this.playSaniaAction('gasp', 1.8);
      });
      this.presentNote({
        id: 'flowers_note',
        title: 'Wildflowers',
        body: 'Wildflowers bloom open as you stroll along the sunny garden path!',
      });
      return;
    }

    if (interactId === 'butterfly') {
      this.faceTarget(1.8, 1.4);
      this.cherryBehavior = 'chasing';
      this.cherryTarget = { x: 1.8, z: 1.4 };
      this.cherryTimer = 4.6;
      store.setCherryBehavior('chasing');
      store.addScorePoints(20);
      this.audio.playMeow();
      this.currentBuiltWorld?.onAction?.('catch_burst', { x: 1.8, z: 1.4 });
      this.triggerSaniaReaction('shocked', 3.2, true);
      this.playSaniaAction('scoop', 0.55, () => {
        this.playSaniaAction('gasp', 2.3);
      });
      this.presentNote({
        id: 'butterfly_chase',
        title: 'Playful Cherry',
        body: 'Cherry spots a sunlit butterfly and bounds across the grass — Sania gasps in delight!',
      });
      return;
    }

    if (interactId === 'hearth_chair') {
      const sitting = !store.sittingOnBench;
      store.setSittingOnBench(sitting);
      this.audio.playPurr();
      if (sitting) {
        this.playerPos = { x: -0.2, z: 0.65 };
        this.playerYaw = -2.35;
        const bedTarget = this.currentBuiltWorld?.bedTarget;
        if (bedTarget) {
          this.cherryRestingOnBed = false;
          this.cherryJump = {
            sx: this.cherryPos.x,
            sy: this.cherryPos.y,
            sz: this.cherryPos.z,
            ex: bedTarget.x,
            ey: bedTarget.y,
            ez: bedTarget.z,
            t: 0,
            dur: 0.65,
            onLand: () => {
              this.cherryBehavior = 'sleeping';
              useWorldStore.getState().setCherryBehavior('sleeping');
            },
          };
        }
        this.presentNote({
          id: 'cottage_hearth',
          title: 'By the Fire',
          body: 'Warm hearth light, soft timber shadows, and Cherry curled up comfortably nearby.',
        });
      }
      return;
    }

    if (interactId === 'cottage_window') {
      const nextFocus = !store.windowFocused;
      store.setWindowFocused(nextFocus);
      this.audio.setWorld('cottage', nextFocus);
      if (nextFocus) {
        this.faceTarget(1.95, -3.9);
        this.presentNote({
          id: 'cottage_view',
          title: 'Misty Hills',
          body: 'Green hills and gentle rain outside the timber window — no hurry, nowhere else to be.',
        });
      }
      return;
    }

    if (interactId === 'shelves') {
      this.faceTarget(4.2, -0.4);
      this.audio.playSoftChime();
      this.playSaniaAction('scoop', 0.65);
      this.presentNote({
        id: 'shelves_note',
        title: 'Comfort & Warmth',
        body: 'Warm tea, comforting food, and cozy afternoons spent daydreaming with Cherry.',
      });
      return;
    }

    if (interactId === 'fireplace') {
      this.faceTarget(-2.35, -3.25);
      this.currentBuiltWorld?.onAction?.('stoke_hearth');
      this.audio.playSurpriseSparkle();
      store.addScorePoints(35);
      this.triggerSaniaReaction('shocked', 3.4, true);
      this.playSaniaAction('pour', 0.5, () => {
        this.playSaniaAction('gasp', 2.8);
      });
      this.presentNote({
        id: 'hearth_spark',
        title: 'Fairy Jars Aglow!',
        body: 'Golden embers rise up the stone chimney and light all the hanging fairy jars across the beams!',
      });
      return;
    }

    if (interactId === 'tea_kettle') {
      this.faceTarget(-1.25, 0.65);
      this.currentBuiltWorld?.onAction?.('brew_tea');
      this.audio.playCollectChime();
      store.addScorePoints(25);
      this.triggerSaniaReaction('impressed', 2.9, false);
      this.playSaniaAction('pour', 0.65, () => {
        this.playSaniaAction('gasp', 2.0);
      });
      this.presentNote({
        id: 'tea_note',
        title: 'Warm Cinnamon Tea',
        body: 'The teapot lifts and pours a fragrant golden cup — a quiet, comforting afternoon.',
      });
      return;
    }

    if (interactId === 'lamp') {
      this.faceTarget(3.85, -3.25);
      this.currentBuiltWorld?.onAction?.('toggle_lamp');
      this.audio.playSoftChime();
      this.playSaniaAction('scoop', 0.6);
      store.addScorePoints(10);
      this.presentNote({
        id: 'lamp_glow',
        title: 'Warm Evening Glow',
        body: 'The standing corner lamp shifts between cozy golden lamplight and dreamy rainy moonlight.',
      });
      return;
    }

    if (interactId === 'pond') {
      this.faceTarget(-3.7, 0.9);
      this.currentBuiltWorld?.onAction?.('ripple_pond');
      this.audio.playCollectChime();
      store.addScorePoints(20);
      this.triggerSaniaReaction('impressed', 2.6, false);
      this.playSaniaAction('scoop', 0.65, () => {
        this.playSaniaAction('gasp', 1.4);
      });
      this.presentNote({
        id: 'pond_ripple',
        title: 'Lily Pond Ripples',
        body: 'Gentle ripples spread across the lily pads as the warm stone lantern reflects on the water.',
      });
      return;
    }

    if (interactId === 'gift_stack') {
      this.faceTarget(-2.15, -1.55);
      this.currentBuiltWorld?.onAction?.('shake_gifts');
      this.audio.playSurpriseSparkle();
      store.addScorePoints(25);
      this.cherryCelebrateTimer = Math.max(this.cherryCelebrateTimer, 1.1);
      this.triggerSaniaReaction('shocked', 3.0, true);
      this.playSaniaAction('gasp', 1.2, () => {
        this.playSaniaAction('dance', 1.6);
      });
      this.presentNote({
        id: 'gift_shake',
        title: 'Birthday Presents!',
        body: 'Ribbons rustle and chime — Cherry hops beside the birthday presents with curious green eyes!',
      });
      return;
    }

    if (interactId === 'fireworks_stand') {
      this.launchFireworks();
      return;
    }

    if (interactId === 'cake') {
      this.faceTarget(0, 0);
      if (store.birthdayCakeStage === 'unlit') {
        this.currentBuiltWorld?.onAction?.('light_candles');
        store.setBirthdayCakeStage('lit');
        store.addScorePoints(30);
        this.audio.playCandleSparkle();
        this.triggerSaniaReaction('impressed', 3.0, true);
        this.playSaniaAction('scoop', 0.5, () => {
          this.playSaniaAction('gasp', 2.4);
        });
      } else if (store.birthdayCakeStage === 'lit') {
        this.openWishModal();
      } else {
        store.setBirthdayLetterOpen(true);
      }
    }
  }

  public openWishModal(): void {
    this.keysPressed.clear();
    this.audio.unlock();
    this.faceTarget(0, 0);
    useWorldStore.getState().setWishModalOpen(true);
  }

  public celebrateGiftReward(): void {
    this.audio.unlock();
    this.audio.playSurpriseSparkle();
    this.cherryCelebrateTimer = 2.0;
    this.triggerSaniaReaction('shocked', 3.6, true);
    this.playSaniaAction('gasp', 1.4, () => {
      this.playSaniaAction('cheer', 1.9);
    });
    this.presentNote({
      id: 'gift_celebrate',
      title: 'Golden Crown & Bell Collar!',
      body: 'Cherry sparkles in his golden star crown and crimson bell collar — all 14 treasures united!',
    });
  }

  public makeBirthdayWish(): void {
    this.audio.unlock();
    this.faceTarget(0, 0);
    if (this.wishTimeoutId !== null) clearTimeout(this.wishTimeoutId);
    if (this.fireworksTimeoutId !== null) clearTimeout(this.fireworksTimeoutId);

    this.presentNote({
      id: 'wish_blowing',
      title: 'Make a Wish...',
      body: 'Sania leans over the glowing candles, closes her eyes, and makes a birthday wish...',
    });

    this.playSaniaAction('blow_wish', 1.05, () => {
      if (this.disposed) return;
      const latest = useWorldStore.getState();
      this.currentBuiltWorld?.onAction?.('make_wish');
      latest.setBirthdayCakeStage('wished');
      latest.setCherryPartyHat(true);
      latest.setFireworksActive(true);
      latest.addScorePoints(100);
      this.cherryCelebrateTimer = 1.9;
      this.audio.playCandleSparkle();
      this.audio.playFireworkPop();
      this.triggerSaniaReaction('shocked', 3.6, true);
      this.playSaniaAction('gasp', 1.5, () => {
        this.playSaniaAction('cheer', 1.85);
      });
      this.presentNote({
        id: 'wish_fireworks',
        title: 'Happy Birthday, Sania!',
        body: 'Fireworks streak across the sunset sky as Cherry pops on a birthday hat and spins with joy!',
      });
      this.wishTimeoutId = window.setTimeout(() => {
        this.wishTimeoutId = null;
        if (!this.disposed) {
          useWorldStore.getState().setFireworksActive(false);
          useWorldStore.getState().setBirthdayLetterOpen(true);
        }
      }, 3400);
    });
  }

  public presentNote(note: StoryNote): void {
    useWorldStore.getState().showNote(note);
    if (this.noteTimer !== null) {
      clearTimeout(this.noteTimer);
    }
    this.noteTimer = window.setTimeout(() => {
      if (!this.disposed) {
        useWorldStore.getState().showNote(null);
      }
    }, 6000);
  }

  public setJoystick(x: number, y: number): void {
    this.joystickInput.x = x;
    this.joystickInput.y = y;
  }

  public toggleMute(): void {
    this.audio.unlock();
    const store = useWorldStore.getState();
    store.toggleMuted();
    this.audio.setMuted(useWorldStore.getState().muted);
  }

  public setVolume(v: number): void {
    this.audio.unlock();
    useWorldStore.getState().setVolume(v);
    this.audio.setVolume(v);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) return;
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    const store = useWorldStore.getState();

    if (store.mode !== 'paused') {
      this.elapsed += dt;
      this.currentBuiltWorld?.update(dt, this.elapsed);
      this.collectibles.update(dt, this.elapsed, this.playerPos);
      this.updateInteractiveProps(dt);

      if (this.expressionTimer > 0) {
        this.expressionTimer -= dt;
        if (this.expressionTimer <= 0 && store.saniaExpression !== 'calm') {
          store.setSaniaExpression('calm');
        }
      }
      if (this.reactionCameraTimer > 0) {
        this.reactionCameraTimer = Math.max(0, this.reactionCameraTimer - dt);
      }
      if (this.saniaActionTimer > 0) {
        this.saniaActionTimer -= dt;
        if (this.saniaActionTimer <= 0) {
          this.saniaAction = 'idle';
          const next = this.saniaActionNext;
          this.saniaActionNext = null;
          next?.();
        }
      }

      if (store.mode === 'playing') {
        this.updatePlayer(dt);
        this.updateCherryAI(dt);
      } else {
        // Title screen: gentle breathing on sleeping Cherry
        updateCherryRig(
          this.cherry,
          'sleeping',
          dt,
          this.elapsed,
          0,
          undefined,
          store.cherryPartyHat,
          { hasGoldenGift: store.giftUnlocked },
        );
      }

      this.updateCamera(dt);
    }

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextFrame();
  }

  private updatePlayer(dt: number): void {
    if (!this.currentBuiltWorld) return;
    const store = useWorldStore.getState();

    let forward = 0;
    let right = 0;

    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) forward += 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) forward -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) right += 1;
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) right -= 1;

    forward += this.joystickInput.y;
    right += this.joystickInput.x;

    const manualMoving = Math.hypot(forward, right) > 0.05;
    if (manualMoving) {
      this.pendingInteraction = null;
      if (this.saniaActionTimer > 0) {
        this.saniaAction = 'idle';
        this.saniaActionTimer = 0;
        this.saniaActionNext = null;
      }
    }

    let autoMoveDir: { x: number; z: number } | null = null;
    if (!manualMoving && this.pendingInteraction) {
      const dx = this.pendingInteraction.targetX - this.playerPos.x;
      const dz = this.pendingInteraction.targetZ - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= this.pendingInteraction.stopRadius) {
        const pendingId = this.pendingInteraction.interactId;
        this.pendingInteraction = null;
        this.executeInteraction(pendingId, true);
      } else {
        autoMoveDir = { x: dx / dist, z: dz / dist };
      }
    }

    const moving = manualMoving || autoMoveDir !== null;

    if (moving) {
      if (manualMoving && this.reactionCameraTimer > 0) this.reactionCameraTimer = 0;
      if (store.sittingOnBench) store.setSittingOnBench(false);
      if (store.windowFocused) {
        store.setWindowFocused(false);
        this.audio.setWorld(this.currentWorldId, false);
      }

      const moveDir = manualMoving
        ? computeMovementVector(forward, right, this.cameraYaw)
        : autoMoveDir!;
      const speed = this.currentWorldId === 'garden' || this.currentWorldId === 'birthday' ? 3.2 : 2.55;
      const nextPos = resolvePlayerMovement(
        this.playerPos,
        { x: moveDir.x * speed * dt, z: moveDir.z * speed * dt },
        0.4,
        this.currentBuiltWorld.bounds,
        this.currentBuiltWorld.boxes,
        this.currentBuiltWorld.circles,
      );
      if (autoMoveDir && Math.hypot(nextPos.x - this.playerPos.x, nextPos.z - this.playerPos.z) < 0.002) {
        // Reached collider edge in front of target -> trigger interaction right away
        const pendingId = this.pendingInteraction?.interactId;
        this.pendingInteraction = null;
        if (pendingId) this.executeInteraction(pendingId, true);
      } else {
        this.playerPos = nextPos;
      }
      this.footPuffSpawnAccum += dt;
      if (this.footPuffSpawnAccum >= 0.22) {
        this.footPuffSpawnAccum = 0;
        const slot = this.footPuffMeshes.find((p) => p.life <= 0);
        if (slot) {
          slot.life = 0.5;
          slot.vx = (Math.random() - 0.5) * 0.22;
          slot.vz = (Math.random() - 0.5) * 0.22;
          slot.mesh.position.set(this.playerPos.x, 0.04, this.playerPos.z);
          slot.mesh.scale.setScalar(0.8);
          slot.mesh.visible = true;
        }
      }
      if (this.currentWorldId === 'garden') {
        this.currentBuiltWorld.onAction?.('bloom_near', this.playerPos);
      }
      const targetYaw = Math.atan2(moveDir.x, moveDir.z);
      // Smooth shortest-angle yaw interpolation
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 10);
    }

    // Determine effective choreographed SaniaAction + actionProgress
    let effectiveAction: SaniaAction = 'idle';
    let actionProgress = 0;
    if (store.sittingOnBench) {
      effectiveAction = 'sit';
    } else if (moving) {
      effectiveAction = 'walk';
    } else if (this.saniaActionTimer > 0) {
      effectiveAction = this.saniaAction;
      actionProgress = 1 - Math.max(0, this.saniaActionTimer / this.saniaActionDuration);
    }

    // Subtle affectionate glance toward Cherry when calm/idle
    let lookYawOffset = 0;
    if (effectiveAction === 'idle') {
      const angToCherry = Math.atan2(
        this.cherryPos.x - this.playerPos.x,
        this.cherryPos.z - this.playerPos.z,
      );
      let rel = angToCherry - this.playerYaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      lookYawOffset = THREE.MathUtils.clamp(rel, -0.45, 0.45);
    }

    // Animate Sania avatar & facial expressions
    this.traveler.root.position.set(
      this.playerPos.x,
      store.sittingOnBench ? -0.14 : 0,
      this.playerPos.z,
    );
    this.traveler.root.rotation.y = this.playerYaw;
    updateTravelerRig(this.traveler, {
      dt,
      elapsed: this.elapsed,
      action: effectiveAction,
      actionProgress,
      expression: store.saniaExpression,
      lookYawOffset,
    });

    // Throttle HUD proximity + collectible pickups to ~10Hz
    this.hudThrottleTimer += dt;
    if (this.hudThrottleTimer >= 0.1) {
      this.hudThrottleTimer = 0;

      const picked = checkCollectiblePickups(
        this.playerPos,
        this.currentWorldId,
        new Set(store.collectedIds),
      );
      if (picked.length > 0) {
        const pickedIds = picked.map((p) => p.id);
        this.collectibles.markCollected(pickedIds);
        store.addCollectedIds(pickedIds, 25);
        this.audio.playCollectChime();
        if (picked[0].kind === 'butterfly') {
          this.currentBuiltWorld.onAction?.('catch_burst', { x: picked[0].x, z: picked[0].z });
        }

        const updatedIds = useWorldStore.getState().collectedIds;
        const worldProg = getWorldCollectionProgress(this.currentWorldId, updatedIds);
        const completedWorld = worldProg.collected === worldProg.total;
        const completedAll = hasUnlockedAllTreasuresGift(updatedIds);

        if (completedAll) {
          store.setCherryPartyHat(true);
          store.setGiftUnlocked(true);
          this.cherryCelebrateTimer = 1.8;
          this.audio.playSurpriseSparkle();
          this.triggerSaniaReaction('shocked', 4.0, true);
          this.playSaniaAction('gasp', 1.6, () => {
            this.playSaniaAction('cheer', 1.8);
          });
          this.presentNote({
            id: 'all_collected',
            title: 'Every Treasure Found!',
            body: 'You discovered all 14/14 memories & butterflies — Cherry unlocked a special golden gift!',
          });
          if (this.giftTimeoutId !== null) clearTimeout(this.giftTimeoutId);
          this.giftTimeoutId = window.setTimeout(() => {
            this.giftTimeoutId = null;
            if (!this.disposed) {
              useWorldStore.getState().setGiftModalOpen(true);
            }
          }, 1100);
        } else if (completedWorld) {
          this.cherryCelebrateTimer = 1.2;
          this.audio.playSurpriseSparkle();
          this.triggerSaniaReaction('shocked', 3.4, true);
          this.playSaniaAction('gasp', 1.5, () => {
            this.playSaniaAction('cheer', 1.6);
          });
          this.presentNote({
            id: `complete_${this.currentWorldId}`,
            title: `${WORLD_META[this.currentWorldId].title} Complete!`,
            body: `Found ${picked[0].label} — every ${WORLD_META[this.currentWorldId].objectiveLabel.toLowerCase()} collected!`,
          });
        } else {
          this.triggerSaniaReaction('impressed', 2.8, false);
          this.playSaniaAction('scoop', 0.5, () => {
            this.playSaniaAction('gasp', 1.4);
          });
          this.presentNote({
            id: `pick_${picked[0].id}`,
            title: picked[0].kind === 'butterfly' ? 'Butterfly Caught!' : 'Keepsake Discovered!',
            body: `${picked[0].label} (${worldProg.collected}/${worldProg.total}) — +25 pts`,
          });
        }
      }

      const cherryDist = Math.hypot(
        this.playerPos.x - this.cherryPos.x,
        this.playerPos.z - this.cherryPos.z,
      );
      const nearest = findNearestInteractable(
        this.playerPos,
        this.currentBuiltWorld.interactables,
      );

      let chosen: InteractableInfo | null = nearest;
      if (cherryDist < 1.85 && (!nearest || cherryDist < Math.hypot(this.playerPos.x - nearest.x, this.playerPos.z - nearest.z))) {
        chosen = {
          id: 'cherry',
          label: 'Cherry',
          actionHint: this.cherryBehavior === 'sleeping' ? 'Wake Cherry gently' : 'Pet Cherry',
          x: this.cherryPos.x,
          y: this.cherryPos.y + 0.4,
          z: this.cherryPos.z,
          radius: 1.85,
        };
      }

      const prev = store.nearbyInteractable;
      if (prev?.id !== chosen?.id || prev?.actionHint !== chosen?.actionHint) {
        store.setNearbyInteractable(chosen);
      }
    }
  }

  private updateCherryAI(dt: number): void {
    if (!this.currentBuiltWorld) return;

    if (this.cherryMunchTimer > 0) {
      this.cherryMunchTimer = Math.max(0, this.cherryMunchTimer - dt);
    }
    if (this.cherryCelebrateTimer > 0) {
      this.cherryCelebrateTimer = Math.max(0, this.cherryCelebrateTimer - dt);
    }

    const storeState = useWorldStore.getState();
    const hasHat = storeState.cherryPartyHat || this.currentWorldId === 'birthday';
    const hasGoldenGift = storeState.giftUnlocked;
    _cherryLook.set(this.playerPos.x, 1.1, this.playerPos.z);

    // Handle active parabolic leap arc onto bed or hearth cushion
    if (this.cherryJump) {
      const j = this.cherryJump;
      j.t = Math.min(1, j.t + dt / j.dur);
      this.cherryPos.x = THREE.MathUtils.lerp(j.sx, j.ex, j.t);
      this.cherryPos.z = THREE.MathUtils.lerp(j.sz, j.ez, j.t);
      this.cherryPos.y = computeParabolicArc(j.t, j.sy, j.ey, 0.72);

      const dx = j.ex - j.sx;
      const dz = j.ez - j.sz;
      if (Math.hypot(dx, dz) > 0.05) {
        this.cherryYaw = Math.atan2(dx, dz);
      }

      this.cherry.root.position.set(this.cherryPos.x, this.cherryPos.y, this.cherryPos.z);
      this.cherry.root.rotation.y = this.cherryYaw;
      updateCherryRig(this.cherry, 'stretching', dt, this.elapsed, 2.0, undefined, hasHat, {
        isMunching: false,
        celebrateTimer: 0,
        hasGoldenGift,
      });

      if (j.t >= 1) {
        const onLand = j.onLand;
        this.cherryJump = null;
        onLand?.();
      }
      return;
    }

    const distToPlayer = Math.hypot(
      this.playerPos.x - this.cherryPos.x,
      this.playerPos.z - this.cherryPos.z,
    );

    this.cherryTimer -= dt;
    if (this.cherryTimer <= 0 && !this.cherryRestingOnBed) {
      const decision = decideNextCherryBehavior({
        worldId: this.currentWorldId,
        currentBehavior: this.cherryBehavior,
        cherryPos: this.cherryPos,
        playerPos: this.playerPos,
        distToPlayer,
        timerRemaining: this.cherryTimer,
        rngValue: Math.random(),
      });
      this.cherryBehavior = decision.nextBehavior;
      this.cherryTimer = decision.duration;
      useWorldStore.getState().setCherryBehavior(this.cherryBehavior);

      if (this.cherryBehavior === 'walking') {
        const spots = this.currentBuiltWorld.cherryTargets;
        const pick = spots[Math.floor(Math.random() * spots.length)];
        this.cherryTarget = { x: pick.x, z: pick.z };
      } else if (this.cherryBehavior === 'chasing') {
        this.cherryTarget = {
          x: Math.sin(this.elapsed * 0.9) * 2.5,
          z: Math.cos(this.elapsed * 0.7) * 2.2,
        };
      }
    }

    let moveSpeed = 0;
    if (
      this.cherryBehavior === 'following' ||
      this.cherryBehavior === 'walking' ||
      this.cherryBehavior === 'chasing'
    ) {
      if (this.cherryBehavior === 'following') {
        this.cherryTarget = {
          x: this.playerPos.x - Math.sin(this.playerYaw) * 0.95 + 0.4,
          z: this.playerPos.z - Math.cos(this.playerYaw) * 0.95 + 0.4,
        };
      } else if (this.cherryBehavior === 'chasing') {
        if (this.yarnBallState.active) {
          this.cherryTarget = { x: this.yarnBallState.x, z: this.yarnBallState.z };
        } else {
          this.cherryTarget = {
            x: 1.8 + Math.sin(this.elapsed * 1.15) * 1.2,
            z: 1.4 + Math.cos(this.elapsed * 0.9) * 1.1,
          };
        }
      }

      const dx = this.cherryTarget.x - this.cherryPos.x;
      const dz = this.cherryTarget.z - this.cherryPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.26) {
        moveSpeed = this.cherryBehavior === 'chasing' ? 2.15 : 1.45;
        const step = Math.min(dist, moveSpeed * dt);
        const nx = (dx / dist) * step;
        const nz = (dz / dist) * step;
        const resolved = resolvePlayerMovement(
          this.cherryPos,
          { x: nx, z: nz },
          0.26,
          this.currentBuiltWorld.bounds,
          this.currentBuiltWorld.boxes,
          this.currentBuiltWorld.circles,
        );
        this.cherryPos.x = resolved.x;
        this.cherryPos.z = resolved.z;

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - this.cherryYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.cherryYaw += diff * Math.min(1, dt * 8);
      } else if (
        this.cherryBehavior === 'walking' ||
        this.cherryBehavior === 'following' ||
        (this.cherryBehavior === 'chasing' && this.yarnBallState.active)
      ) {
        if (this.cherryArriveCallback) {
          const cb = this.cherryArriveCallback;
          this.cherryArriveCallback = null;
          cb();
        } else {
          this.cherryBehavior = 'sitting';
          this.cherryTimer = 3.5;
          useWorldStore.getState().setCherryBehavior('sitting');
        }
      }
    }

    this.cherry.root.position.set(this.cherryPos.x, this.cherryPos.y, this.cherryPos.z);
    this.cherry.root.rotation.y = this.cherryYaw;

    updateCherryRig(
      this.cherry,
      this.cherryBehavior,
      dt,
      this.elapsed,
      moveSpeed,
      _cherryLook,
      hasHat,
      {
        isMunching: this.cherryMunchTimer > 0,
        celebrateTimer: this.cherryCelebrateTimer,
        hasGoldenGift,
      },
    );
  }

  private updateCamera(dt: number): void {
    const store = useWorldStore.getState();

    // Title screen framing: looking warmly across Cherry sleeping toward the rainy window & warm lamp
    if (this.introBlend < 0.999) {
      const titleCamX = 0.65 + Math.sin(this.elapsed * 0.25) * 0.12;
      const titleCamY = 1.48 + Math.cos(this.elapsed * 0.2) * 0.04;
      const titleCamZ = 0.95;
      const titleLookX = -0.35;
      const titleLookY = 1.18;
      const titleLookZ = -3.35;

      if (this.introBlend <= 0.001) {
        this.camera.position.set(titleCamX, titleCamY, titleCamZ);
        this.camera.lookAt(titleLookX, titleLookY, titleLookZ);
        return;
      }

      // Blend from title view to gameplay follow camera
      this.computeGameplayCamera(_camGoal, _lookGoal);
      this.camera.position.set(
        THREE.MathUtils.lerp(titleCamX, _camGoal.x, this.introBlend),
        THREE.MathUtils.lerp(titleCamY, _camGoal.y, this.introBlend),
        THREE.MathUtils.lerp(titleCamZ, _camGoal.z, this.introBlend),
      );
      _camTargetPos.set(
        THREE.MathUtils.lerp(titleLookX, _lookGoal.x, this.introBlend),
        THREE.MathUtils.lerp(titleLookY, _lookGoal.y, this.introBlend),
        THREE.MathUtils.lerp(titleLookZ, _lookGoal.z, this.introBlend),
      );
      this.camera.lookAt(_camTargetPos);
      return;
    }

    // Window focus camera in bedroom or cottage
    if (store.windowFocused) {
      if (this.currentWorldId === 'bedroom') {
        _camGoal.set(-1.0, 1.68, -1.65);
        _lookGoal.set(-1.0, 1.72, -4.4);
      } else {
        _camGoal.set(1.95, 1.75, -1.75);
        _lookGoal.set(1.95, 1.72, -4.5);
      }
    } else if (this.reactionCameraTimer > 0) {
      // Three-quarter front reaction shot so Sania's shocked / impressed face is clearly framed
      const frontAngle = this.playerYaw + 0.52;
      const faceDist = this.currentWorldId === 'birthday' && store.fireworksActive ? 2.25 : 1.95;
      _camGoal.set(
        this.playerPos.x + Math.sin(frontAngle) * faceDist,
        this.currentWorldId === 'birthday' && store.fireworksActive ? 1.22 : 1.46,
        this.playerPos.z + Math.cos(frontAngle) * faceDist,
      );
      if (this.currentWorldId === 'bedroom' || this.currentWorldId === 'cottage') {
        _camGoal.x = THREE.MathUtils.clamp(_camGoal.x, -4.1, 4.1);
        _camGoal.z = THREE.MathUtils.clamp(_camGoal.z, -3.4, 3.6);
      }
      _lookGoal.set(
        this.playerPos.x,
        this.currentWorldId === 'birthday' && store.fireworksActive ? 1.52 : 1.24,
        this.playerPos.z,
      );
    } else if (this.currentWorldId === 'birthday' && store.birthdayCakeStage === 'lit') {
      _camGoal.set(0.4, 2.05, 2.75);
      _lookGoal.set(0, 1.35, 0);
    } else {
      this.computeGameplayCamera(_camGoal, _lookGoal);
    }

    const dampRate = this.reactionCameraTimer > 0 ? 15.0 : 6.5;
    const dampFactor = dt >= 0.99 ? 1 : 1 - Math.exp(-dampRate * dt);
    this.camera.position.lerp(_camGoal, dampFactor);
    _camTargetPos.copy(_lookGoal);
    this.camera.lookAt(_camTargetPos);
  }

  private computeGameplayCamera(outPos: THREE.Vector3, outLook: THREE.Vector3): void {
    const isIndoor = this.currentWorldId === 'bedroom' || this.currentWorldId === 'cottage';
    outLook.set(this.playerPos.x, isIndoor ? 1.08 : 1.24, this.playerPos.z);

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const vertDist = Math.sin(this.cameraPitch) * this.cameraDist;
    _rayDir.set(
      Math.sin(this.cameraYaw) * horizDist,
      vertDist,
      Math.cos(this.cameraYaw) * horizDist,
    );

    outPos.copy(outLook).add(_rayDir);

    // Clamp indoor camera inside room walls and scale height proportionally so it never looks straight down
    if (isIndoor) {
      outPos.x = THREE.MathUtils.clamp(outPos.x, -4.15, 4.15);
      outPos.z = THREE.MathUtils.clamp(outPos.z, -3.45, 3.75);
      const actualHoriz = Math.hypot(outPos.x - outLook.x, outPos.z - outLook.z);
      outPos.y = THREE.MathUtils.clamp(
        outLook.y + Math.tan(this.cameraPitch) * actualHoriz + 0.18,
        1.15,
        3.35,
      );
    } else {
      outPos.y = Math.max(0.85, outPos.y);
    }
  }

  private updateInteractiveProps(dt: number): void {
    const store = useWorldStore.getState();

    // 3D Walk Waypoint Ripple Ring
    if (this.walkRing.visible) {
      if (this.pendingInteraction?.interactId !== '__walk__') {
        this.walkRingTimer -= dt * 2.2;
      }
      if (this.walkRingTimer <= 0 && this.pendingInteraction?.interactId !== '__walk__') {
        this.walkRing.visible = false;
      } else {
        const s = 0.85 + Math.sin(this.elapsed * 8) * 0.14;
        this.walkRing.scale.setScalar(s);
        this.walkRing.rotation.z = this.elapsed * 1.8;
      }
    }

    // 3D Active Interactable Halo Ring
    const nearby = store.nearbyInteractable;
    if (store.mode === 'playing' && nearby && !store.windowFocused && !store.sittingOnBench) {
      this.interactRing.visible = true;
      this.interactRing.position.set(nearby.x, 0.036, nearby.z);
      const pulse = 0.92 + Math.sin(this.elapsed * 4.5) * 0.1;
      this.interactRing.scale.setScalar(pulse);
    } else {
      this.interactRing.visible = false;
    }

    // Footstep Dust Puffs
    for (let i = 0; i < this.footPuffMeshes.length; i++) {
      const p = this.footPuffMeshes[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const prog = 1 - p.life / 0.5;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.position.y = 0.04 + prog * 0.18;
      p.mesh.scale.setScalar(0.8 + prog * 1.1);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.36;
    }

    // Interactive Red Yarn Ball Physics
    if (this.yarnBallState.active) {
      const y = this.yarnBallState;
      y.life -= dt;
      y.vy -= 9.5 * dt;
      y.x += y.vx * dt;
      y.y += y.vy * dt;
      y.z += y.vz * dt;
      if (y.y <= 0.13) {
        y.y = 0.13;
        y.vy = Math.abs(y.vy) > 0.45 ? -y.vy * 0.48 : 0;
        y.vx *= 0.86;
        y.vz *= 0.86;
      }
      if (this.currentBuiltWorld) {
        const clamped = resolveGroundTapTarget(
          { x: y.x, z: y.z },
          this.currentBuiltWorld.bounds,
          0.16,
          this.currentBuiltWorld.boxes,
          this.currentBuiltWorld.circles,
        );
        y.x = clamped.x;
        y.z = clamped.z;
      }
      if (this.cherryBehavior === 'pouncing') {
        // Cherry playfully bats the yarn slightly
        y.vx += Math.sin(this.elapsed * 9) * 0.35 * dt;
        y.vz += Math.cos(this.elapsed * 9) * 0.35 * dt;
      }
      this.yarnBallGroup.position.set(y.x, y.y, y.z);
      this.yarnBallGroup.rotation.x += y.vz * dt * 6;
      this.yarnBallGroup.rotation.z -= y.vx * dt * 6;
      const fadeScale = y.life < 0.8 ? Math.max(0, y.life / 0.8) : 1;
      this.yarnBallGroup.scale.setScalar(fadeScale);
      if (y.life <= 0) {
        y.active = false;
        this.yarnBallGroup.visible = false;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.noteTimer !== null) clearTimeout(this.noteTimer);
    if (this.wishTimeoutId !== null) clearTimeout(this.wishTimeoutId);
    if (this.fireworksTimeoutId !== null) clearTimeout(this.fireworksTimeoutId);
    if (this.giftTimeoutId !== null) clearTimeout(this.giftTimeoutId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.audio.dispose();
    this.collectibles.dispose();
    if (this.currentBuiltWorld) {
      this.currentBuiltWorld.dispose();
    }
    this.walkRing.geometry.dispose();
    (this.walkRing.material as THREE.Material).dispose();
    this.interactRing.geometry.dispose();
    (this.interactRing.material as THREE.Material).dispose();
    this.yarnBallGroup.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) (m.material as THREE.Material).dispose();
    });
    this.footPuffMeshes.forEach((p) => {
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.textures.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
