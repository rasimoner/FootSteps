import { paintColors } from '../../paint-colors.generated.js';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { createMatchArrival } from './match-intro-arrival.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { entrance } = SIM_VIEW_DATA.matchIntro;

export function createMatchIntroSet({ scene, openingRig }) {
  const tunnel = buildTunnel();
  let arrival;
  tunnel.visible = false;
  scene.add(tunnel);
  return {
    get exterior() { return arrival?.scene; },
    setClub(club) {
      arrival ??= createMatchArrival(openingRig);
      arrival.setClub(club);
    },
    show(beat) {
      tunnel.visible = beat?.name === 'tunnel';
      if (beat?.name === 'exterior') arrival?.move(beat.progress);
    },
  };
}

function box(group, size, { position, color, emissive }) {
  const material = new MeshStandardMaterial({ color, emissive: emissive ?? paintColors.paletteNeutral_0_3, emissiveIntensity: emissive ? 1.2 : 0, roughness: .83 });
  const mesh = new Mesh(new BoxGeometry(...size), material);
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

function buildTunnel() {
  const group = new Group(), depth = entrance.back - entrance.front;
  const middle = (entrance.back + entrance.front) / 2, h = entrance.height, w = entrance.width;
  box(group, [w, .08, depth], { position: [0, .01, middle], color: paintColors.paletteSky_30 });
  box(group, [w + .55, .25, depth], { position: [0, h, middle], color: paintColors.paletteSky_17_7 });
  for (const side of [-1, 1]) buildTunnelWall(group, side, { depth, middle, h, w });
  for (let index = 0; index < entrance.lightRibs; index++) ceilingStrip(group, entrance.front + depth * (index + .5) / entrance.lightRibs);
  return group;
}

function buildTunnelWall(group, side, { depth, middle, h, w }) {
  box(group, [.24, h, depth], { position: [side * w / 2, h / 2, middle], color: paintColors.paletteSky_26_2 });
  box(group, [.28, .14, depth], { position: [side * w / 2, .61, middle], color: paintColors.paletteAmber_33, emissive: paintColors.paletteCoral_22 });
  box(group, [.5, h, .53], { position: [side * w / 2, h / 2, entrance.front], color: paintColors.paletteSky_14_4 });
}

function ceilingStrip(group, z) {
  box(group, [entrance.width * .66, .07, .10], { position: [0, entrance.height - .18, z], color: paintColors.paletteNeutral_100_8, emissive: paintColors.paletteAmber_79 });
}
