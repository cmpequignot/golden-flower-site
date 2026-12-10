import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/*
  The CD digipak, modelled in three.js at real size (millimetres):

  - A paperboard sheet folded into back panel | spine | front cover. The
    board is matte with a fine fibre grain (bump + roughness maps generated
    here, so no texture files to ship).
  - A clear polystyrene tray glued over the inside panel: a raised plate with
    a round well and two finger notches cut out of it, a thin floor, and a
    rosette hub in the middle. Physically based clear plastic (transmission,
    clear coat), so it refracts the print under it and catches highlights.
  - The disc: a printed top (the label art), a mirror-silver underside and a
    clear centre hole, sitting on the well floor.

  Units: 1 = 1 mm. The model's z axis points at the viewer; closed and face
  up, the back panel's outside is at z = 0 and the front cover's at z = S.

  The scene owns only the drawing and its easing. React tells it what it
  wants (open, disc out, tilt, flip…) through `set()`; the scene reports back
  when the disc leaves or reaches its tray, and when it is spinning at speed.
*/

/** Panel: 5.5″ wide at the print file's proportions. */
const W = 139.7;
const H = (W * 1235) / 1400;
/** Board thickness and spine width (the spine art is 66 px of 1400). */
const T = 0.6;
const S = (W * 66) / 1400;
/** Disc: 120 mm, 15 mm hole, 1.2 mm thick. Well and notches around it. */
const DISC_R = 60;
const HOLE_R = 7.5;
const DISC_T = 1.2;
const WELL_R = 60.5;
/** Finger notches: centred just inside the well's rim, left and right. */
const NOTCH_X = WELL_R - 1.5;
const NOTCH_R = 7.5;
const FLOOR_T = 0.5;
/** Tray height: everything between the two boards. */
const TRAY_H = S - 2 * T - 0.15;
/** Tray plate inset from the panel edges: the well leaves ~0.9 mm of
    plastic above and below it, as on a real tray. */
const TRAY_INSET_X = 2;
const TRAY_INSET_Y = 0.4;

/** Where the playing disc goes: up toward the viewer, then toward the spine. */
const DISC_LIFT = 22;
const DISC_SLIDE = 36;
/** Disc timing (seconds) and full speed (one turn per 2.25 s). */
const POP_S = 0.38;
const SLIDE_S = 0.6;
const OMEGA = (Math.PI * 2) / 2.25;
/** Scrubbing: the disc turns with the playhead (OMEGA per second of audio),
    eased over this time constant, and at most this many turns per jump. */
const SCRUB_TAU = 0.14;
const SCRUB_MAX = Math.PI * 2 * 4;
/** Entrance: the album starts this far below its place (mm), tipped face
    down (degrees), and springs up when the section scrolls into view. */
const INTRO_DROP = 110;
const INTRO_TILT = 42;
const SPIN_TAU = 0.45;
/** Opening and closing (seconds). */
export const OPEN_S = 1.0;
/** The CSS perspective the old version used, in CSS pixels. */
const PERSPECTIVE_PX = 1600;

export type DigipakImages = {
  front: string;
  back: string;
  spine: string;
  insideCover: string;
  insideTray: string;
  disc: string;
};

export type DigipakWants = {
  open: boolean;
  /** Disc out and spinning. Only honoured once open. */
  disc: boolean;
  tint: boolean;
  /** Pose, in degrees; `k` is pointer proximity (0–1), `turn` flip lift. */
  rotX: number;
  rotY: number;
  k: number;
  /** Light position (0–100, like the old CSS gradient), from the pointer. */
  gx: number;
  gy: number;
  openScale: number;
  reduced: boolean;
  /** The section is in view: rise into place. */
  intro: boolean;
};

export type DigipakEvents = {
  /** The disc starts to lift out of its tray / has seated back in it. */
  onEject: () => void;
  onSeat: () => void;
  /** The disc is out and spinning at full speed. */
  onSpunUp: () => void;
  onReady: () => void;
};

export type Layout = {
  /** Canvas size, CSS px. */
  width: number;
  height: number;
  /** Closed album's width in CSS px, and its centre relative to the canvas centre. */
  albumWidth: number;
  dx: number;
  dy: number;
};

const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeSine = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;

/** Fine paper grain: a soft noise used as the board's bump and roughness. */
function paperGrain(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 128 + (Math.random() - 0.5) * 70;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // Fibres: short faint strokes, then a slight blur to soften the noise.
  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 2500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = Math.random() * Math.PI;
    const l = 4 + Math.random() * 10;
    ctx.strokeStyle = Math.random() > 0.5 ? "#fff" : "#000";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.filter = "blur(0.6px)";
  ctx.drawImage(canvas, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/** The hover tint from the old cover: blue, strongest at the bottom. */
function tintTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, "rgba(46,109,158,0.6)");
  g.addColorStop(0.5, "rgba(46,109,158,0.3)");
  g.addColorStop(1, "rgba(28,76,115,0.1)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The well and its two finger notches, as one outline (star-shaped about the centre). */
function wellPath(points = 256): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.abs(Math.cos(a));
    let r = WELL_R;
    // Far side of a notch circle centred at (±NOTCH_X, 0).
    if (NOTCH_X * Math.abs(s) <= NOTCH_R) {
      r = Math.max(r, NOTCH_X * c + Math.sqrt(NOTCH_R ** 2 - (NOTCH_X * s) ** 2));
    }
    out.push(new THREE.Vector2(Math.cos(a) * r, s * r));
  }
  return out;
}

function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function createDigipak(
  canvas: HTMLCanvasElement,
  images: DigipakImages,
  events: DigipakEvents,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000);

  // Light: a soft key from the upper left that follows the pointer a little,
  // casting the disc's shadow onto the tray, plus a faint fill.
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -200;
  key.shadow.camera.right = key.shadow.camera.top = 200;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 1200;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.3;
  key.shadow.radius = 4;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 0.35));

  // ── Materials ──
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  let pending = 0;
  const art = (src: string) => {
    pending++;
    const tex = loader.load(src, () => {
      pending--;
      if (pending === 0) {
        ready = true;
        events.onReady();
      }
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  };
  let ready = false;

  const grain = paperGrain();
  const board = (map: THREE.Texture | null, color = 0xffffff) =>
    new THREE.MeshStandardMaterial({
      map,
      color,
      roughness: 0.86,
      roughnessMap: grain,
      bumpMap: grain,
      bumpScale: 0.35,
      metalness: 0,
    });
  const front = board(art(images.front));
  const back = board(art(images.back));
  const insideCover = board(art(images.insideCover));
  const insideTray = board(art(images.insideTray));
  const spineArt = art(images.spine);
  const spine = board(spineArt);
  const edge = board(null, 0xe8e5de);
  const darkInside = board(null, 0x1b1b1b);

  const plastic = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.06,
    transmission: 1,
    thickness: 1.2,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    specularIntensity: 1,
    envMapIntensity: 1.4,
  });

  const discTop = new THREE.MeshPhysicalMaterial({
    map: art(images.disc),
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.25,
  });
  const discSilver = new THREE.MeshStandardMaterial({
    color: 0xdfe3e8,
    metalness: 1,
    roughness: 0.16,
  });
  const discClear = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.1,
    transmission: 0.9,
    thickness: 1,
  });

  const tint = new THREE.MeshBasicMaterial({
    map: tintTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  // ── Geometry ──
  // Groups: stage (centres the album on its DOM box) → pose (pointer tilt,
  // flip and scale, about the pivot) → model (offset so the pivot sits at
  // the pose's origin) → parts.
  const stage = new THREE.Group();
  const pose = new THREE.Group();
  const model = new THREE.Group();
  scene.add(stage);
  stage.add(pose);
  pose.add(model);

  const x0 = -W / 2;
  const shadowy = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Back panel. BoxGeometry face order: +x, −x, +y, −y, +z, −z.
  const backBoard = shadowy(
    new THREE.Mesh(new THREE.BoxGeometry(W - T, H, T), [edge, edge, edge, edge, insideTray, back]),
  );
  // The art spans the whole panel; the board starts past the spine's
  // thickness, so shift its UVs to match.
  backBoard.position.set(T / 2, 0, T / 2);
  model.add(backBoard);

  // Tray: raised plate with the well cut out, and the well floor.
  const plateShape = roundedRect(W - T - TRAY_INSET_X * 2, H - TRAY_INSET_Y * 2, 3);
  // The plate sits T/2 right of the panel's centre (past the spine board):
  // shift the well back so it is centred on the panel and the disc.
  plateShape.holes.push(new THREE.Path(wellPath().map((v) => v.setX(v.x - T / 2))));
  const bevel = 0.25;
  const plate = shadowy(
    new THREE.Mesh(
      new THREE.ExtrudeGeometry(plateShape, {
        depth: TRAY_H - bevel * 2,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 3,
        curveSegments: 24,
      }),
      plastic,
    ),
  );
  plate.castShadow = false;
  plate.position.set(T / 2, 0, T + bevel);
  model.add(plate);

  const floor = new THREE.Mesh(
    new THREE.ExtrudeGeometry(new THREE.Shape(wellPath()), { depth: FLOOR_T, bevelEnabled: false }),
    plastic,
  );
  floor.receiveShadow = true;
  floor.position.set(0, 0, T);
  model.add(floor);

  // Rosette hub: a ring of flexible teeth on a short post.
  const hub = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, DISC_T + 1.6, 32), plastic);
  post.rotation.x = Math.PI / 2;
  post.position.z = (DISC_T + 1.6) / 2;
  hub.add(post);
  for (let i = 0; i < 10; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.4, DISC_T + 1.1), plastic);
    const a = (i / 10) * Math.PI * 2;
    tooth.position.set(Math.cos(a) * 6.4, Math.sin(a) * 6.4, (DISC_T + 1.1) / 2);
    tooth.rotation.z = a + Math.PI / 2;
    hub.add(tooth);
  }
  const ringBase = new THREE.Mesh(new THREE.RingGeometry(4.5, 11, 48), plastic);
  ringBase.position.z = 0.15;
  hub.add(ringBase);
  hub.position.set(0, 0, T + FLOOR_T);
  model.add(hub);

  // Disc: positioner (sits on the floor) → lift → slide → spin.
  const discSeat = new THREE.Group();
  discSeat.position.set(0, 0, T + FLOOR_T + 0.05);
  const discLift = new THREE.Group();
  const discSlide = new THREE.Group();
  const discSpin = new THREE.Group();
  discSeat.add(discLift);
  discLift.add(discSlide);
  discSlide.add(discSpin);
  model.add(discSeat);
  {
    const top = new THREE.Mesh(new THREE.RingGeometry(HOLE_R, DISC_R, 160, 1), discTop);
    top.position.z = DISC_T;
    const under = new THREE.Mesh(new THREE.RingGeometry(HOLE_R, DISC_R, 160, 1), discSilver);
    under.rotation.y = Math.PI;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(DISC_R, DISC_R, DISC_T, 160, 1, true),
      discClear,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.z = DISC_T / 2;
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(HOLE_R, HOLE_R, DISC_T, 48, 1, true),
      discClear,
    );
    inner.rotation.x = Math.PI / 2;
    inner.position.z = DISC_T / 2;
    for (const m of [top, under, rim, inner]) {
      m.castShadow = true;
      m.receiveShadow = true;
      discSpin.add(m);
    }
  }

  // Spine + cover: a hinged chain off the back panel's left edge.
  const spineHinge = new THREE.Group();
  spineHinge.position.set(x0, 0, 0);
  model.add(spineHinge);
  const spineBoard = shadowy(
    new THREE.Mesh(new THREE.BoxGeometry(T, H, S), [darkInside, spine, edge, edge, edge, edge]),
  );
  spineBoard.position.set(T / 2, 0, S / 2);
  spineHinge.add(spineBoard);

  const coverHinge = new THREE.Group();
  coverHinge.position.set(0, 0, S);
  spineHinge.add(coverHinge);
  const coverBoard = shadowy(
    new THREE.Mesh(new THREE.BoxGeometry(W - T, H, T), [edge, edge, edge, edge, front, insideCover]),
  );
  coverBoard.position.set(T + (W - T) / 2, 0, -T / 2);
  coverHinge.add(coverBoard);
  const tintPlane = new THREE.Mesh(new THREE.PlaneGeometry(W - T, H), tint);
  tintPlane.position.set(T + (W - T) / 2, 0, 0.05);
  coverHinge.add(tintPlane);

  // Spine art on the −x face: BoxGeometry runs u along +z (back to front)
  // and v up the height there, which is how the strip sits on the sheet.

  // ── State ──
  const wants: DigipakWants = {
    open: false,
    disc: false,
    tint: false,
    rotX: 0,
    rotY: 0,
    k: 0,
    gx: 50,
    gy: 50,
    openScale: 0.5,
    reduced: false,
    intro: false,
  };
  let open = 0; // linear 0–1
  let lift = 0;
  let slide = 0;
  let omega = 0;
  let angle = 0;
  let scrub = 0; // angle still to turn from seeking
  let intro = 0; // 0 = below and tipped, 1 = in place (springs past a little)
  let introVelocity = 0;
  let spunUp = false;
  let tintNow = 0;
  let layout: Layout = { width: 1, height: 1, albumWidth: 1, dx: 0, dy: 0 };
  let raf = 0;
  let last = performance.now();
  let visible = true;

  const pivotClosed = new THREE.Vector3(0, 0, S / 2);
  const pivotOpen = new THREE.Vector3(x0 - S / 2, 0, T / 2);
  const pivot = new THREE.Vector3();

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // Hinge
    const openTarget = wants.open ? 1 : 0;
    open = wants.reduced
      ? openTarget
      : open + Math.sign(openTarget - open) * Math.min(Math.abs(openTarget - open), dt / OPEN_S);
    const o = easeInOut(open);
    spineHinge.rotation.y = (-Math.PI / 2) * o;
    coverHinge.rotation.y = (-Math.PI / 2) * o;

    // Disc: out = lift, slide, spin up; in = spin down, slide back, drop.
    const discWanted = wants.disc && open === 1;
    if (discWanted) {
      if (lift < 1) {
        if (lift === 0) events.onEject();
        lift = wants.reduced ? 1 : Math.min(1, lift + dt / POP_S);
      } else if (slide < 1) {
        slide = wants.reduced ? 1 : Math.min(1, slide + dt / SLIDE_S);
      }
    }
    const spinTarget = discWanted && slide === 1 && !wants.reduced ? OMEGA : 0;
    omega += (spinTarget - omega) * (1 - Math.exp(-dt / SPIN_TAU));
    if (spinTarget === 0 && omega < 0.002) omega = 0;
    if (discWanted && slide === 1 && !spunUp && (wants.reduced || omega > OMEGA * 0.93)) {
      spunUp = true;
      events.onSpunUp();
    }
    if (!discWanted) {
      spunUp = false;
      if (omega > OMEGA * 0.12) {
        // let it wind down first
      } else if (slide > 0) {
        slide = wants.reduced ? 0 : Math.max(0, slide - dt / SLIDE_S);
      } else if (lift > 0) {
        lift = wants.reduced ? 0 : Math.max(0, lift - dt / POP_S);
        if (lift === 0) events.onSeat();
      }
    }
    const scrubStep = scrub * (1 - Math.exp(-dt / SCRUB_TAU));
    scrub -= scrubStep;
    angle -= omega * dt + scrubStep;
    discLift.position.z = DISC_LIFT * easeSine(lift);
    discSlide.position.x = -DISC_SLIDE * easeSine(slide);
    discSpin.rotation.z = angle;

    // Hover tint
    const tf = 1 - Math.exp(-dt / 0.12);
    tintNow += ((wants.tint ? 1 : 0) - tintNow) * tf;
    tint.opacity = tintNow;

    // Pose about the pivot: the box's centre closed, the spine's middle open.
    pivot.lerpVectors(pivotClosed, pivotOpen, o);
    model.position.copy(pivot).multiplyScalar(-1);
    // Entrance: a spring from below, once the art has loaded.
    if (wants.intro && ready) {
      if (wants.reduced) {
        intro = 1;
        introVelocity = 0;
      } else {
        const steps = dt * 60;
        for (let i = 0; i < Math.max(1, Math.round(steps)); i++) {
          introVelocity = (introVelocity + (1 - intro) * 0.022) * 0.83;
          intro += introVelocity;
        }
      }
    }
    const away = 1 - intro;
    canvas.style.opacity = Math.min(1, Math.max(0, intro * 2.5)).toFixed(3);
    canvas.parentElement?.style.setProperty("--intro", Math.min(1, Math.max(0, intro)).toFixed(3));
    pose.position.y = -INTRO_DROP * away;
    pose.rotation.set(
      THREE.MathUtils.degToRad(-wants.rotX + INTRO_TILT * away),
      THREE.MathUtils.degToRad(wants.rotY),
      0,
    );
    const turn = Math.abs(Math.sin(THREE.MathUtils.degToRad(wants.rotY)));
    const scale = THREE.MathUtils.lerp(1, wants.openScale, o) * (1 + wants.k * 0.015 + turn * 0.08);
    pose.scale.setScalar(scale);

    // Key light leans with the pointer.
    const lx = -160 + (wants.gx - 50) * 2.4;
    const ly = 220 - (wants.gy - 50) * 2.4;
    key.position.set(lx, ly, 420);
    key.target.position.set(0, 0, 0);

    renderer.render(scene, camera);
    raf = visible ? requestAnimationFrame(frame) : 0;
  };

  const start = () => {
    if (!raf && visible) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  const setLayout = (next: Layout) => {
    layout = next;
    renderer.setSize(layout.width, layout.height, false);
    const pxPerMm = layout.albumWidth / W;
    const dist = PERSPECTIVE_PX / pxPerMm;
    camera.aspect = layout.width / layout.height;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(layout.height / 2 / PERSPECTIVE_PX));
    camera.position.set(0, 0, dist);
    camera.near = dist / 20;
    camera.far = dist * 4;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    stage.position.set(layout.dx / pxPerMm, -layout.dy / pxPerMm, 0);
    start();
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  });
  io.observe(canvas);

  return {
    /** The playhead moved by `seconds` (a seek): turn the disc with it. */
    scrub(seconds: number) {
      scrub += THREE.MathUtils.clamp(seconds * OMEGA, -SCRUB_MAX, SCRUB_MAX);
    },
    set(next: Partial<DigipakWants>) {
      Object.assign(wants, next);
    },
    setLayout,
    get ready() {
      return ready;
    },
    dispose() {
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      for (const m of [front, back, insideCover, insideTray, spine, edge, darkInside, plastic, discTop, discSilver, discClear, tint]) {
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
        m.dispose();
      }
      grain.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

export type Digipak = ReturnType<typeof createDigipak>;
