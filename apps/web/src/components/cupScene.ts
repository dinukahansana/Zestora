import {
  AmbientLight, CanvasTexture, CircleGeometry, CylinderGeometry, DirectionalLight, DoubleSide,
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
    scene, render, textures,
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
  const crystal = new MeshPhongMaterial({ color: 0xe6ffff, specular: 0xffffff, shininess: 62,
    transparent: true, depthWrite: false, opacity: .46 });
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
  const juice = new MeshPhongMaterial({ map: pulp, shininess: 32, specular: 0x352119, clippingPlanes: [level] });
  const liquid = mesh(profile(bottom, height, -.05), juice);
  const surface = mesh(new CircleGeometry(1, 96), new MeshPhongMaterial({ map: pulp, shininess: 25 }));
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

  const iceMaterial = new MeshPhongMaterial({ color: 0xf1ffff, specular: 0xffffff,
    shininess: 45, transparent: true, opacity: .54, depthWrite: false, side: DoubleSide });
  const cube = new RoundedBoxGeometry(.43, .39, .42, 2, .065);
  const ice = new Group();
  glass.add(ice);
  for (let i = 0; i < 5; i++) {
    const piece = mesh(cube, iceMaterial, ice);
    piece.rotation.set(i * 1.3, i * .8, .28);
    piece.position.set(.47 * Math.cos(i * tau / 5), i % 2 * .085, .47 * Math.sin(i * tau / 5));
  }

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
    slice.rotation.set(-.13, berry ? -.24 : -.55, -.45);
    const garnish = texture(berry ? 'strawberry' : orange ? 'orange' : 'lime');
    const flesh = new MeshBasicMaterial({ map: garnish, alphaTest: .46, side: DoubleSide });
    const face = new PlaneGeometry(berry ? .89 : 1.12, 1.12);
    for (const side of [-1, 1]) mesh(face, flesh, slice).position.z = side * .079;
    const rind = mesh(new CylinderGeometry(.48, .48, .156, 64), new MeshPhongMaterial({
      color: berry ? 0xd92632 : orange ? 0xff9e00 : 0x8eb616,
    }), slice);
    rind.rotation.x = Math.PI / 2;
    if (berry) rind.scale.set(.62, 1, .8);
    if (!berry && !orange) {
      const leaf = new MeshBasicMaterial({ map: texture('mint'), alphaTest: .5, side: DoubleSide });
      for (let i = 0; i < 4; i++) {
        const mint = mesh(new PlaneGeometry(.54, .79), leaf, topping);
        mint.position.set(-.47 + .18 * Math.cos(i * 2), 3.44 + .09 * (i % 2), .12 + .17 * Math.sin(i * 2));
        mint.rotation.set(.38 * i - .45, i * 1.1, .58 * i - .45);
      }
    }
  }

  function pour(progress: number) {
    const fill = MathUtils.smoothstep(progress, .08, .84);
    const finish = MathUtils.smoothstep(progress, .8, 1);
    const y = bottom + fill * (height - bottom - .115);
    const width = radius(y) - .05;
    level.constant = y;
    liquid.visible = surface.visible = foam.visible = fill > 0;
    surface.position.y = foam.position.y = y;
    surface.scale.setScalar(width);
    foam.scale.setScalar(width);
    const flow = MathUtils.smoothstep(progress, 0, .09) * (1 - MathUtils.smoothstep(progress, .76, .88));
    stream.visible = flow > 0;
    stream.scale.set(flow, 6 - y, flow);
    stream.position.y = y;
    ice.position.y = Math.max(bottom + .3, y - .12);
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

export function mountCarousel(canvas: HTMLCanvasElement, drinks: [string, string][], onError: () => void) {
  let aspect = 1;
  let position = 0;
  let entrance = 1;
  const studio = createStudio(canvas, ratio => {
    aspect = ratio;
    arrange();
  });
  // Two flavors need a copy on each side to wrap continuously.
  const ring = drinks.length === 2 ? [...drinks, ...drinks] : drinks;
  const glasses = ring.map(([slug, color]) => buildGlass(studio, slug, color, onError).model);

  function arrange() {
    const count = glasses.length;
    glasses.forEach((model, index) => {
      // Signed distance to the center, wrapped around the back of the carousel.
      const offset = index - position - count * Math.round((index - position) / count);
      const distance = Math.abs(offset);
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
    place(value: number, reveal: number) {
      position = value;
      entrance = reveal;
      arrange();
    },
    dispose: studio.dispose,
  };
}
