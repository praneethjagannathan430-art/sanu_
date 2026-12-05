import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import type { CherryBehavior, InteractableInfo, StoryNote, WorldId } from '../types/world';
import { useWorldStore } from '../state/useWorldStore';
import { WorldAudioEngine } from './audio';
import { createCherryCat, updateCherryRig, type CherryRig } from './cherryModel';
import {
  computeMovementVector,
  decideNextCherryBehavior,
  findNearestInteractable,
  resolvePlayerMovement,
  WORLD_META,
} from './physics';
import { createProceduralTextures, type TextureLibrary } from './textures';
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

interface TravelerRig {
  root: THREE.Group;
  body: THREE.Group;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
}

function createTravelerAvatar(contactShadowTex: THREE.Texture): TravelerRig {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const body = new THREE.Group();
  root.add(body);

  const coatMat = new THREE.MeshStandardMaterial({ color: 0xd98a7c, roughness: 0.82 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x5c687c, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0cbb4, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2e2320, roughness: 0.85 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xf4e3cf, roughness: 0.88 });

  const legGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.45, 10);
  const legL = new THREE.Mesh(legGeo, skirtMat);
  legL.position.set(-0.09, 0.24, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, skirtMat);
  legR.position.set(0.09, 0.24, 0);
  legR.castShadow = true;

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, 0.62, 14), coatMat);
  torso.position.y = 0.72;
  torso.castShadow = true;

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 16), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.02;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), skinMat);
  head.position.set(0, 1.24, 0.015);
  head.castShadow = true;

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.186, 18, 14), hairMat);
  hairCap.position.set(0, 1.26, -0.025);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.182, 16, 14), hairMat);
  hairBack.scale.set(1.0, 1.18, 0.78);
  hairBack.position.set(0, 1.16, -0.058);

  const armGeo = new THREE.CapsuleGeometry(0.042, 0.26, 6, 10);
  const armL = new THREE.Mesh(armGeo, coatMat);
  armL.position.set(-0.22, 0.78, 0);
  armL.rotation.z = 0.14;
  const armR = new THREE.Mesh(armGeo, coatMat);
  armR.position.set(0.22, 0.78, 0);
  armR.rotation.z = -0.14;

  body.add(legL, legR, torso, scarf, head, hairCap, hairBack, armL, armR);

  return { root, body, legL, legR, armL, armR };
}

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
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TextureLibrary;
  private audio = new WorldAudioEngine();
  private cherry: CherryRig;
  private traveler: TravelerRig;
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
  private cherryBehavior: CherryBehavior = 'sleeping';
  private cherryPos = { x: -1.45, y: 0, z: -2.55 };
  private cherryYaw = 0.5;
  private cherryTarget = { x: -1.45, z: -2.55 };
  private cherryTimer = 6;
  private cherryRestingOnBed = false;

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
    this.renderer.toneMappingExposure = 1.08;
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
    this.camera = new THREE.PerspectiveCamera(50, width / Math.max(1, height), 0.1, 140);

    // Mandatory RoomEnvironment IBL reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    store.setLoadingProgress(55);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.cherry = createCherryCat(this.textures.contactShadow);
    this.traveler = createTravelerAvatar(this.textures.contactShadow);
    this.scene.add(this.cherry.root, this.traveler.root);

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
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.render(this.scene, this.camera);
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
    if (useWorldStore.getState().mode !== 'playing') return;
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
          this.presentNote({
            id: 'welcome',
            title: 'The Rainy Bedroom',
            body: 'Cherry is curled up near the rainy window. Walk around with WASD / Arrows, or click Cherry to say hello.',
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
    this.cameraPitch = worldId === 'garden' || worldId === 'birthday' ? 0.19 : 0.14;
    this.cameraDist = worldId === 'garden' || worldId === 'birthday' ? 4.5 : 3.45;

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

  public executeInteraction(interactId: string): void {
    const store = useWorldStore.getState();
    this.audio.unlock();

    if (interactId === 'cherry') {
      this.cherryRestingOnBed = false;
      this.cherryPos.y = 0;

      if (this.cherryBehavior === 'sleeping') {
        this.cherryBehavior = 'waking';
        this.cherryTimer = 1.4;
        store.setCherryBehavior('waking');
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
        this.presentNote({
          id: 'window_rain',
          title: 'Rainy Afternoon',
          body: 'Quiet raindrops trace down the glass while the trees sway softly outside.',
        });
      }
      return;
    }

    if (interactId === 'bed') {
      if (this.currentBuiltWorld?.bedTarget) {
        this.cherryRestingOnBed = true;
        this.cherryPos.x = this.currentBuiltWorld.bedTarget.x;
        this.cherryPos.y = this.currentBuiltWorld.bedTarget.y;
        this.cherryPos.z = this.currentBuiltWorld.bedTarget.z;
        this.cherryBehavior = 'sleeping';
        this.cherryTimer = 12;
        store.setCherryBehavior('sleeping');
        this.audio.playPurr();
        this.presentNote({
          id: 'bed_nap',
          title: 'Cozy Nap',
          body: 'Cherry hops gently onto the quilt and curls up — right where he loves to sleep beside Sania.',
        });
      }
      return;
    }

    if (interactId === 'books') {
      this.audio.playSoftChime();
      this.presentNote({
        id: 'books_note',
        title: 'Little Details',
        body: 'Warm tea, soft rain, quiet daydreaming, and a sleepy orange cat waiting nearby.',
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
        this.presentNote({
          id: 'bench_rest',
          title: 'Peaceful Walk',
          body: 'A quiet wooden bench under the sunlight. Cherry sits right beside you in the breeze.',
        });
      }
      return;
    }

    if (interactId === 'flowers') {
      this.audio.playSoftChime();
      this.presentNote({
        id: 'flowers_note',
        title: 'Wildflowers',
        body: 'Wildflowers swaying gently in the afternoon sun — simple, unhurried, and peaceful.',
      });
      return;
    }

    if (interactId === 'butterfly') {
      this.cherryBehavior = 'chasing';
      this.cherryTarget = { x: 1.8, z: 1.4 };
      this.cherryTimer = 4.6;
      store.setCherryBehavior('chasing');
      this.audio.playMeow();
      this.presentNote({
        id: 'butterfly_chase',
        title: 'Playful Cherry',
        body: 'Cherry spots a sunlit butterfly and bounds playfully across the grass!',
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
        this.cherryBehavior = 'sleeping';
        if (this.currentBuiltWorld?.bedTarget) {
          this.cherryPos = { ...this.currentBuiltWorld.bedTarget };
        }
        store.setCherryBehavior('sleeping');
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
        this.presentNote({
          id: 'cottage_view',
          title: 'Misty Hills',
          body: 'Green hills and gentle rain outside the timber window — no hurry, nowhere else to be.',
        });
      }
      return;
    }

    if (interactId === 'shelves') {
      this.audio.playSoftChime();
      this.presentNote({
        id: 'shelves_note',
        title: 'Comfort & Warmth',
        body: 'Warm tea, comforting food, and cozy afternoons spent daydreaming with Cherry.',
      });
      return;
    }

    if (interactId === 'cake') {
      if (store.birthdayCakeStage === 'unlit') {
        this.currentBuiltWorld?.onAction?.('light_candles');
        store.setBirthdayCakeStage('lit');
        this.audio.playCandleSparkle();
      } else if (store.birthdayCakeStage === 'lit') {
        this.makeBirthdayWish();
      } else {
        store.setBirthdayLetterOpen(true);
      }
    }
  }

  public makeBirthdayWish(): void {
    const store = useWorldStore.getState();
    this.audio.unlock();
    this.currentBuiltWorld?.onAction?.('make_wish');
    store.setBirthdayCakeStage('wished');
    this.audio.playCandleSparkle();
    window.setTimeout(() => {
      if (!this.disposed) {
        useWorldStore.getState().setBirthdayLetterOpen(true);
      }
    }, 1100);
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

      if (store.mode === 'playing') {
        this.updatePlayer(dt);
        this.updateCherryAI(dt);
      } else {
        // Title screen: gentle breathing on sleeping Cherry
        updateCherryRig(this.cherry, 'sleeping', dt, this.elapsed, 0);
      }

      this.updateCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);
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

    const moving = Math.hypot(forward, right) > 0.05;

    if (moving) {
      if (store.sittingOnBench) store.setSittingOnBench(false);
      if (store.windowFocused) {
        store.setWindowFocused(false);
        this.audio.setWorld(this.currentWorldId, false);
      }

      const moveDir = computeMovementVector(forward, right, this.cameraYaw);
      const speed = this.currentWorldId === 'garden' || this.currentWorldId === 'birthday' ? 3.2 : 2.55;
      const nextPos = resolvePlayerMovement(
        this.playerPos,
        { x: moveDir.x * speed * dt, z: moveDir.z * speed * dt },
        0.4,
        this.currentBuiltWorld.bounds,
        this.currentBuiltWorld.boxes,
        this.currentBuiltWorld.circles,
      );
      this.playerPos = nextPos;
      const targetYaw = Math.atan2(moveDir.x, moveDir.z);
      // Smooth shortest-angle yaw interpolation
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 10);
    }

    // Animate traveler avatar
    this.traveler.root.position.set(
      this.playerPos.x,
      store.sittingOnBench ? -0.14 : 0,
      this.playerPos.z,
    );
    this.traveler.root.rotation.y = this.playerYaw;

    if (store.sittingOnBench) {
      this.traveler.legL.rotation.x = -1.2;
      this.traveler.legR.rotation.x = -1.2;
      this.traveler.armL.rotation.x = -0.3;
      this.traveler.armR.rotation.x = -0.3;
    } else if (moving) {
      const walkSwing = Math.sin(this.elapsed * 8.5) * 0.45;
      this.traveler.legL.rotation.x = walkSwing;
      this.traveler.legR.rotation.x = -walkSwing;
      this.traveler.armL.rotation.x = -walkSwing * 0.7;
      this.traveler.armR.rotation.x = walkSwing * 0.7;
      this.traveler.body.position.y = Math.abs(Math.sin(this.elapsed * 8.5)) * 0.035;
    } else {
      this.traveler.legL.rotation.x = THREE.MathUtils.damp(this.traveler.legL.rotation.x, 0, 10, dt);
      this.traveler.legR.rotation.x = THREE.MathUtils.damp(this.traveler.legR.rotation.x, 0, 10, dt);
      this.traveler.armL.rotation.x = THREE.MathUtils.damp(this.traveler.armL.rotation.x, 0, 10, dt);
      this.traveler.armR.rotation.x = THREE.MathUtils.damp(this.traveler.armR.rotation.x, 0, 10, dt);
      this.traveler.body.position.y = THREE.MathUtils.damp(this.traveler.body.position.y, 0, 10, dt);
    }

    // Throttle HUD proximity checks to ~10Hz
    this.hudThrottleTimer += dt;
    if (this.hudThrottleTimer >= 0.1) {
      this.hudThrottleTimer = 0;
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
        this.cherryTarget = {
          x: 1.8 + Math.sin(this.elapsed * 1.15) * 1.2,
          z: 1.4 + Math.cos(this.elapsed * 0.9) * 1.1,
        };
      }

      const dx = this.cherryTarget.x - this.cherryPos.x;
      const dz = this.cherryTarget.z - this.cherryPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.22) {
        moveSpeed = this.cherryBehavior === 'chasing' ? 2.15 : 1.35;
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
      } else if (this.cherryBehavior === 'walking' || this.cherryBehavior === 'following') {
        this.cherryBehavior = 'sitting';
        this.cherryTimer = 3.5;
        useWorldStore.getState().setCherryBehavior('sitting');
      }
    }

    this.cherry.root.position.set(this.cherryPos.x, this.cherryPos.y, this.cherryPos.z);
    this.cherry.root.rotation.y = this.cherryYaw;

    _cherryLook.set(this.playerPos.x, 1.1, this.playerPos.z);
    updateCherryRig(this.cherry, this.cherryBehavior, dt, this.elapsed, moveSpeed, _cherryLook);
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
    } else if (this.currentWorldId === 'birthday' && store.birthdayCakeStage === 'lit') {
      _camGoal.set(0.4, 2.05, 2.75);
      _lookGoal.set(0, 1.35, 0);
    } else {
      this.computeGameplayCamera(_camGoal, _lookGoal);
    }

    const dampFactor = 1 - Math.exp(-6.5 * dt);
    this.camera.position.lerp(_camGoal, dampFactor);
    _camTargetPos.copy(_lookGoal);
    this.camera.lookAt(_camTargetPos);
  }

  private computeGameplayCamera(outPos: THREE.Vector3, outLook: THREE.Vector3): void {
    outLook.set(this.playerPos.x, 1.32, this.playerPos.z);

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const vertDist = Math.sin(this.cameraPitch) * this.cameraDist;
    _rayDir.set(
      Math.sin(this.cameraYaw) * horizDist,
      vertDist,
      Math.cos(this.cameraYaw) * horizDist,
    );

    outPos.copy(outLook).add(_rayDir);

    // Clamp indoor camera inside room walls so it never clips outside
    if (this.currentWorldId === 'bedroom' || this.currentWorldId === 'cottage') {
      outPos.x = THREE.MathUtils.clamp(outPos.x, -4.15, 4.15);
      outPos.z = THREE.MathUtils.clamp(outPos.z, -3.45, 3.65);
      outPos.y = THREE.MathUtils.clamp(outPos.y, 0.85, 3.4);
    } else {
      outPos.y = Math.max(0.85, outPos.y);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.noteTimer !== null) clearTimeout(this.noteTimer);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.audio.dispose();
    if (this.currentBuiltWorld) {
      this.currentBuiltWorld.dispose();
    }
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
