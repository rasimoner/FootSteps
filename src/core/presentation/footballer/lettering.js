// Name, numbers, sponsor and crest of one player. The left half of the canvas is the chest (its lower left corner
// holds the shorts number), the right half is the back. Lengths are decimetres on the shirt.
import { CanvasTexture, Color, SRGBColorSpace } from 'three';
import { paintColors } from '../../paint-colors.generated.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { footballer: MODEL } = SIM_VIEW_DATA;
const layout = MODEL.lettering;
const scale = layout.side / layout.decimetres;
const dark = paintColors.paletteSky_12_4, light = paintColors.paletteNeutral_100_8;
const typeface = 'Kit Lettering';

let fontReady;
export function loadLetteringFont() {
  fontReady ??= new FontFace(typeface, `url(${new URL('../santra/narrow.woff', import.meta.url).href})`).load()
    .then(font => { document.fonts.add(font); });
  return fontReady;
}

function brightness(color) {
  const { r, g, b } = new Color(color);
  return .2126 * r + .7152 * g + .0722 * b;
}

// As on a page: the ratio between the light of two colours decides whether one reads on the other.
function contrasts(first, second) {
  const [dim, bright] = [brightness(first), brightness(second)].sort((a, b) => a - b);
  return (bright + .05) / (dim + .05) > layout.readable;
}
const against = color => brightness(color) > .3 ? dark : light;

// A patterned shirt needs an outlined number, a plain one takes the club's second colour when it reads.
export function letteringColors(kit) {
  if (kit.design || kit.stripes) return { ink: light, outline: dark };
  return { ink: contrasts(kit.shirt, kit.stripe) ? kit.stripe : against(kit.shirt) };
}

const across = x => (x + layout.decimetres / 2) * scale;
const down = y => layout.side - (y - layout.bottom) * scale;

// Letters without an outline are thickened with their own ink, so they carry as far as a printed number does.
function write(paint, text, { x, y, size, width, ink, outline }) {
  paint.font = `${size}px "${typeface}", "Arial Narrow", sans-serif`;
  paint.strokeStyle = outline ?? ink;
  paint.lineWidth = size * (outline ? layout.outline : layout.weight);
  paint.strokeText(text, x, y, width);
  paint.fillStyle = ink;
  paint.fillText(text, x, y, width);
}

function writeOnShirt(paint, text, { place, colors, offset = 0 }) {
  write(paint, text, { ...colors, x: offset + across(0), y: down(place.baseline), size: place.size * scale, width: place.width * scale });
}

function shieldPath(paint, size) {
  paint.beginPath();
  paint.moveTo(-size, -size * 1.12);
  paint.lineTo(size, -size * 1.12);
  paint.lineTo(size, size * .1);
  paint.quadraticCurveTo(size * .86, size * .95, 0, size * 1.34);
  paint.quadraticCurveTo(-size * .86, size * .95, -size, size * .1);
  paint.closePath();
}

const crestTurn = { h: Math.PI / 2, d: Math.PI / 4, v: 0 };

function paintCrest(paint, { colors, pattern, initials }) {
  const size = layout.crest.size * scale;
  paint.save();
  paint.translate(across(layout.crest.x), down(layout.crest.y));
  shieldPath(paint, size);
  paint.save();
  paint.clip();
  paint.rotate(crestTurn[pattern] ?? 0);
  paint.fillStyle = colors[0];
  paint.fillRect(-size * 2, -size * 2, size * 2, size * 4);
  paint.fillStyle = colors[1];
  paint.fillRect(0, -size * 2, size * 2, size * 4);
  paint.restore();
  paint.lineWidth = size * .2;
  paint.strokeStyle = light;
  paint.stroke();
  write(paint, initials, { x: 0, y: size * .42, size: size * 1.05, width: size * 1.6, ink: light, outline: dark });
  paint.restore();
}

function paintShortsNumber(paint, { kit, number }) {
  const { size, baseline, width, height } = layout.shortsNumber;
  const box = { width: width * layout.side, height: height * layout.side };
  write(paint, number, { x: box.width / 2, y: layout.side - baseline * box.height, size: size * box.height, width: box.width * .94, ink: against(kit.shorts) });
}

function print({ kit, no, name }, canvas) {
  canvas.width = layout.side * 2;
  canvas.height = layout.side;
  const paint = canvas.getContext('2d'), number = String(no ?? ''), colors = letteringColors(kit);
  paint.textAlign = 'center';
  paint.lineJoin = 'round';
  if (!kit.glove) writeOnShirt(paint, layout.sponsor.text, { place: layout.sponsor, colors });
  writeOnShirt(paint, number, { place: layout.chestNumber, colors });
  writeOnShirt(paint, (name ?? '').toLocaleUpperCase('tr'), { place: layout.name, colors, offset: layout.side });
  writeOnShirt(paint, number, { place: layout.backNumber, colors, offset: layout.side });
  if (kit.crest) paintCrest(paint, kit.crest);
  paintShortsNumber(paint, { kit, number });
}

export function letteringTexture(actor) {
  const canvas = document.createElement('canvas'), texture = new CanvasTexture(canvas);
  print(actor, canvas);
  Object.assign(texture, { colorSpace: SRGBColorSpace, premultiplyAlpha: true, anisotropy: 4 });
  return texture;
}

// the same shirt with the name and the number he has now
export function reprint(texture, actor) {
  print(actor, texture.image);
  texture.needsUpdate = true;
}
