/* Career questions sit in the tray above the tab bar, so the question and its answers are on screen
   without scrolling (tests/smoke/career-layout.mjs measures it on phone sizes). The day's decision
   has used the tray since V7.6; the academy talk and the transfer talk use the same tray. Only the
   day's decision folds away: the others are the screen's whole point, and folding redraws the home screen. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function career() {
  const g = loadGame({ quiet: true });
  g.click('newCareer');
  return g;
}
const tray = html => html.match(/<section class="[^"]*decisiontray[^"]*"[\s\S]*?<\/section>/)?.[0] ?? '';

test('the day\'s decision stays in a foldable tray', () => {
  const g = career(), shown = tray(g.html());
  assert.match(shown, /data-action="toggleDecisionTray"/);
  assert.equal((shown.match(/data-action="choose"/g) || []).length, g.api.S.event.choices.length);
});

test('the academy talk asks its question in the tray, with every answer', () => {
  const g = career();
  g.click('goMain', { section: 'academy' });
  g.click('academyMeeting');
  const shown = tray(g.html());
  assert.match(shown, /gerçekten A takımla mı çalışacağım/);
  assert.equal((shown.match(/data-action="promoteV6"/g) || []).length, 3);
  assert.match(shown, /data-action="showAcademy"/, 'the way back to the academy list is one of the answers');
  assert.doesNotMatch(shown, /toggleDecisionTray/);
  assert.match(g.html(), /class="?bottomnav/);
});

test('the transfer talk puts the offer and both answers in the tray', () => {
  const g = career();
  g.click('goMain', { section: 'transfer' });
  g.click('showMarketProfile');
  g.click('v6Talk');
  const shown = tray(g.html());
  assert.match(shown, /KARŞI TEKLİF/);
  assert.match(shown, /data-action="v6Sign"/);
  assert.match(shown, /data-action="transferPosition"/);
  assert.doesNotMatch(shown, /toggleDecisionTray/);
});
