import { sampleSimulationScene, simulationWorldPoint } from './scene-frame.js';
import { createSimulationReplay } from './scene-replay.js';
import STAR_RECORDING_DATA from '../../../data/star-recording.json';

// These are recorded engine frames; render their poses in forward order, then use
// the ordinary rig replay recorder for deterministic frame seeking and camera selection.
export function createArchivedStarPlayback(stage, { frames, event, actors, ballView }) {
  const replay = createSimulationReplay(stage.runtime, stage.ball, stage.camera);
  return {
    record(index) {
      const frame = frames[index], previousFrame = frames[index - 1] ?? frame;
      const span = frame.physicsTime - previousFrame.physicsTime;
      for (let step = 1; step <= STAR_RECORDING_DATA.sceneSubsteps; step++) {
        if (!span && step !== STAR_RECORDING_DATA.sceneSubsteps) continue;
        const accumulatorSeconds = span * step / STAR_RECORDING_DATA.sceneSubsteps;
        const scene = sampleSimulationScene({ frame, previousFrame, accumulatorSeconds });
        actors.apply(scene);
        ballView.apply(scene);
        replay.record({ ...scene, contacts: scene.contacts.filter(contact => contact.time >= frames[0].physicsTime) }, true);
      }
    },
    start() {
      const actor = stage.runtime.players.find(player => player.id === event.playerId);
      const frame = frames.find(sample => sample.tick === event.tick);
      const direction = frame.players.find(player => player.id === event.playerId)?.direction ?? 1;
      const contact = frame.contacts.find(candidate => candidate.index === event.index || candidate.id === event.index);
      return !!actor && replay.start({ type: contact?.type ?? 'skill', kind: event.kind, eventTime: event.time, key: actor.key,
        fromId: event.playerId, direction: contact?.type === 'save' ? -direction : direction, ...saveContact(contact) }, { start: frames[0].physicsTime, end: frames.at(-1).physicsTime });
    },
    replay,
  };
}

function saveContact(contact) {
  if (contact?.type !== 'save' || contact.kind === 'scorpion' || !contact.toPos || contact.height == null) return {};
  return { saveContact: { point: simulationWorldPoint(contact.toPos, contact.height), kind: contact.kind, reactionAt: contact.reactionAt } };
}
