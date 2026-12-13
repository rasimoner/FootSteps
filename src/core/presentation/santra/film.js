import SANTRA_DATA from '../../../data/santra.json';
import { captureSimulationFrame } from '../../match/playback-frames.js';
import { sampleSimulationScene } from '../sim/scene-frame.js';

// The replay cursor only samples detached frames. The live clock stays parked.
export function createDerbyFilm(sim) {
  const frames = [captureSimulationFrame(sim)];
  let clip = [], cursor = null, position = 0;
  function capture() {
    const frame = captureSimulationFrame(sim);
    frames.push(frame);
    while (frames[0].physicsTime < frame.physicsTime - SANTRA_DATA.derby.clipSeconds) frames.shift();
    if (frame.phase === 'goal' && frames.at(-2)?.phase !== 'goal') clip = frames.slice();
    return frame;
  }
  function advance(seconds) {
    if (cursor === null) return;
    cursor += seconds * .8;
    while (position < clip.length - 1 && clip[position].physicsTime < cursor) position++;
    if (cursor >= clip.at(-1).physicsTime) cursor = null;
  }
  function sample() {
    const previousFrame = clip[position-1];
    return sampleSimulationScene({frame:clip[position], previousFrame, accumulatorSeconds:cursor-previousFrame.physicsTime});
  }
  return {
    capture, sample, advance, initial:frames[0], available:()=>clip.length>1, active:()=>cursor!==null,
    start() { if (clip.length>1) { position=1; cursor=clip[0].physicsTime; } },
    stop() { cursor=null; },
  };
}
