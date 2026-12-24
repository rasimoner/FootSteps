/* <face-picture face="…"> shows the head of a portrait (player-portrait.js). A picture that is at hand is there with
   the screen; else an outline stands in its place until it has been taken, which only happens once it can be seen. */
import { pictureAtHand, pictureOf } from './face-pictures.js';

const picture = address => Object.assign(new Image(400, 400), { src: address, alt: '', decoding: 'sync', draggable: false });

let watch = null;
function whenSeen(element) {
  watch ??= new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) if (isIntersecting) {
      watch.unobserve(target);
      target.take();
    }
  }, { rootMargin: '50%' });
  watch.observe(element);
}

if (globalThis.customElements) {
  customElements.define('face-picture', class extends HTMLElement {
    connectedCallback() {
      const address = pictureAtHand(this.face);
      if (address) this.replaceChildren(picture(address)); else whenSeen(this);
    }

    disconnectedCallback() { watch?.unobserve(this); }

    get face() { return this.getAttribute('face'); }

    async take() {
      const address = await pictureOf(this.face);
      this.replaceChildren(picture(address));
      this.toggleAttribute('taken', true);
    }
  });
}
