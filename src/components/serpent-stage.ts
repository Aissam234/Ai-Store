import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, Color, DirectionalLight, Bone, BufferGeometry, Float32BufferAttribute,
  Group, HemisphereLight, Skeleton, SkinnedMesh, Uint16BufferAttribute, MathUtils, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, OrthographicCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Large photographic softboxes give the metal both long reflections and crisp edges.
function studio(renderer: WebGLRenderer) {
  const room = new Scene();
  const box = new BoxGeometry();
  const white = new MeshBasicMaterial({ side: BackSide, color: new Color(3.4, 3.4, 3.4) });
  function panel(x: number, y: number, z: number, w: number, h: number, d: number) {
    const light = new Mesh(box, white);
    light.position.set(x, y, z);
    light.scale.set(w, h, d);
    room.add(light);
  }
  panel(-3, 6, 0, 10, .1, 7);
  panel(6, 0, 2, .1, 9, 2);
  panel(-6, 1, -2, .1, 8, 1);
  panel(0, -4, -5, 10, 2, .1);
  panel(-2, 1, 5, 2, 8, .1);
  const generator = new PMREMGenerator(renderer);
  const texture = generator.fromScene(room, .025, .1, 20, { size: 128 });
  generator.dispose();
  box.dispose();
  white.dispose();
  return texture;
}

const count = 96;

// Two adjacent bones bend each metal link without opening gaps along the rails.
// The X coordinate becomes a weight along the spine, leaving Y/Z in the local section.
function skin(source: BufferGeometry) {
  const vertex = source.getAttribute("position"), normal = source.getAttribute("normal");
  const faces: number[] = [], points: number[] = [], normals: number[] = [];
  const joints: number[] = [], weights: number[] = [];
  for (let link = 0; link < count; link++) {
    for (let i = 0; i < vertex.count; i++) {
      const offset = MathUtils.clamp(link - vertex.getX(i), 0, count);
      const a = Math.min(count-1, Math.floor(offset)), t = offset-a;
      points.push(0, vertex.getY(i), vertex.getZ(i));
      normals.push(normal.getX(i) * .55, normal.getY(i), normal.getZ(i));
      joints.push(a, a+1, 0, 0);
      weights.push(1-t, t, 0, 0);
    }
    for (const index of source.index!.array) faces.push(index + link * vertex.count);
  }
  const result = new BufferGeometry();
  result.setIndex(faces);
  result.setAttribute("position", new Float32BufferAttribute(points, 3));
  result.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  result.setAttribute("skinIndex", new Uint16BufferAttribute(joints, 4));
  result.setAttribute("skinWeight", new Float32BufferAttribute(weights, 4));
  return result;
}

export async function createSerpent(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, waitForRest: () => Promise<boolean>) {
  const { scene: model } = await new GLTFLoader().loadAsync("/serpent.glb");
  if (!await waitForRest()) return;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const environment = studio(renderer);
  const scene = new Scene();
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = .84;
  scene.environmentIntensity = .66;
  scene.environment = environment.texture;
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 20);
  camera.position.z = 6;
  const figure = new Group();
  const rim = new DirectionalLight(0xff3445, 4);
  rim.position.set(2, 2, -3);
  scene.add(rim);
  const key = new DirectionalLight(0xfff7eb, 2.1);
  key.position.set(-3, 5, 4);
  scene.add(figure, key, new HemisphereLight(0xfffaff, 0xc8abb9, 1.1));

  const bones = Array.from({ length: count + 1 }, () => new Bone());
  figure.add(...bones);
  const skeleton = new Skeleton(bones);
  const materials = new Map<string, MeshStandardMaterial>();
  for (const part of model.children) {
    if (!(part instanceof Mesh)) continue;
    materials.set(part.material.name, part.material);
    const chain = new SkinnedMesh(skin(part.geometry), part.material);
    chain.bind(skeleton);
    chain.frustumCulled = false;
    figure.add(chain);
    part.geometry.dispose();
  }
  materials.get("Filament")!.emissive.setHex(0xed0026);
  const inlay = materials.get("Ruby")!;
  const graphite = materials.get("Graphite")!;
  const spine = bones.map(() => new Vector3());
  bones.forEach(bone => { bone.matrixAutoUpdate = false; });
  const side = new Vector3(), normal = new Vector3();
  const forward = new Vector3(), scale = new Vector3();
  let aspect = 1, height = 1;
  // Resizing a composited WebGL buffer can blank the layer on WebKit. Keep it
  // stable across rotations and fit the projection to the CSS viewport instead.
  const touch = navigator.maxTouchPoints > 0 || matchMedia("(any-pointer: coarse)").matches;
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  // Budget pixels for the visible frame. Keep a square buffer for touch rotation.
  const density = Math.min(devicePixelRatio, 1.25, 1600 / Math.max(w, h), Math.sqrt(1350000 / (w * h)));
  const touchSize = Math.min(1024, Math.max(768, Math.round(Math.min(w, h) * 2.25)));
  renderer.setSize(touch ? touchSize : Math.round(w * density), touch ? touchSize : Math.round(h * density), false);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    aspect = w / h;
    height = h;
    camera.left = -Math.max(1, aspect);
    camera.right = -camera.left;
    camera.top = Math.max(1, 1 / aspect);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
  }

  let lightX = -3;
  let drag: number | null = null, turn = 0, tilt = 0, yaw = 0, pitch = 0;
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    drag = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!e.isPrimary) return;
    if (drag !== null) {
      turn += (e.clientX - drag) * 5 / Math.min(canvas.clientWidth, 800);
      drag = e.clientX;
    }
    tilt = MathUtils.clamp((e.clientY / canvas.clientHeight - .5) * .9, -.45, .45);
    lightX = (e.clientX / canvas.clientWidth - .5) * 10;
  }
  function release() { drag = null; tilt = 0; }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("lostpointercapture", release);
  canvas.addEventListener("pointerleave", release);
  resize();

  let lighting = "";
  function render(progress: number, time: number, dt: number, finish: string) {
    const curl = MathUtils.smoothstep(progress, .49, .75);
    const entry = MathUtils.smoothstep(progress, .215, .425);
    const exit = MathUtils.smoothstep(progress, .81, 1);
    const light = document.documentElement.dataset.storeTheme === "light";
    const palette = finish + (light ? "-day" : "-night");
    if (palette !== lighting) {
      lighting = palette;
      const silver = finish === "silver", carbon = finish === "carbon";
      inlay.color.setHex(silver ? 0xd6e2f3 : carbon ? 0x32333b : 0xdf0027);
      graphite.color.setHex(silver ? 0x434c5d : carbon ? 0x111116 : 0x302e33);
      inlay.roughness = carbon ? .36 : .25;
      rim.color.setHex(silver ? 0xb7d8ff : 0xff3445);
      key.color.setHex(silver ? 0xeaf3ff : 0xfff7eb);
      // Keep dark edges against the pearl background and lift the graphite in the dark.
      scene.environmentIntensity = light ? .56 : carbon ? .81 : .66;
    }
    rim.intensity = 3 + 2*Math.cos(time);
    key.position.x = MathUtils.damp(key.position.x, lightX, 8, dt);
    if (drag === null) {
      // Ease back to a front-facing view so the open loop frames the store mark.
      turn = MathUtils.damp(turn, Math.round(turn / (2*Math.PI)) * 2*Math.PI, 2.7, dt);
    }
    yaw = MathUtils.damp(yaw, turn, 10, dt);
    pitch = MathUtils.damp(pitch, tilt, 8, dt);
    const wave = Math.sin(time*.86);
    const portrait = MathUtils.smoothstep(1/aspect, 1, 1.6);
    const spread = (1-curl) * (1 + .44*MathUtils.smoothstep(aspect, 1, 1.65));
    figure.rotation.set(pitch + .14*wave + .35*curl, yaw + .17*Math.sin(time*.65) + (1-entry)*1.7,
      (1-entry)*1.3 + portrait*(1-curl)*1.42 - .12*(1-curl) - exit + wave*.045);
    figure.position.y = -Math.max(0,85/height - .053) * (1-exit) + .018*wave;
    const fit = Math.min(.96, .77 + (height-560)/1700 + portrait*.19) * (1 - .1*portrait*(1-curl));
    figure.scale.setScalar(fit * (1 + (1-entry)*1.25 + exit*2.6));

    // A figure eight lifts out of the lens, turns in depth, then opens to frame the logo.
    // Keep depth separation at the crossing, even when viewed edge-on.
    const phase = time*.23 + progress*5;
    for (let i=0; i<count; i++) {
      const a = phase + i/count * Math.PI*2;
      spine[i].set(
        (.76 + .23*spread + portrait*spread*.34)*Math.sin(a),
        (.44 - .07*portrait)*spread*Math.sin(2*a) + .76*curl*Math.cos(a),
        (.45 - .25*curl)*Math.cos(a)
      );
    }
    spine[count].copy(spine[0]);
    for (let i=0; i<=count; i++) {
      const a = phase + i/count * Math.PI*2;
      forward.subVectors(spine[(i+count-1)%count], spine[(i+1)%count]).normalize();
      // Project the radial axis into the cross section. A fixed up vector would
      // kink the ribbon where the tangent turns vertical.
      side.set(Math.sin(a), 0, Math.cos(a));
      side.addScaledVector(forward, -side.dot(forward)).normalize();
      side.applyAxisAngle(forward, a + .65*Math.sin(2*a + time*.72) + progress*3);
      normal.crossVectors(forward, side);
      const thickness = .128 + .022*Math.sin(3*a - time*2);
      bones[i].matrix.makeBasis(forward, side, normal).scale(scale.setScalar(thickness)).setPosition(spine[i]);
      bones[i].matrixWorldNeedsUpdate = true;
    }
    renderer.render(scene, camera);
  }

  function dispose() {
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("lostpointercapture", release);
    canvas.removeEventListener("pointerleave", release);
    scene.traverse(item => { if (item instanceof Mesh) item.geometry.dispose(); });
    skeleton.dispose();
    materials.forEach(mat => mat.dispose());
    environment.dispose();
    renderer.dispose();
  }
  try {
    await renderer.compileAsync(scene, camera);
  } catch (error) {
    dispose();
    throw error;
  }
  return { render, resize, dispose };
}
