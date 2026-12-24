import {
  AmbientLight, CanvasTexture, CircleGeometry, CylinderGeometry, DirectionalLight, DoubleSide, EquirectangularReflectionMapping, MixOperation, Float32BufferAttribute,
  Group, InstancedMesh, LatheGeometry, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshPhongMaterial, MirroredRepeatWrapping, PerspectiveCamera, Plane, PlaneGeometry,
  Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry,
  Vector2, Vector3, WebGLRenderer,
  type BufferGeometry, type Material, type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

function printedLogo() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ink = canvas.getContext('2d')!;
  ink.fillStyle = '#fffced';
  ink.shadowColor = '#44240042';
  ink.shadowBlur = 12;
  ink.shadowOffsetY = 5;
  ink.font = '900 165px "Manrope Variable", Arial, sans-serif';
  ink.textAlign = 'center';
  ink.fillText('Zestora.', 384, 365, 693);
  for (const side of [-1, 1]) {
    ink.beginPath();
    ink.ellipse(384 + side * 46, 147 - side * 10, 31, 66, side * .79, 0, Math.PI * 2);
    ink.fill();
  }
  return new CanvasTexture(canvas);
}

// Reflect two tall studio lights. Fresnel makes the thicker, grazing edges more reflective.
// The lower bevels modulate the normals, keeping the fluting attached to the spinning glass.
function glassMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 n, eye;
      varying vec2 coord;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        eye = -p.xyz;
        n = normalMatrix * normal;
        coord = vec2(uv.x, position.y);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 n, eye;
      varying vec2 coord;
      float panel(float x,float w) { return 1.-smoothstep(.45*w,w,abs(x)); }
      void main() {
        vec3 normal = normalize(n);
        float foot = 1. - smoothstep(.16, .34, coord.y);
        float flute = sin(coord.x*150.79645) * (1.-smoothstep(.5,1.48,coord.y));
        normal.x += .088*flute;
        vec3 view = normalize(eye);
        normal = normalize(normal);
        float edge = pow(1.-clamp(dot(view,normal),0.,1.),2.6);
        vec3 ray = reflect(-view,normal);
        float a = atan(ray.x, ray.z);
        float soft = panel(a+.98,.37)*.17 + panel(a-1.32,.52)*.11;
        float hard = panel(a+1.3,.045)*.42 + panel(a-1.7,.12)*.49 +
                     panel(a-.85,.025)*.24 + panel(a+2.3,.13)*.6;
        float light = (soft+hard)*(.8+.2*ray.y) + edge*.6 + foot*(.16+.15*flute);
        gl_FragColor = vec4(.92,.995,1.,clamp(light,0.,.94));
      }`,
  });
}


// A rough, freshly scooped surface. The same noise also breaks up the silhouette at the rim.
function vanillaScoop() {
  const geometry = new SphereGeometry(.58, 80, 52);
  const points = geometry.attributes.position;
  const p = new Vector3();
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i);
    const ridge = Math.sin(22 * p.y + 4 * Math.sin(p.x * 7) + p.z * 4);
    const rough = Math.sin(95 * p.x) * Math.cos(88 * p.z) * Math.cos(73 * p.y);
    p.multiplyScalar(1 + .025 * ridge + .026 * rough);
    points.setXYZ(i, p.x, p.y * .87, p.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A strip-light studio reflected in the ice, rim and beads of condensation.
function reflections() {
  const source = document.createElement('canvas');
  source.width = 512;
  source.height = 256;
  const ctx = source.getContext('2d')!;
  ctx.fillStyle = '#152721';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#fff8d8';
  ctx.fillRect(0, 0, 512, 52);
  for (const [x, w] of [[18, 64], [121, 14], [150, 8], [235, 48], [321, 16], [382, 72]]) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, 67, w, 107);
  }
  const map = new CanvasTexture(source);
  map.mapping = EquirectangularReflectionMapping;
  return map;
}

const height = 3.3;
const bottom = .23;
const tau = 2 * Math.PI;

// The single-glass viewer and the menu share lighting, resize handling and cleanup.
// One renderer draws the entire carousel, including the glasses at the back.
function createStudio(canvas: HTMLCanvasElement, layout: (aspect: number) => void) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.localClippingEnabled = true;
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, .1, 30);
  scene.add(new AmbientLight(0xfff9f1, 1.35));
  const key = new DirectionalLight(0xfff8ed, 2.35);
  key.position.set(-3, 5, 5);
  const back = new DirectionalLight(0xfff7c8, 3.6);
  back.position.set(3, 4, -4);
  scene.add(key, back);

  let disposed = false;
  let frame = 0;
  function render() {
    if (disposed || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      renderer.render(scene, camera);
    });
  }
  const textures = new Set<Texture>();
  const observer = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    const distance = 9.1 / Math.min(1, camera.aspect * 1.48);
    camera.position.set(0, 2 + distance * .21, distance);
    camera.lookAt(0, 2, 0);
    camera.updateProjectionMatrix();
    layout(camera.aspect);
    render();
  });
  observer.observe(canvas);
  return {
    scene, render, textures, camera,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<Material>();
      scene.traverse(child => {
        if (child instanceof InstancedMesh) child.dispose();
        if (child instanceof Mesh) {
          geometries.add(child.geometry);
          materials.add(child.material);
        }
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      textures.forEach(map => map.dispose());
      renderer.dispose();
    },
  };
}

function buildGlass(studio: ReturnType<typeof createStudio>, slug: string, color: string, onError: () => void) {
  const { scene, textures, render } = studio;
  const model = new Group();
  const glass = new Group();
  const topping = new Group();
  scene.add(model);
  model.add(glass);
  glass.add(topping);
  const loader = new TextureLoader();

  function texture(source: string | Texture) {
    const map = typeof source === 'string' ? loader.load('/images/glass/' + source + '.webp', render, undefined, onError) : source;
    map.colorSpace = SRGBColorSpace;
    textures.add(map);
    return map;
  }
  function mesh(geometry: BufferGeometry, material: Material, parent: Group | Scene = glass) {
    const item = new Mesh(geometry, material);
    parent.add(item);
    return item;
  }

  const shake = slug === 'berry-bliss' || slug === 'cocoa-cloud';
  const green = slug === 'green-glow';
  const fruit = green ? 'green' : slug === 'berry-bliss' ? 'berry' : slug === 'cocoa-cloud' ? 'cocoa' : 'mango';
  const radius = (y: number) => {
    const h = y / height;
    if (shake) return .74 + .31 * h - .13 * Math.sin(h * tau);
    return green ? .82 + .025 * h : .72 + .29 * h;
  };
  // All layers follow the same profile, including the curved lettering.
  function profile(low: number, high: number, offset: number, arc = tau) {
    const points = Array.from({ length: 49 }, (_, i) => {
      const y = low + (high - low) * i / 48;
      return new Vector2(radius(y) + offset, y);
    });
    return new LatheGeometry(points, 96, -arc / 2, arc);
  }
  // A soft contact shadow in the same perspective as the base, even on narrow screens.
  const shadow = mesh(new PlaneGeometry(4.8, 3.65), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 coords;
      void main() {
        coords = uv - .5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 coords;
      void main() {
        float d = length(coords);
        gl_FragColor = vec4(.003,.012,.008, .68*(1.-smoothstep(.13,.23,d)) + .3*(1.-smoothstep(.1,.5,d)));
      }`,
  }), model);
  shadow.position.y = -.02;
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;

  const shell = mesh(profile(0, height, 0), glassMaterial());
  shell.renderOrder = 4;
  const envMap = texture(reflections());
  const crystal = new MeshPhongMaterial({ color: 0xe6ffff, specular: 0xffffff, shininess: 62,
    envMap, combine: MixOperation, reflectivity: .76, transparent: true, depthWrite: false, opacity: .68 });
  function ring(y: number, thickness: number, offset = 0) {
    const rim = mesh(new TorusGeometry(radius(y) + offset, thickness, 12, 96), crystal);
    rim.position.y = y;
    rim.rotation.x = Math.PI / 2;
    rim.renderOrder = 5;
  }
  ring(.035, .041, -.02);
  ring(.11, .012);
  ring(bottom, .034, -.054);
  ring(height, .032, -.023);
  ring(height - .052, .009);
  const base = mesh(new CylinderGeometry(radius(bottom), radius(0), bottom, 96),
    new MeshPhongMaterial({ color: 0x9bbcb4, transparent: true, opacity: .32, depthWrite: false }));
  base.position.y = bottom / 2;

  const pulp = texture(fruit);
  pulp.wrapS = MirroredRepeatWrapping;
  pulp.repeat.x = 2;
  const level = new Plane(new Vector3(0, -1, 0), bottom);
  const liquidSkin = profile(bottom, height, -.041);
  const tones = [];
  for (let i = 0; i < liquidSkin.attributes.position.count; i++) {
    const h = liquidSkin.attributes.uv.getY(i);
    const glow = .57 + .43 * Math.sin(h * 2.1);
    tones.push(glow, glow ** 1.26, glow ** 1.46);
  }
  liquidSkin.setAttribute('color', new Float32BufferAttribute(tones, 3));
  const juice = new MeshPhongMaterial({ map: pulp, vertexColors: true, shininess: 38,
    specular: 0x352119, clippingPlanes: [level] });
  const liquid = mesh(liquidSkin, juice);
  const cap = texture(fruit === 'cocoa' ? 'cocoa-top' : fruit);
  const surface = mesh(new CircleGeometry(1, 96), new MeshPhongMaterial({
    map: cap, bumpMap: cap, bumpScale: .026, shininess: 30,
  }));
  surface.rotation.x = -Math.PI / 2;
  const foam = mesh(new TorusGeometry(1, .017, 8, 96),
    new MeshBasicMaterial({ color: 0xfff5ca, transparent: true, opacity: .68 }));
  foam.rotation.x = Math.PI / 2;
  const stream = mesh(new LatheGeometry([new Vector2(.22, 0), new Vector2(.14, .018),
    new Vector2(.105, .09), new Vector2(.092, .5), new Vector2(.129, 1)], 40),
    new MeshPhongMaterial({ color, shininess: 68, specular: 0xfff2d4 }));
  const label = mesh(profile(1.31, 2.44, .005, 1.83),
    new MeshBasicMaterial({ map: texture(printedLogo()), transparent: true, depthWrite: false }));
  label.renderOrder = 3;

  const frost = texture('ice-crystal');
  const iceMaterial = new MeshPhongMaterial({ map: frost, specular: 0xffffff, bumpMap: frost, bumpScale: .024,
    envMap, combine: MixOperation, reflectivity: .32, shininess: 75, transparent: true,
    opacity: .74, depthWrite: false, side: DoubleSide });
  const cube = new RoundedBoxGeometry(.43, .39, .42, 2, .065);
  const ice = new Group();
  glass.add(ice);
  for (let i = 0; i < 5; i++) {
    const piece = mesh(cube, iceMaterial, ice);
    piece.rotation.set(i * 1.3, i * .8, .28);
    piece.scale.setScalar(.91 + (i % 3) * .07);
    const angle = i * tau / 5 + .17 * Math.sin(i * 4);
    const distance = (green ? .48 : .59) * (i === 2 ? .33 : 1);
    piece.position.set(distance * Math.cos(angle), .05 * Math.sin(i * 5), distance * Math.sin(angle));
  }

  if (fruit === 'cocoa') {
    ice.visible = false;
    const cream = texture('vanilla');
    const scoop = mesh(vanillaScoop(), new MeshPhongMaterial({
      map: cream, bumpMap: cream, bumpScale: .065, shininess: 7, specular: 0x181411,
    }), topping);
    scoop.position.set(.22, 3.34, .11);
    const chips = new InstancedMesh(new RoundedBoxGeometry(.078, .041, .061, 1, .007),
      new MeshPhongMaterial({ color: 0x462115, shininess: 15 }), 32);
    for (let i = 0; i < chips.count; i++) {
      const r = .54 * Math.sqrt(Math.random());
      const angle = Math.random() * tau;
      chips.setMatrixAt(i, new Matrix4().makeRotationY(angle * 7)
        .scale(new Vector3(.25 + Math.random(), .55, .24 + Math.random() * .52)).setPosition(
          .22 + r * Math.cos(angle), 3.34 + Math.sqrt(.58 ** 2 - r ** 2) * .87, .11 + r * Math.sin(angle)));
    }
    topping.add(chips);
  }
  const bubbles = new InstancedMesh(new SphereGeometry(1, 7, 5), crystal, 230);
  for (let i = 0; i < bubbles.count; i++) {
    const angle = i * 2.4;
    const r = .95 - Math.random() ** 3 * .79;
    const size = .006 + Math.random() ** 3 * .025;
    bubbles.setMatrixAt(i, new Matrix4().makeScale(size, size * .55, size)
      .setPosition(r * Math.cos(angle), .004, r * Math.sin(angle)));
  }
  glass.add(bubbles);

  const beads = new InstancedMesh(new SphereGeometry(1, 8, 6), crystal, 470);
  for (let i = 0; i < beads.count; i++) {
    const angle = Math.random() * tau;
    const y = bottom + Math.random() * 2.87;
    const r = radius(y);
    const size = .004 + Math.random() ** 4 * .024;
    beads.setMatrixAt(i, new Matrix4().makeScale(size, size * 1.22, size)
      .setPosition(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }
  beads.renderOrder = 6;
  glass.add(beads);

  if (shake) {
    const straw = mesh(new CylinderGeometry(.064, .064, 1.65, 32, 1, true),
      new MeshPhongMaterial({ color: 0xffefca, side: DoubleSide }), topping);
    straw.position.set(-.61, 3.43, -.21);
    straw.rotation.z = .32;
    const strawOpening = mesh(new CircleGeometry(.056, 32), new MeshBasicMaterial({ color: 0x532f19 }), topping);
    strawOpening.position.copy(straw.position);
    strawOpening.rotation.copy(straw.rotation);
    strawOpening.translateY(.824);
    strawOpening.rotateX(-Math.PI / 2);
    const stripe = new MeshPhongMaterial({ color });
    const band = new CylinderGeometry(.065, .065, .052, 32, 1, true);
    for (let i = 0; i < 6; i++) {
      const line = mesh(band, stripe, topping);
      line.position.copy(straw.position);
      line.rotation.copy(straw.rotation);
      line.translateY(.06 + i * .145);
    }
  }
  if (fruit !== 'cocoa') {
    const berry = fruit === 'berry';
    const orange = slug === 'passion-cooler';
    const slice = new Group();
    topping.add(slice);
    slice.position.set(radius(height) * .85, height + .12, .36);
    slice.rotation.set(-.38, berry ? -.24 : -.55, -.45);
    const garnish = texture(berry ? 'strawberry' : orange ? 'orange' : 'lime');
    const flesh = new MeshBasicMaterial({ map: garnish, alphaTest: .46, side: DoubleSide });
    const face = new PlaneGeometry(berry ? .89 : 1.12, 1.12);
    for (const side of [-1, 1]) mesh(face, flesh, slice).position.z = side * .079;
    const rind = mesh(new CylinderGeometry(.48, .48, .156, 64), new MeshPhongMaterial({
      color: berry ? 0xd92632 : orange ? 0xff9e00 : 0xffffff,
      map: berry || orange ? null : texture('rind'),
    }), slice);
    rind.rotation.x = Math.PI / 2;
    if (berry) rind.scale.set(.62, 1, .8);
    if (!berry && !orange) {
      const leaf = new MeshBasicMaterial({ map: texture('mint'), alphaTest: .5, side: DoubleSide });
      for (let i = 0; i < 4; i++) {
        const mint = mesh(new PlaneGeometry(.54, .79), leaf, topping);
        mint.position.set(-.47 + .18 * Math.cos(i * 2), 3.44 + .09 * (i % 2), .12 + .17 * Math.sin(i * 2));
        mint.rotation.set(-.65 - .15 * i, i * 1.1, .58 * i - .45);
      }
    }
  }

  function pour(progress: number) {
    const fill = MathUtils.smoothstep(progress, .08, .84);
    const finish = MathUtils.smoothstep(progress, .8, 1);
    const y = bottom + fill * (height - bottom - .115);
    const width = radius(y) - .05;
    level.constant = y;
    bubbles.visible = liquid.visible = surface.visible = foam.visible = fill > 0;
    bubbles.position.y = surface.position.y = foam.position.y = y;
    bubbles.scale.setScalar(width);
    surface.scale.setScalar(width);
    foam.scale.setScalar(width);
    const flow = MathUtils.smoothstep(progress, 0, .09) * (1 - MathUtils.smoothstep(progress, .76, .88));
    stream.visible = flow > 0;
    stream.scale.set(flow, 6 - y, flow);
    stream.position.y = y;
    ice.position.y = Math.max(bottom + .3, y - .065);
    ice.scale.setScalar(.8 + fill * .2);
    topping.visible = finish > 0;
    topping.position.y = (1 - finish) ** 2 * 1.8;
    glass.rotation.y = -.55 * (1 - fill);
    render();
  }

  pour(1);
  return { model, glass, pour };
}

export function mountCup(canvas: HTMLCanvasElement, slug: string, color: string, onError: () => void) {
  const studio = createStudio(canvas, () => {});
  const { glass, pour } = buildGlass(studio, slug, color, onError);
  return {
    rotate(delta: number) { glass.rotation.y += delta; studio.render(); },
    pour,
    dispose: studio.dispose,
  };
}

export function mountCarousel(canvas: HTMLCanvasElement, drinks: [string, string][], onError: () => void, fullscreen = false) {
  let aspect = 1;
  let position = 0;
  let entrance = 1;
  let yaw = 0;
  let elevation = 0;
  let time = 0;
  const studio = createStudio(canvas, ratio => {
    aspect = ratio;
    arrange();
  });
  // Two flavors need a copy on each side to wrap continuously.
  const ring = drinks.length === 2 ? [...drinks, ...drinks] : drinks;
  const glasses = ring.map(([slug, color]) => buildGlass(studio, slug, color, onError).model);

  // Ballistic drops catch the lights around the photographed water splash.
  const spray = fullscreen ? new InstancedMesh(new SphereGeometry(1, 8, 6), new MeshPhongMaterial({
    color: 0xe1ffff, specular: 0xffffff, shininess: 46, transparent: true, opacity: .59, depthWrite: false,
  }), 48) : null;
  if (spray) {
    spray.frustumCulled = false;
    studio.scene.add(spray);
  }
  const drop = new Matrix4();
  function updateSpray() {
    if (!spray) return;
    spray.visible = elevation < .22;
    if (!spray.visible) return;
    for (let i = 0; i < spray.count; i++) {
      const t = (time * .44 + i * .618) % 1;
      const x = (i % 2 ? 1 : -1) * (.73 + t * (1.35 + Math.sin(i * 3.7) * .52));
      const y = .86 + (5.6 + 1.6 * Math.sin(i * 1.65)) * t - 5.9 * t * t;
      const size = (.018 + .012 * Math.cos(i * 7)) * Math.sin(t * Math.PI) * (1 - elevation / .22);
      spray.setMatrixAt(i, drop.makeScale(size, 1.16 * size, size).setPosition(x, y, Math.cos(i * 2.3) * .7));
    }
    spray.instanceMatrix.needsUpdate = true;
  }

  // Aim at the rim as we rise so a top-down inspection fills the frame.
  function orbit() {
    const pitch = .235 + elevation * (Math.PI / 2 - .236);
    const center = 2 + 1.21 * elevation;
    const radius = (9.2 - 3.1 * elevation) / Math.min(1, aspect * (1.55 - elevation * .48));
    studio.camera.position.set(0, center + Math.sin(pitch) * radius, Math.cos(pitch) * radius);
    studio.camera.lookAt(0, center, 0);
  }

  function arrange() {
    if (fullscreen) { orbit(); updateSpray(); }
    const count = glasses.length;
    glasses.forEach((model, index) => {
      // Signed distance to the center, wrapped around the back of the carousel.
      const offset = index - position - count * Math.round((index - position) / count);
      const distance = Math.abs(offset);
      if (fullscreen) {
        model.visible = distance < .92;
        if (!model.visible) return;
        const travel = offset * aspect * 6.8;
        model.position.set(travel, 0, -distance * 1.65 - (1 - entrance) * 1.8);
        model.rotation.y = yaw - offset * 2.25 + (entrance - 1) * 1.9;
        return;
      }
      model.visible = distance < 1.5;
      if (!model.visible) return;
      const depth = MathUtils.smoothstep(distance, 0, 1) * 4.2 + (1 - entrance) * 2.6;
      const scale = 1 - MathUtils.smoothstep(distance, 1, 1.5);
      // Compensate for perspective so glass centers line up with the three link targets.
      const x = offset * aspect * (9.1 + depth) * .185;
      model.position.set(x, 0, -depth);
      model.scale.setScalar(Math.max(.001, scale));
      model.rotation.y = (entrance - 1) * 1.45 - offset * .74;
    });
    studio.render();
  }

  return {
    place(value: number, reveal: number, turn = 0, pitch = 0, elapsed = 0) {
      position = value;
      entrance = reveal;
      time = elapsed;
      yaw = turn + .42 * Math.sin(time * .55);
      elevation = pitch + (1 - pitch) * .07 * (1 - Math.cos(time * .7));
      arrange();
    },
    dispose: studio.dispose,
  };
}
