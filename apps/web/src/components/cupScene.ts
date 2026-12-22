import {
  AmbientLight, CanvasTexture, CylinderGeometry, DirectionalLight, DoubleSide,
  Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshPhongMaterial, PerspectiveCamera,
  Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

function drinkTexture(color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1024, 640);
  const glow = ctx.createLinearGradient(0, 0, 0, 640);
  glow.addColorStop(0, '#ffffdf77');
  glow.addColorStop(.4, '#ffffff00');
  glow.addColorStop(1, '#4a150541');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle = i % 2 ? '#fff6bc65' : '#5612001a';
    ctx.fillRect(Math.random() * 1024, Math.random() * 640, 1.8, 2.4);
  }
  ctx.fillStyle = '#fff9dc';
  ctx.font = 'bold 68px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Zestora.', 512, 287);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(512 + side * 13, 208, 9, 20, side * .77, 0, 2 * Math.PI);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function mountCup(canvas: HTMLCanvasElement, color: string) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, .1, 30);
  const cup = new Group();
  scene.add(cup, new AmbientLight(0xfff8e9, 1.35));
  const key = new DirectionalLight(0xfff5db, 2.05);
  key.position.set(4, 5, 5);
  const rim = new DirectionalLight(0xffefa7, 3.4);
  rim.position.set(-4, 3, -3);
  scene.add(key, rim);

  const texture = drinkTexture(color);
  const juice = new MeshPhongMaterial({ map: texture, shininess: 65, specular: 0x505050 });
  const glass = new MeshPhongMaterial({ color: 0xfffde9, transparent: true, opacity: .15, side: DoubleSide, depthWrite: false, shininess: 90 });
  const trim = new MeshPhongMaterial({ color: 0xfffeed, transparent: true, opacity: .55, shininess: 95 });
  const straw = new MeshPhongMaterial({ color: 0x0d5637, side: DoubleSide });
  const ice = new MeshPhongMaterial({ color: 0xeaffff, transparent: true, opacity: .44, shininess: 85 });
  const liquid = new Mesh(new CylinderGeometry(.91, .695, 2.82, 72, 1, false, Math.PI), juice);
  cup.add(liquid);
  const shell = new Mesh(new CylinderGeometry(.96, .72, 3.06, 72, 1, true), glass);
  cup.add(shell);
  for (const [radius, height] of [[.72, -1.53], [.957, 1.5], [1, 1.55], [.914, 1.68]]) {
    const ring = new Mesh(new TorusGeometry(radius, .024, 8, 72), trim);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = height;
    cup.add(ring);
  }
  const lid = new Mesh(new CylinderGeometry(.916, 1, .13, 72), glass);
  lid.position.y = 1.61;
  cup.add(lid);
  const tube = new Mesh(new CylinderGeometry(.075, .075, 1.42, 24, 1, true), straw);
  tube.position.set(.13, 1.95, 0);
  tube.rotation.z = -.16;
  cup.add(tube);
  const cube = new RoundedBoxGeometry(.39, .36, .34, 2, .052);
  for (let i = 0; i < 7; i++) {
    const piece = new Mesh(cube, ice);
    piece.position.set(.55 * Math.cos(i * .9), 1.41, .55 * Math.sin(i * .9));
    piece.rotation.set(i, i * .78, .31);
    cup.add(piece);
  }
  const beads = new InstancedMesh(new SphereGeometry(1, 6, 5), trim, 300);
  for (let i = 0; i < beads.count; i++) {
    const angle = Math.random() * 2 * Math.PI;
    const y = Math.random() * 2.9 - 1.45;
    const radius = .84 + y * .078;
    const size = .005 + Math.random() ** 3 * .023;
    beads.setMatrixAt(i, new Matrix4().makeScale(size, size * 1.2, size).setPosition(
      Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  cup.add(beads);

  let angle = 0;
  let progress = 1;
  function draw() {
    const fill = MathUtils.smoothstep(progress, .15, .78);
    liquid.scale.y = Math.max(.001, fill);
    liquid.scale.x = liquid.scale.z = .8 + .2 * fill;
    liquid.position.y = -1.41 * (1 - fill);
    cup.position.y = -.45;
    cup.rotation.z = -.12 * progress;
    cup.rotation.y = angle + 2 * Math.PI * MathUtils.smoothstep(progress, .42, 1);
    camera.position.set(0, 2.2 - progress, (9.6 - progress) / Math.min(1, camera.aspect * 1.6));
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    draw();
  });
  observer.observe(canvas);
  return {
    rotate(delta: number) { angle += delta; draw(); },
    pour(value: number) { progress = value; draw(); },
    dispose() {
      observer.disconnect();
      const geometries = new Set([liquid.geometry, shell.geometry, lid.geometry, tube.geometry, cube, beads.geometry]);
      for (const child of cup.children) if (child instanceof Mesh) geometries.add(child.geometry);
      geometries.forEach(geometry => geometry.dispose());
      beads.dispose();
      texture.dispose();
      for (const material of [juice, trim, glass, ice, straw]) material.dispose();
      renderer.dispose();
    },
  };
}
