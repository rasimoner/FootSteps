import { celebrationName } from './celebration-choice.js';
import './goal-show.css';

const SVG = 'http://www.w3.org/2000/svg', SOLE = 'M7 1C3.6 1 2 4.2 2.2 8c.1 2.6 1 4.4 1.2 6.6h7.2c.2-2.2 1.2-4 1.3-6.6C12.1 4.2 10.4 1 7 1ZM3.6 17c.1 3.8 1 6 3.4 6s3.3-2.2 3.4-6Z';

/* What is written over a goal show: how to choose a celebration, a way to pass what is on and, under the replay, the steps that led to
   the goal. */
export function createGoalShowScreen(surface, { skip }) { return new GoalShowScreen(surface, skip); }

class GoalShowScreen {
  constructor(surface, skip) {
    this.surface = surface;
    this.element = document.createElement('div');
    this.element.className = 'goal-show';
    this.element.hidden = true;
    this.element.innerHTML = '<button type=button class=goal-show-skip data-size=sm aria-label="Gol gösterisini atla">Atla</button><p class=goal-show-hint aria-live=polite></p><ol class=goal-steps></ol>';
    surface.append(this.element);
    [this.skipButton, this.hint, this.steps] = this.element.children;
    this.skipButton.addEventListener('click', skip);
  }

  open({ buttons }) {
    this.element.hidden = false;
    this.steps.replaceChildren();
    if (buttons) nameButtons(this.surface);
  }

  /* `part` is what is on; with `isChoosing` he is asked, and `chosen` is what he has picked. The replay has the screen for itself, but
     while the match is paused the button that lets it go on is there. */
  paint({ part, isChoosing, chosen, isPaused }) {
    const { dataset } = this.surface;
    Object.assign(dataset, { goalShow: part, goalChoice: String(isChoosing), simReplaying: String(part === 'replay' && !isPaused) });
    this.skipButton.hidden = isPaused;
    this.hint.textContent = isChoosing ? 'Sevinç: tuşu kaydır' : chosen && part === 'celebration' ? celebrationName(chosen) : '';
  }

  // How much of the picture the footprints have for themselves at the bottom.
  get footHeight() { return this.steps.offsetHeight; }

  // One footprint after the other, left and right, each as soon as its moment has come.
  paintSteps(steps, time) {
    const taken = steps.filter(step => step.time <= time);
    for (const step of taken.slice(this.steps.children.length)) this.steps.append(footprint(step));
  }

  close() {
    this.element.hidden = true;
    delete this.surface.dataset.goalShow;
    delete this.surface.dataset.goalChoice;
    this.surface.dataset.simReplaying = 'false';
  }

  dispose() { this.close(); this.element.remove(); }
}

// All four are there, whoever has had the ball last.
function nameButtons(surface) {
  for (const [button, name] of Object.entries({ through: 'Ara Pası', shoot: 'Şut', run: 'Depar', pass: 'Atla', slide: '', helper: '' })) {
    const element = surface.querySelector(`[data-pad=${button}]`);
    element.hidden = !name;
    if (name) element.textContent = name;
  }
}

function footprint({ label, name }) {
  const item = document.createElement('li'), sole = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path'), words = document.createElement('span'), what = document.createElement('b');
  sole.setAttribute('viewBox', '0 0 14 24');
  sole.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', SOLE);
  sole.append(path);
  what.textContent = label;
  words.append(what, name);
  item.append(sole, words);
  return item;
}
