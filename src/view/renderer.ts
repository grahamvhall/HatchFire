/**
 * Renderer, camera, resize and post-processing (design document, section 3).
 * View code only: it reads the simulation state and never changes it.
 */
import { Color, PerspectiveCamera, RenderPipeline, Scene, WebGPURenderer } from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { PLAYFIELD_H, PLAYFIELD_W } from '../config/tuning';

const CAMERA_FOV_DEG = 30;
const CAMERA_TILT_DEG = 6.5;
/** Extra space around the playfield so that the tilted view does not clip its edges. */
const CAMERA_FIT_MARGIN = 1.045;
const MAX_PIXEL_RATIO = 2;
const BACKGROUND_COLOR = 0x03040a;
/** Part of the parallax offset that moves the camera. The rest moves the starfield. */
const CAMERA_PARALLAX = 0.75;
/** The camera moves this part of the ship position to the side, for depth. */
const CAMERA_FOLLOW = 0.022;
/** Limit of the camera movement from parallax and follow, in playfield units. */
const MAX_CAMERA_OFFSET = 0.3;
/** The camera shake cannot move the view by more than 2% of the playfield width. */
const MAX_SHAKE = PLAYFIELD_W * 0.02;

const BLOOM_STRENGTH = 0.55;
const BLOOM_RADIUS = 0.5;
const BLOOM_THRESHOLD = 0.35;

/**
 * Quality levels. The game goes down one level when the frame rate is low.
 * Level 0: bloom on, pixel ratio up to 2. Level 1: bloom off, pixel ratio up
 * to 1.5. Level 2: bloom off, pixel ratio 1.
 */
const QUALITY_LEVELS = [
  { bloom: true, pixelRatio: MAX_PIXEL_RATIO },
  { bloom: false, pixelRatio: 1.5 },
  { bloom: false, pixelRatio: 1 },
] as const;

export interface View {
  readonly renderer: WebGPURenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** Distance from the camera to the centre of the playfield. */
  readonly cameraDistance: () => number;
  /** 'webgpu' or 'webgl2', for the debug overlay. */
  readonly backendName: string;
  /** Move the camera a small distance (tilt parallax). A view effect only. */
  setParallax(x: number, y: number): void;
  /** Give the ship position. The camera moves a small distance to the side with it. */
  follow(shipX: number): void;
  /** Start a camera shake. amount is in playfield units and duration is in seconds. */
  shake(amount: number, duration: number): void;
  /** Current quality level: 0 is the best. */
  quality(): number;
  /** Go down one quality level. Returns false at the lowest level. */
  lowerQuality(): boolean;
  /** @param dt frame time in seconds, for the camera shake (0 while paused) */
  render(dt: number): void;
}

/**
 * Distance at which a camera with the given vertical field of view and aspect
 * ratio shows the full playfield.
 */
export function fitDistance(fovDeg: number, aspect: number): number {
  const tanHalf = Math.tan((fovDeg * Math.PI) / 360);
  const halfH = PLAYFIELD_H / 2;
  const halfW = PLAYFIELD_W / 2;
  return (CAMERA_FIT_MARGIN * Math.max(halfH, halfW / aspect)) / tanHalf;
}

export async function createView(container: HTMLElement): Promise<View> {
  // WebGPURenderer uses WebGPU where the browser has it and changes to its
  // WebGL 2 backend where it does not (confirmed in the r187 source).
  const renderer = new WebGPURenderer({ antialias: true, alpha: false });
  await renderer.init();
  renderer.setClearColor(new Color(BACKGROUND_COLOR));
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(CAMERA_FOV_DEG, PLAYFIELD_W / PLAYFIELD_H, 1, 400);

  // Bloom: the scene is drawn to a texture, and the bright parts are blurred and added.
  const pipeline = new RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const sceneColor = scenePass.getTextureNode('output');
  pipeline.outputNode = sceneColor.add(
    bloom(sceneColor, BLOOM_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD),
  );

  let distance = 0;
  let baseY = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let followX = 0;
  let level = 0;
  let shakeAmount = 0;
  let shakeTime = 0;
  let shakeDuration = 1;

  const resize = (): void => {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const maxRatio = QUALITY_LEVELS[level]!.pixelRatio;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
    renderer.setSize(width, height);

    camera.aspect = width / height;
    distance = fitDistance(CAMERA_FOV_DEG, camera.aspect);
    // Tilt a few degrees about the x axis so that models show their top surfaces.
    const tilt = (CAMERA_TILT_DEG * Math.PI) / 180;
    // The tilt makes the lower edge of the playfield nearer than the upper edge.
    // Move the camera down a small distance to keep the playfield in the centre.
    const halfH = PLAYFIELD_H / 2;
    const centreY = -(halfH * halfH * Math.sin(tilt)) / distance;
    baseY = centreY - distance * Math.sin(tilt);
    camera.position.set(0, baseY, distance * Math.cos(tilt));
    camera.lookAt(0, centreY, 0);
    camera.updateProjectionMatrix();
  };

  new ResizeObserver(resize).observe(container);
  resize();

  const isWebGPU = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;

  return {
    renderer,
    scene,
    camera,
    cameraDistance: () => distance,
    backendName: isWebGPU ? 'webgpu' : 'webgl2',
    setParallax: (x, y) => {
      parallaxX = x * CAMERA_PARALLAX;
      parallaxY = y * CAMERA_PARALLAX;
    },
    follow: (shipX) => {
      followX = shipX * CAMERA_FOLLOW;
    },
    shake: (amount, duration) => {
      // A new shake does not make a stronger shake that is in progress weaker.
      const current = shakeAmount * (shakeTime / shakeDuration);
      if (amount < current) return;
      shakeAmount = Math.min(amount, MAX_SHAKE);
      shakeDuration = Math.max(0.01, duration);
      shakeTime = shakeDuration;
    },
    quality: () => level,
    lowerQuality: () => {
      if (level >= QUALITY_LEVELS.length - 1) return false;
      level++;
      resize();
      return true;
    },
    render: (dt) => {
      // The parallax and the shake move the camera but do not turn it.
      let shakeX = 0;
      let shakeY = 0;
      if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - dt);
        const size = shakeAmount * (shakeTime / shakeDuration);
        shakeX = (Math.random() * 2 - 1) * size;
        shakeY = (Math.random() * 2 - 1) * size;
      }
      const offsetX = Math.max(
        -MAX_CAMERA_OFFSET,
        Math.min(MAX_CAMERA_OFFSET, parallaxX + followX),
      );
      camera.position.x = offsetX + shakeX;
      camera.position.y = baseY + parallaxY + shakeY;

      if (QUALITY_LEVELS[level]!.bloom) pipeline.render();
      else renderer.render(scene, camera);
    },
  };
}
