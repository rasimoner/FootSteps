/* Read-only boundary. Never calls tick, random, save or presentation advancement. */
import { M, S } from '../../state.js';
import { presentation } from '../registry.js';
import { matchPossession } from '../../engine/match-support.js';
import { matchSecond } from '../../engine/live-match.js';
import { eventAnimationTime, pitchState } from '../../engine/pitch-v73.js';
import { eventPoint } from '../../match/career-pitch-positions.js';
import { attackDirection } from '../../engine/pitch-v731.js';
import { playerAtMarker } from '../../match/match-roster.js';
import { resolveClubIdentity } from '../../clubs/clubs.js';
import { userOpponent } from '../../engine/user-team.js';
import { OPP } from '../../league/rivals.js';
(() => {
  const listeners = new Set();
  const copy = value => value == null ? null : structuredClone(value);
  function freeze(value) {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  function read(frame = typeof pitchState !== 'undefined' && pitchState?.match === M ? pitchState : null) {
    if (typeof M === 'undefined' || !M) return null;
    const players = ['user', 'opp'].flatMap(side => (side === 'user' ? M.active : M.oppIds).map(id => ({
      id, side,
      name: playerAtMarker(id,side)?.name ?? String(id),
      role: side === 'user' ? M.matchRoles[id] : playerAtMarker(id,side)?.position,
      enginePosition: copy(eventPoint(id, side)),
      baseDisplayPosition:copy(frame?.positions?.[String(id)]),
      visualOffset:copy(frame?.visualOffsets?.[String(id)]||[0,0]),
      displayPosition:copy(frame?.positions?.[String(id)]?.map((v,i)=>v+(frame.visualOffsets?.[String(id)]?.[i]||0))),
      attackDirection: attackDirection(side),
      facingRadians: null // Engine has no body orientation or foot contact data.
    })));
    return freeze({
      schema: 1, coordinateSystem: 'pitch-percent-x-length-y-width',
      matchSeconds: M.matchElapsedSeconds, speed: M.speed,
      teams: { home: copy(resolveClubIdentity('goal',{teamId:M.home})), away: copy(resolveClubIdentity('goal',{teamId:M.away})), userHome: M.userHome },
      statistics: { shots: copy(M.shots), xg: copy(M.stats?.xg), possession: copy(matchPossession()) },
      lifecycle: M.lifecycle, paused: presentation.live3d?.enabled ? presentation.live3d.paused : M.pause, engineFinished:M.finished, finished: M.finished&&!presentation.live3d?.finishing,
      secondHalf: M.secondHalf, score: [M.hg, M.ag], players,
      ball: {
        presentationHeight:frame?.displayBallHeight??.15,
        engine: copy(M.ballState), engineSide: M.ballSide,
        displayPosition: copy(frame?.ball), displayOwnerId: frame?.carrier ?? null,
        displaySide: frame?.side ?? null, displayState: copy(frame?.ballState),
        heightNormalized: frame?.ballState?.height ?? null, heightMeters: null
      },
      lastEvent: copy(M.events?.at(-1)),
      presentation: frame ? {
        goalFeedback:copy(frame.goalFeedback), netImpact:copy(frame.netImpact), goalPresentation:copy(frame.goalPresentation), terminalPhase:frame.terminalPhase||null, pendingMinuteSettlement:!!frame.batchEnd, activeEvent: copy(frame.active), kickoffMotion:copy(frame.kickoffMotion), progress: frame.contestMotion?.progress??frame.actionProgress??frame.progress, clockProgress:frame.progress, holdMotion:copy(frame.holdMotion),visualOffsetSource:"derived-persistent-root-offset; radar-and-renderer-use-displayPosition; ball-unmodified",looseMotion:copy(frame.looseMotion), carryMotion:copy(frame.carryMotion), contestMotion:copy(frame.contestMotion), shotMotion:copy(frame.shotMotion), keeperControl:copy(frame.keeperControl), keeperRecovery:copy(frame.keeperRecovery), keeperDistribution:copy(frame.active?.keeperDistribution),
        source: ['presentationSync','enginePositionGap'].includes(frame.active?.type) ? 'presentation-catchup' : 'match-event',
        queuedEventIds: frame.queue.map(e => e.eventId ?? null),
        sampledAtMilliseconds: frame.lastTime,
        eventScore: copy(frame.eventScore), eventStatistics: copy(frame.eventStatistics),
        duration: frame.durationEvent === frame.active ? frame.activeDuration : (frame.active ? eventAnimationTime(frame.active) : 0),
        seconds: frame.presentationSeconds ?? null, delta: frame.presentationDelta ?? 0,
        clockSource: presentation.live3d?.enabled ? 'shared-live-frame / atomic-minute-backpressure' : 'legacy-presentation',
        positionSamples:copy(frame.positionSamples),
        matchSeconds:frame.displayMatchSeconds??matchSecond(),
        rawEngineLeadSeconds:matchSecond()-(frame.displayMatchSeconds??matchSecond()),
        interventionBoundary:'next-uncomputed-engine-minute; current atomic batch is already committed',
        readableTempo: presentation.live3d?.enabled ? presentation.live3d.tempo : null
      } : null,
      missing: ['body-facing', 'foot-contact-time', 'physical-ball-height', 'continuous-engine-velocity']
    });
  }
  presentation.view = Object.freeze({
    read,
    describePass(event, firstTouch = null) {
      if (!event || !['pass','cross'].includes(event.type)) return null;
      const duration = eventAnimationTime(event);
      const controlDuration = firstTouch ? eventAnimationTime(firstTouch) : 0;
      // Existing renderer phase boundaries; no new authoritative match time.
      return freeze({ event:copy(event), firstTouch:copy(firstTouch), duration,
        contactAt:duration*.19, arrivalAt:duration*.76, endAt:duration+controlDuration,
        controlDuration, timingSource:'eventAnimationTime / pitchEventPhase',
        missing:['absolute-presentation-start','measured-foot-contact','physical-height','receiver-continuous-trajectory'] });
    },
    previewIdentity() {
      const user = resolveClubIdentity('career');
      const rivalName = S ? userOpponent()[0] : OPP[0][0];
      return freeze({user:copy(user),rival:copy(resolveClubIdentity('goal',{teamId:rivalName}))});
    },
    readEvents(afterId = 0) {
      if (typeof M === 'undefined' || !M) return Object.freeze([]);
      // End event currently has no ID; include it explicitly, do not invent one.
      return freeze(copy(M.events.filter(e => e.eventId == null || e.eventId > afterId)));
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    publish(frame) {
      if (!listeners.size) return;
      const snapshot = read(frame);
      for (const listener of listeners) {
        try { listener(snapshot); } catch (error) { console.warn('Match view observer failed', error); }
      }
    }
  });
})();
