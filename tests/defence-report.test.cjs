const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeDefence } = require('../tools/defence-report/summary.cjs');

const moment = fields => ({ ballDepth: 30, spread: 4, boxGaps: [], carrierGap: 2, atTheBall: 1, coverGap: 6, ...fields });

test('the defence report says how deep the back line is spread, in the middle and in the worst tenth', () => {
  const { 'back line': line } = summarizeDefence({ shape: Array.from({ length: 11 }, (_, index) => moment({ spread: index })), crosses: [], losses: [] });
  assert.deepEqual([line.all.moments, line.all['spread median m'], line.all['spread worst tenth m']], [11, 5, 9]);
});

test('the defence report parts the back line by how far the ball is from the goal', () => {
  const { 'back line': line } = summarizeDefence({ shape: [moment({ ballDepth: 10 }), moment({ ballDepth: 20 }), moment({ ballDepth: 25 }), moment({ ballDepth: 45 })], crosses: [], losses: [] });
  assert.deepEqual(['ball in the box depth', 'ball before the box', 'ball farther'].map(name => line[name].moments), [1, 2, 1]);
});

test('the defence report counts who is free in the box and who is at the man with the ball', () => {
  const { 'box and ball': counted } = summarizeDefence({ shape: [moment({ boxGaps: [1, 5] }), moment({ boxGaps: [2, 2], carrierGap: 7, atTheBall: 0 }), moment({ atTheBall: 3 }), moment({ carrierGap: null, atTheBall: null, coverGap: null })], crosses: [], losses: [] });
  assert.deepEqual(counted.all, { 'attackers in the box': 4, 'free in the box %': 25, 'nobody at the carrier %': 33.3, 'three or more at the carrier %': 33.3, 'nobody behind the presser %': 0 });
});

test('the defence report says how often each spot a cross goes to has a man', () => {
  const { 'ball where a cross comes from': crosses } = summarizeDefence({ shape: [moment()], crosses: [{ near: 1, spot: 2, far: 9 }, { near: 5, spot: 1, far: 2 }], losses: [] });
  assert.deepEqual(crosses.all, { moments: 2, 'near post %': 50, 'penalty spot %': 100, 'far post %': 50, 'all three %': 0 });
});

test('the defence report tells how each kind of team answers the loss of the ball', () => {
  const loss = fields => ({ press: 'Normal', approach: 'Dengeli', atHim: null, wonBack: false, behindBall: 6, ...fields });
  const { 'after losing the ball': losses } = summarizeDefence({ shape: [moment()], crosses: [], losses: [loss({ press: 'Yüksek', atHim: 1, wonBack: true, behindBall: null }), loss({ press: 'Yüksek', atHim: 3 }), loss({ approach: 'Kontra', behindBall: 9 })] });
  assert.deepEqual(losses['presses high'], { losses: 2, 'somebody at him within two seconds %': 50, 'won back %': 50, 'men behind the ball after four seconds': 6 });
  assert.equal(losses['plays on the counter']['men behind the ball after four seconds'], 9);
});
