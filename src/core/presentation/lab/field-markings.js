import { paintColors } from '../../paint-colors.generated.js';
import MATCH_SIM_DATA from '../../../data/match-sim.json';

export function laboratoryPitchMarkup() {
  const pitch = MATCH_SIM_DATA.pitch;
  const centerX = pitch.width / 2;
  const centerY = pitch.length / 2;
  return `<defs><pattern id="grass" width="${pitch.width}" height="${pitch.length / 10}" patternUnits="userSpaceOnUse"><rect width="${pitch.width}" height="${pitch.length / 10}" fill="${paintColors.paletteCyan_17}"/><rect width="${pitch.width}" height="${pitch.length / 20}" fill="${paintColors.paletteCyan_18_2}"/></pattern><marker id="velocity-arrow" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4" fill="${paintColors.paletteMint_84_3}"/></marker></defs>
    <rect x="-4" y="-6" width="76" height="117" fill="${paintColors.paletteCyan_12_3}"/><rect width="${pitch.width}" height="${pitch.length}" fill="url(#grass)"/>
    <g fill="none" stroke="${paintColors.paletteGreen_62}" stroke-width=".22" opacity=".7"><rect width="${pitch.width}" height="${pitch.length}"/>
    <path d="M0,${centerY} H${pitch.width}"/><circle cx="${centerX}" cy="${centerY}" r="${pitch.centerCircleRadius}"/>
    ${penaltyBoxMarkup(0, pitch.penaltyDepth)}${penaltyBoxMarkup(pitch.length - pitch.penaltyDepth, pitch.penaltyDepth)}${goalAreaMarkup(0)}${goalAreaMarkup(pitch.length - pitch.goalAreaDepth)}
    <rect x="${(pitch.width - pitch.goalWidth) / 2}" y="-1.8" width="${pitch.goalWidth}" height="1.8"/><rect x="${(pitch.width - pitch.goalWidth) / 2}" y="${pitch.length}" width="${pitch.goalWidth}" height="1.8"/></g>
    <circle cx="${centerX}" cy="${centerY}" r=".35" fill="${paintColors.paletteGreen_74}"/>`;
}

function penaltyBoxMarkup(top, depth) {
  const pitch = MATCH_SIM_DATA.pitch;
  return `<rect x="${(pitch.width - pitch.penaltyWidth) / 2}" y="${top}" width="${pitch.penaltyWidth}" height="${depth}"/>`;
}

export function toLabFieldPoint(position) {
  return { x: MATCH_SIM_DATA.pitch.width / 2 + position.y, y: MATCH_SIM_DATA.pitch.length / 2 - position.x };
}

function goalAreaMarkup(top) {
  const pitch = MATCH_SIM_DATA.pitch;
  return `<rect x="${(pitch.width - pitch.goalAreaWidth) / 2}" y="${top}" width="${pitch.goalAreaWidth}" height="${pitch.goalAreaDepth}"/>`;
}
