// The shirt hangs like cloth: no waist drawn in like a belt, and no point of it without a direction to be lit from.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const BODY = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src/assets/models/footballer-body.json'), 'utf8'));
const SHIRT = 1, SLEEVE = 30, LEVELS = ['near', 'middle', 'far'];
const unpack = (name, Kind) => { const bytes = Buffer.from(BODY[name], 'base64'); return new Kind(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)); };
const positions = unpack('positions', Int16Array), normals = unpack('normals', Int8Array), fields = unpack('fields', Int8Array), parts = unpack('parts', Uint8Array);
const place = point => [0, 1, 2].map(axis => positions[point * 3 + axis] / 10000);
const trunk = [...parts.keys()].filter(point => parts[point] === SHIRT && fields[point * 2 + 1] < SLEEVE);

// Half his width at a height, as somebody behind or before him sees it.
function halfWidthAt(height) {
  const near = trunk.map(place).filter(([, y]) => Math.abs(y - height) < .02);
  return Math.max(...near.map(([x]) => Math.abs(x)));
}

test('between the chest and the hem the shirt is never drawn in like a belt', () => {
  const chest = halfWidthAt(1.24), hem = halfWidthAt(1);
  for (let height = 1.04; height < 1.21; height += .02) {
    const straight = hem + (chest - hem) * (height - 1) / .24;
    assert.ok(halfWidthAt(height) > straight - .008, `${height.toFixed(2)} m: ${halfWidthAt(height).toFixed(3)} m instead of ${straight.toFixed(3)} m`);
  }
});

test('every point of every level of detail knows which way it faces', () => {
  for (const level of LEVELS) {
    for (const point of new Set(unpack(level, Uint16Array))) {
      const [x, y, z] = normals.subarray(point * 3, point * 3 + 3);
      assert.ok(Math.hypot(x, y, z) > 110, `${level}: point ${point} has no normal`);
    }
  }
});

test('the triangles of the hanging shirt face the way their points do', () => {
  for (const level of LEVELS) {
    const corners = unpack(level, Uint16Array), shirt = new Set(trunk);
    let all = 0, against = 0;
    for (let at = 0; at < corners.length; at += 3) {
      const triangle = [...corners.subarray(at, at + 3)];
      if (!triangle.every(point => shirt.has(point))) continue;
      const [a, b, c] = triangle.map(place), u = b.map((value, axis) => value - a[axis]), v = c.map((value, axis) => value - a[axis]);
      const facing = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const told = [0, 1, 2].map(axis => triangle.reduce((sum, point) => sum + normals[point * 3 + axis], 0));
      all++;
      if (facing.reduce((sum, value, axis) => sum + value * told[axis], 0) < 0) against++;
    }
    assert.ok(all > 100 && against / all < .01, `${level}: ${against} of ${all} face the other way`);
  }
});
