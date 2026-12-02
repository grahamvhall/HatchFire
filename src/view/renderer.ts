/**
 * Renderer, camera and resize (design document, section 3).
 * View code only: it reads the simulation state and never changes it.
 */
import { Color, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu';
import { PLAYFIELD_H, PLAYFIELD_W } from '../config/tuning';

const CAMERA_FOV_DEG = 30;
const CAMERA_TILT_DEG = 4;
/** Extra space around the playfield so that the tilted view does not clip its edges. */
const CAMERA_FIT_MARGIN = 1.03;
const MAX_PIXEL_RATIO = 2;
const BACKGROUND_COLOR = 0x03040a;
/** Part of the parallax offset that moves the camera. The rest moves the starfield. */
const CAMERA_PARALLAX = 0.75;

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
  render(): void;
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
  let distance = 0;
  let baseY = 0;
  let parallaxX = 0;
  let parallaxY = 0;

  const resize = (): void => {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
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
    // The parallax moves the camera but does not turn it.
    camera.position.x = parallaxX;
    camera.position.y = baseY + parallaxY;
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
      camera.position.x = parallaxX;
      camera.position.y = baseY + parallaxY;
    },
    render: () => renderer.render(scene, camera),
  };
}
