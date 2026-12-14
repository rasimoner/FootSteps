import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { R } from '../../random.js';

export function stands(name) {
  const bowl = SIM_VIEW_DATA.crowd[name];
  return bowl.rows.map((rows, side) => {
    const end = side === 1 || side === 2;
    const yaw = [0, Math.PI / 2, -Math.PI / 2, Math.PI][side];
    return { side, rows, yaw, rise: bowl.rises[side], reach: end ? bowl.width : bowl.length,
      offset: end ? bowl.length : bowl.width, aisle: bowl.aisleInterval, visitors: bowl.visitors };
  });
}

function sector(stand, along) {
  const { visitors } = stand;
  if (stand.side !== visitors.side) return 'home';
  const coordinate = -along;
  if (coordinate > visitors.from) return 'away';
  return coordinate < visitors.from - visitors.gap ? 'home' : 'gap';
}

function place(stand, row, column) {
  const along = (column + .5 + row % 2 * .36) * SIM_VIEW_DATA.crowd.seatWidth;
  const depth = SIM_VIEW_DATA.crowd.rowDepth * row, sin = Math.sin(stand.yaw), cos = Math.cos(stand.yaw);
  if (Math.abs(along) > stand.reach + depth - .3) return null;
  const group = sector(stand, along);
  if (group === 'gap') return null;
  return { x: along * cos - (stand.offset + depth) * sin, y: SIM_VIEW_DATA.crowd.platform + row * stand.rise,
    z: -along * sin - (stand.offset + depth) * cos, row, away: group === 'away' };
}

function populate(stand, random, blocks) {
  for (let row = 0; row < stand.rows; row++) {
    const columns = Math.ceil((stand.reach + row * SIM_VIEW_DATA.crowd.rowDepth) / SIM_VIEW_DATA.crowd.seatWidth);
    const band = Math.floor((row - SIM_VIEW_DATA.crowd.nearRows) / SIM_VIEW_DATA.crowd.blockRows);
    for (let col = -columns; col < columns; col++) {
      const section = Math.floor((col + stand.aisle / 2) / stand.aisle);
      if (Math.abs(col - section * stand.aisle + .5) > stand.aisle / 2 - 1) continue;
      const seat = place(stand, row, col);
      if (!seat) continue;
      const key = [stand.side, section, band].join('/');
      if (!blocks.has(key)) blocks.set(key, { side: stand.side, yaw: stand.yaw, front: band < 0, seats: [] });
      seat.seed = random();
      seat.style = random();
      seat.flag = row > 0 && random() < (seat.away ? .033 : .012);
      blocks.get(key).seats.push(seat);
    }
  }
}

// This stream belongs to the stands exclusively. Replays and rebuilds never consume match dice.
export function terraceLayout(name) {
  const blocks = new Map(), random = R(SIM_VIEW_DATA.crowd.seed);
  for (const stand of stands(name)) populate(stand, random, blocks);
  return [...blocks.values()];
}
