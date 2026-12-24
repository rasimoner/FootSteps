/* One footballer by himself, exactly as the match draws him, on a canvas that shows whatever lies behind it. The player
   editor stands him next to its form, so the man changes while he is being set. */
import { Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import PLAYER_MIRROR from '../../../data/player-mirror.json';
import { lookOf } from '../../players/face-look.js';
import { changeFace, dressFootballer, facesReady, loadFootballerModel, printShirt, shapeFootballer } from '../footballer/footballer-model.js';
import { daylight } from '../match3d/newview/daylight.js';
import { fetchRig } from '../match3d/newview/rig.js';
import { createRuntime } from '../match3d/newview/runtime.js';
import { releaseCareerActor } from '../sim/roster-model-detail.js';

const { fieldOfView, views, settlePerSecond, framesPerSecond, maximumPixelRatio, shadow } = PLAYER_MIRROR;
const LONGEST_STEP = .1, EARLY_MS = 2;

function createRenderer(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, maximumPixelRatio));
  Object.assign(renderer.shadowMap, { enabled: true, type: PCFShadowMap });
  renderer.outputColorSpace = SRGBColorSpace;
  return renderer;
}

// the light of the pitch, and a floor that shows nothing but his shadow
function createRoom() {
  const scene = new Scene(), { sky, sun } = daylight(), { half } = shadow;
  sun.shadow.mapSize.setScalar(shadow.size);
  sun.shadow.normalBias = shadow.normalBias;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 160 });
  sun.target.position.set(0, 1, 0);
  sun.position.y += 1;
  const floor = new Mesh(new PlaneGeometry(6, 6), new ShadowMaterial({ opacity: shadow.strength }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(sky, sun, sun.target, floor);
  return scene;
}

const outfitOf = ({ key, kit }) => JSON.stringify([key, kit]);

function closest({ body }) {
  const { levels, surface, lining, hair } = body.userData.portraitDetail, near = levels.at(-1);
  body.userData.portraitDetail.level = levels.length - 1;
  body.geometry = lining.geometry = near.body;
  surface.geometry = near.head;
  lining.visible = true;
  if (hair) hair.visible = true;
}

const playerFor = ({ key, face, name, number, kit, keeper }) => ({ key, id: key, side: 'user', name, no: number ?? '', wornFace: face,
  role: keeper ? 'GK' : 'ST', keeper, kit });

function newcomer(runtime, model, look) {
  runtime.players.length = 0;
  const actor = runtime.addPlayer(playerFor(look));
  dressFootballer(actor, model, look);
  closest(actor);
  actor.A.idle.setEffectiveWeight(1);
  return actor;
}

// Whoever stands in the room: one man at a time.
function createSitter(scene, { rig, model }) {
  let actor = null, outfit = null;
  // What was worn before hands its shaders on: it is only given back once the next picture has been drawn.
  const worn = [], runtime = createRuntime({ scene, rig, ramp: null });
  function release(man) {
    scene.remove(man.model);
    releaseCareerActor(man.body);
  }
  function clear() { while (worn.length) worn.pop()(); }
  function dress(look) {
    const former = actor;
    if (former) {
      former.model.visible = false;
      worn.push(() => release(former));
    }
    actor = newcomer(runtime, model, look);
  }
  // the same man in the same shirt, which takes no time worth speaking of
  function alter(look) {
    const { name, no, wornFace } = playerFor(look);
    if (name !== actor.name || no !== actor.no) printShirt(Object.assign(actor, { name, no }));
    if (wornFace !== actor.wornFace) {
      worn.push(changeFace(actor, model, wornFace));
      actor.wornFace = wornFace;
    }
    shapeFootballer(actor, look.stature);
  }
  return {
    get actor() { return actor; },
    clear,
    leave() { clear(); if (actor) release(actor); },
    // his face is changed once its layers are here, so he is never seen without it
    wear(look) {
      if (!facesReady(lookOf(look.face))) return false;
      clear();
      if (outfitOf(look) === outfit) alter(look); else dress(look);
      outfit = outfitOf(look);
      return true;
    },
  };
}

const distanceFor = height => height / 2 / Math.tan(fieldOfView * Math.PI / 360);
const shortestTurn = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

// Where the camera goes: straight in front of the middle of what is looked at, moving there softly.
function createEye(camera) {
  const head = new Vector3(), now = { ...views.whole, side: 0 }, wanted = { ...now };
  let view = views.whole;
  return {
    look(name) { view = views[name]; wanted.turn = view.turn; wanted.height = view.height; },
    turnBy(angle) { wanted.turn += angle; now.turn += angle; },
    settle(actor, seconds) {
      actor.bones.Head.getWorldPosition(head);
      Object.assign(wanted, view.middle ? { side: 0, middle: view.middle } : { side: head.x, middle: head.y + view.aboveHeadBone * actor.model.scale.y });
      const part = 1 - Math.exp(-settlePerSecond * seconds);
      now.turn += shortestTurn(wanted.turn - now.turn) * part;
      for (const name of ['side', 'middle', 'height']) now[name] += (wanted[name] - now[name]) * part;
      actor.model.rotation.y = now.turn;
      camera.position.set(now.side, now.middle, distanceFor(now.height));
    },
  };
}

function fit(renderer, camera) {
  const { domElement: canvas } = renderer, { clientWidth: width, clientHeight: height } = canvas, ratio = renderer.getPixelRatio();
  if (!width || !height) return false;
  if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  return true;
}

// The seconds since the last picture, or null while it is too early for the next one.
function createPace() {
  let last = null;
  return time => {
    if (last !== null && time - last < 1000 / framesPerSecond - EARLY_MS) return null;
    const seconds = last === null ? 0 : Math.min(LONGEST_STEP, (time - last) / 1000);
    last = time;
    return seconds;
  };
}

function createPicture(canvas, assets) {
  const renderer = createRenderer(canvas), scene = createRoom(), camera = new PerspectiveCamera(fieldOfView, 1, .1, 60);
  const sitter = createSitter(scene, assets), eye = createEye(camera), calm = matchMedia('(prefers-reduced-motion: reduce)');
  camera.layers.enable(1);
  return {
    sitter, eye,
    draw(seconds) {
      if (!sitter.actor || !fit(renderer, camera)) return false;
      sitter.actor.mixer.update(calm.matches ? 0 : seconds);
      eye.settle(sitter.actor, calm.matches ? Infinity : seconds);
      renderer.render(scene, camera);
      sitter.clear();
      return true;
    },
    release() {
      sitter.leave();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

/* Opens the mirror on a canvas; resolves with null when the device cannot draw it. `onShown` is called with the first
   picture. It draws while the canvas can be seen, and gives the graphics memory back once it has left the page.
     wear({ key, face, name, number, kit, keeper, stature })   who is seen
     look('whole' | 'face' | 'back'), turnBy(radians)           how
     closed                                                     whether it has left the page */
export async function openPlayerMirror(canvas, onShown) {
  const [rig, model] = await Promise.all([fetchRig(), loadFootballerModel()]), pace = createPace();
  let picture, next = null, shown = false, seen = true, closed = false;
  try { picture = createPicture(canvas, { rig, model }); } catch { return null; }
  const { sitter, eye } = picture, watch = new IntersectionObserver(entries => { seen = entries.at(-1).isIntersecting; });
  function close() {
    if (closed) return;
    closed = true;
    watch.disconnect();
    picture.release();
  }
  function draw(seconds) {
    if (next && sitter.wear(next)) next = null;
    if (!picture.draw(seconds) || shown) return;
    shown = true;
    onShown();
  }
  function frame(time) {
    if (closed || !canvas.isConnected) { close(); return; }
    requestAnimationFrame(frame);
    const seconds = seen ? pace(time) : null;
    if (seconds !== null) draw(seconds);
  }
  watch.observe(canvas);
  canvas.addEventListener('webglcontextlost', close);
  requestAnimationFrame(frame);
  return { wear(look) { next = look; }, look: eye.look, turnBy: eye.turnBy, get closed() { return closed; } };
}
