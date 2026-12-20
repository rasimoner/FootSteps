import { paintColors } from '../../paint-colors.generated.js';
import * as T from 'three';
import RIG from './rig.json';
import SANTRA_DEMO from '../../../data/santra-demo.json';
import { footballerBody } from './footballer-body.js';

const { sin, cos, PI } = Math;

function paintKit(c, home, keeper) {
  c.fillStyle = keeper ? paintColors.paletteMint_42 : home ? paintColors.paletteRose_40 : paintColors.paletteSky_19_2;
  c.fillRect(0, 0, 512, 320);
  c.fillStyle = keeper ? paintColors.paletteMint_49_2 : home ? paintColors.paletteCoral_54 : paintColors.paletteAmber_57_9;
  if (home) c.fillRect(128, 0, 256, 320);
  else if (!keeper) for (let i = 0; i < 512; i += 64) c.fillRect(i + 16, 0, 32, 320);
  if (!home && !keeper) {
    c.fillStyle = paintColors.paletteSky_19_2;
    c.fillRect(304, 54, 160, 190);
  }
  c.fillStyle = paintColors.paletteNeutral_100_39; c.fillRect(0, 310, 16, 10);
}

function shirt(player, name) {
  const home = player.teamId === 'home', keeper = player.slot === 'GK';
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 320;
  const c = canvas.getContext('2d');
  paintKit(c, home, keeper);
  c.drawImage(document.getElementById(home ? 'gs' : 'fb'), 154, 64, 33, 40);
  lettering(c, player, name);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function lettering(c, { number, teamId }, name) {
  c.textAlign = 'center';
  c.shadowColor = paintColors.paletteSky_10_4; c.shadowBlur = 5;
  c.font = '150px Narrow'; c.fillText(number, 384, 228, 125);
  c.font = '28px Sans'; c.fillText(name, 384, 90, 130);
  c.font = '34px Narrow'; c.fillText(teamId === 'away' ? 'FENER' : 'RAMS', 128, 154, 142);
}

export function makeFootballer(player, index, full = false) {
  const home = player.teamId === 'home';
  const style = player.slot === 'GK' ? 13 : home ? index % 6 : 6 + index % 7;
  const name = home ? SANTRA_DEMO.names[index] : full ? SANTRA_DEMO.derby.awayNames[index] : 'FENERBAHÇE';
  const mesh = footballerBody(style, shirt(player, name));
  const bones = mesh.skeleton.bones;
  return { mesh, bones, name, stride: 0 };
}

function poseLeg(bones, leg, motion) {
  const wave = sin(motion.phase) * leg.s;
  const kick = leg.s > 0 ? motion.kick : 0;
  const swing = Math.max(0, cos(motion.phase) * leg.s);
  const bend = .22 + motion.run * swing * .93 + kick * .18;
  const lift = .11 + wave * motion.run * .62 + kick * .92;
  bones[leg.thigh].rotation.set(-lift, 0, leg.s * .055);
  bones[leg.calf].rotation.x = bend;
  bones[leg.ankle].rotation.x = lift - bend + swing * motion.run * .41;
}

export function poseFootballer(actor, sample, kick) {
  const { mesh, bones } = actor;
  const distance = mesh.position.distanceTo(sample.position);
  const speed = Math.hypot(sample.velocity.x, sample.velocity.z);
  actor.stride += distance < 2 ? distance * PI / (.75 + .12 * speed) : 0;
  const run = Math.min(1, speed / 5);
  mesh.position.copy(sample.position);
  mesh.rotation.y = sample.heading;
  bones[0].position.y = .926 + run * (.038 * Math.abs(sin(actor.stride)) - .024);
  bones[1].rotation.set(.04 + run * .19, .13 * sin(actor.stride) * run, -.07 * kick);
  bones[2].rotation.x = -.08 * run;
  for (const leg of RIG.legs) poseLeg(bones, leg, { phase: actor.stride, run, kick });
  for (const arm of RIG.arms) {
    bones[arm.upper].rotation.set(.15 + arm.s * sin(actor.stride) * run * .78, 0, arm.s * (.16 + kick * .53));
    bones[arm.lower].rotation.x = -.37 - run * .83;
  }
}
