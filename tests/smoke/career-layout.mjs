/* Career questions on a phone: the question and every answer must be on screen without scrolling.
   Builds on the decision tray (V7.6): every career screen that asks the manager something is opened on
   common phone sizes, and the lowest answer is measured against the lowest visible line (the tab bar, or
   the tray when the question sits on the page under it). The tray itself must not need its own scroll.
   Content is the longest the game can produce (press questions and answers, player meetings), so a shorter
   real question fits whenever this one does.
   node --experimental-vm-modules tests/smoke/career-layout.mjs [dist]
   CAREER_LAYOUT_REPORT=file.json  writes every measurement
   CAREER_LAYOUT_SHOTS=folder      saves what each screen shows before any scroll (JPEG) */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const require = createRequire(import.meta.url);
const { loadGame } = require('../support/game.cjs');
const api = loadGame({ skip: ['main.js'], quiet: true }).api;

const PHONES = [
  { name: 'iPhone SE (1st)', width: 320, height: 568 },
  { name: 'iPhone SE', width: 375, height: 667 },
  { name: 'iPhone 14', width: 390, height: 844 },
  { name: 'iPhone 14 Pro Max', width: 430, height: 932 },
];
const LONG_CLUB = 'Kuzey Yıldızı Gençlik Spor';
const LONG_PLAYER = 'Alexandre Montenegro';
const longestContext = {
  r: [LONG_CLUB, 80, 'high', 80, 0, 0, 0, 0, 85], margin: 3, goals: 3, shots: 12, substitutions: 3, winStreak: 4, lossStreak: 4,
  opponent: LONG_CLUB, star: { name: LONG_PLAYER }, young: { name: LONG_PLAYER }, tired: { name: LONG_PLAYER }, injured: { name: LONG_PLAYER },
  newcomer: { name: LONG_PLAYER }, keeper: { name: LONG_PLAYER }, scorer: { name: LONG_PLAYER }, lowRated: { name: LONG_PLAYER },
};
const textLength = event => event.text.length + event.choices.reduce((sum, choice) => sum + choice[0].length, 0);
const longest = events => events.reduce((best, event) => textLength(event) > textLength(best) ? event : best);

function longestPress() {
  return longest(api.PRE_PRESS.map(([, , prompt, answers]) => ({ kind: 'press', title: 'Maç Öncesi Basın Toplantısı', speaker: 'Muhabir',
    text: prompt(longestContext), choices: answers.map((answer, i) => [answer, 'press' + i]) })));
}
function longestPostPress() {
  return longest(api.POST_PRESS.map(([, , , prompt, answers]) => ({ kind: 'postpress', title: 'Maç Sonu Basın Toplantısı', speaker: 'Muhabir',
    text: prompt(longestContext), choices: answers.map((answer, i) => [answer, 'post' + i]) })));
}
function longestMeeting() {
  const player = { name: LONG_PLAYER, age: 19, pos: 'OOS/SĞK' };
  return longest(api.PLAYER_MEETINGS.map(([, , utterance]) => ({ kind: 'meeting', player: 1, meetingKind: 'role', title: `${LONG_PLAYER} kapını çalıyor`, speaker: LONG_PLAYER,
    text: utterance(player), choices: [['Seni dinliyorum; birlikte bir plan yapalım.', 'meeting:1:support'], ['Sahadaki performansınla cevap ver.', 'meeting:1:challenge'], ['Şimdilik takımın ihtiyacına göre karar vereceğim.', 'meeting:1:honest']] })));
}
const officeDay = { kind: 'office', title: 'Teknik Ekip Toplantısı', text: 'Yardımcın rakip analizini masaya bırakıyor. Maç planını netleştirmek için zamanın var.',
  choices: [['Rakibi analiz et.', 'analysis'], ['Oyuncularla ilgilen.', 'squad'], ['Maç planına geç.', 'plan']] };
const transferDesk = { kind: 'transfer', player: 1, title: 'Transfer Masası', speaker: 'Sportif Direktör',
  text: `${LONG_CLUB}, ${LONG_PLAYER} için 12,5 milyon € teklif etti. Oyuncunun temsilcisi de durumdan haberdar.`,
  choices: [['15 milyon € karşı teklif yap.', 'counter'], ['Teklifi reddet.', 'reject'], ['12,5 milyon € kabul et.', 'accept']] };

const TRAY = { question: '.decisiontray .traybody p', choices: '.decisiontray .traychoices button', tray: true };
const SCREENS = [
  { name: 'first career decision', open: page => openCareer(page), ...TRAY },
  { name: 'pre-match press (longest)', open: page => openEvent(page, longestPress()), ...TRAY },
  { name: 'post-match press (longest)', open: page => openEvent(page, longestPostPress()), ...TRAY },
  { name: 'player meeting (longest)', open: page => openEvent(page, longestMeeting()), ...TRAY },
  { name: 'office day', open: page => openEvent(page, officeDay), ...TRAY },
  { name: 'transfer desk', open: page => openEvent(page, transferDesk), ...TRAY },
  { name: 'academy talk', open: page => openScreen(page, 'academyMeeting', career => career.v6.academy[0].id), ready: '.dialogue',
    question: '.dialogue p', choices: '.dialogue button' },
  { name: 'transfer talk', open: page => openScreen(page, 'v6Talk', career => career.v6.transferPool[0].id), ready: '.negotiationhero',
    question: '.negotiationhero + .card p', choices: '.negotiationhero + .card button' },
];

let server, careerSave = null;
const savedCareer = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), api.SAVE_KEY);

async function openCareer(page) {
  await page.goto(server.url);
  if (careerSave) { await page.evaluate(([key, value]) => localStorage.setItem(key, value), [api.SAVE_KEY, careerSave]); await page.reload(); return; }
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('[data-action="newCareer"]').click();
  await page.waitForSelector('.decisiontray');
  careerSave = JSON.stringify(await savedCareer(page));
}
async function openEvent(page, event) {
  await openCareer(page);
  await page.evaluate(([key, value]) => { const career = JSON.parse(localStorage.getItem(key)); career.event = value; localStorage.setItem(key, JSON.stringify(career)); }, [api.SAVE_KEY, event]);
  await page.reload();
}
// opens a screen the way a button on the page would: the delegated dispatcher runs the named action
async function openScreen(page, action, idOf) {
  await openCareer(page);
  const id = idOf(await savedCareer(page));
  await page.evaluate(([name, value]) => {
    const button = document.createElement('button');
    button.dataset.action = name; button.dataset.id = value;
    document.body.appendChild(button); button.click(); button.remove();
  }, [action, String(id)]);
}

function measureOnScreen({ question, choices, tray: inTray }) {
  window.scrollTo(0, 0);
  const tray = document.querySelector('.decisiontray');
  if (tray) tray.scrollTop = 0;
  const top = el => el?.getBoundingClientRect().top;
  const edges = [innerHeight, top(document.querySelector('.bottomnav')), inTray ? undefined : top(tray)].filter(Number.isFinite);
  const floor = Math.min(...edges);
  const asked = document.querySelector(question), answers = [...document.querySelectorAll(choices)].filter(b => b.offsetParent);
  if (!asked || !answers.length) return { missing: true };
  const lowest = Math.max(asked.getBoundingClientRect().bottom, ...answers.map(b => b.getBoundingClientRect().bottom));
  return {
    floor: Math.round(floor), lowest: Math.round(lowest), overflow: Math.max(0, Math.round(lowest - floor)),
    questionTop: Math.round(asked.getBoundingClientRect().top), answers: answers.length,
    trayScroll: inTray && tray ? tray.scrollHeight - tray.clientHeight : 0,
    trayShare: tray ? Math.round(100 * (innerHeight - tray.getBoundingClientRect().top) / innerHeight) : 0,
    pageWidth: document.documentElement.scrollWidth, width: innerWidth,
  };
}

const report = [], failures = [];
const shots = process.env.CAREER_LAYOUT_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
async function measureScreen(page, phone, screen) {
  await screen.open(page);
  await page.waitForSelector(screen.ready || screen.choices);
  await page.waitForSelector(screen.choices);
  await page.waitForTimeout(150);
  const measured = await page.evaluate(measureOnScreen, { question: screen.question, choices: screen.choices, tray: !!screen.tray });
  const row = { phone: `${phone.width}x${phone.height}`, screen: screen.name, ...measured };
  report.push(row);
  if (shots) await page.screenshot({ path: join(shots, `${row.phone}-${screen.name.replace(/[^a-z0-9]+/gi, '-')}.jpg`), quality: 45 });
  const fits = !measured.missing && measured.overflow === 0 && measured.trayScroll <= 1 && measured.questionTop >= 0 && measured.pageWidth <= measured.width;
  console.log(`${fits ? 'ok  ' : 'FAIL'} ${row.phone} ${screen.name}: ${JSON.stringify(measured)}`);
  if (!fits) failures.push(`${row.phone} ${screen.name}`);
}

server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined });
try {
  for (const phone of PHONES) {
    const context = await browser.newContext({ viewport: { width: phone.width, height: phone.height }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const page = await context.newPage(), problems = [];
    page.on('pageerror', error => problems.push(error.message));
    for (const screen of SCREENS) await measureScreen(page, phone, screen);
    // GitHub keeps ten notes a step, so each phone gets one: overflow px / tray scroll px / tray share % per screen
    if (process.env.GITHUB_ACTIONS) console.log(`::notice title=${phone.width}x${phone.height}::${report.filter(r => r.phone === `${phone.width}x${phone.height}`)
      .map(r => `${r.screen}=${r.missing ? 'missing' : `${r.overflow}/${r.trayScroll}/${r.trayShare}`}`).join('; ')}`);
    if (problems.length) failures.push(`${phone.name}: page errors ${problems.join(' | ')}`);
    await context.close();
  }
} finally {
  if (process.env.CAREER_LAYOUT_REPORT) writeFileSync(process.env.CAREER_LAYOUT_REPORT, JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await server.close();
}
assert.deepEqual(failures, [], 'every career question and its answers are on screen without scrolling');
console.log(`ok   career questions fit on ${PHONES.length} phone sizes (${SCREENS.length} screens each)`);
