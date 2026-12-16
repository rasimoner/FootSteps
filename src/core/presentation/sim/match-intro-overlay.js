import { introLineupNumbers } from './match-intro-direction.js';
import './match-intro.css';

const labels = { exterior: 'MAÇ GÜNÜ', tunnel: 'TÜNELDEN ÇIKIŞ', handshake: 'KAPTANLAR', lineup: 'İLK 11', kickoff: 'SANTRA' };
const titles = { league: 'KARİYER MAÇI', derby: 'DERBİ', final: 'FİNAL' };

export function createMatchIntroOverlay(surface, skip) {
  const panel = document.createElement('section');
  panel.className = 'sim-intro';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Maç açılışı');
  panel.innerHTML = `<div class=sim-intro-top><small></small><button type=button aria-label="Maç açılışını atla">Atla</button></div>
    <div class=sim-intro-caption><span></span><strong></strong></div>
    <div class=sim-intro-teams hidden></div><div class=sim-intro-progress aria-hidden=true><i></i></div>`;
  surface.append(panel);
  panel.querySelector('button').addEventListener('click', skip);
  let lastBeat;
  return {
    open({ kind, clubs, names, teams }) {
      panel.hidden = false; lastBeat = null;
      panel.querySelector('small').textContent = titles[kind];
      panel.querySelector('strong').textContent = `${clubs.home.name}  ·  ${clubs.away.name}`;
      panel.querySelector('.sim-intro-teams').replaceChildren(teamCard(clubs.home, teams.home, names), teamCard(clubs.away, teams.away, names));
    },
    paint(beat) {
      if (lastBeat !== beat.name) {
        panel.dataset.introBeat = beat.name;
        panel.querySelector('.sim-intro-caption span').textContent = labels[beat.name];
        panel.querySelector('.sim-intro-teams').hidden = beat.name !== 'lineup';
        lastBeat = beat.name;
      }
      panel.querySelector('i').style.width = `${beat.progress * 100}%`;
    },
    close() { panel.hidden = true; delete panel.dataset.introBeat; },
    dispose() { panel.remove(); },
  };
}

function teamCard(club, lineup, names) {
  const section = document.createElement('article');
  section.style.setProperty('--intro-club', club.primaryColor);
  const title = document.createElement('b'), list = document.createElement('ul');
  title.textContent = club.name;
  list.replaceChildren(...introLineupNumbers(lineup).map(player => playerName(player, names)));
  section.append(title, list);
  return section;
}

function playerName(player, names) {
  const row = document.createElement('li'), number = document.createElement('span');
  number.textContent = player.number;
  row.append(number, names[player.id] ?? String(player.id));
  return row;
}
