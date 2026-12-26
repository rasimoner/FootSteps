/* How often a match is drawn. A phone gets warm from every picture, so a screen that could show more of them than a match
   needs gets no more, and the battery saver halves them. */
import { batterySaver } from '../state.js';
import FRAME_PACE from '../../data/frame-pace.json';

const MILLISECONDS = 1000;

const pictureMilliseconds = () => MILLISECONDS / (batterySaver ? FRAME_PACE.batterySaverPicturesPerSecond : FRAME_PACE.picturesPerSecond);

/* Whether the screen's picture at `now` is one to draw, `last` being when the one before was. Screens keep their own time, so
   one that comes a little early is as good as due. */
export const isPictureDue = (now, last) => last == null || now - last >= pictureMilliseconds() - FRAME_PACE.earlyMilliseconds;

// How many times as long as at the everyday pace a picture is meant to take.
export const pictureStretch = () => pictureMilliseconds() * FRAME_PACE.picturesPerSecond / MILLISECONDS;
