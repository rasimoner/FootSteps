import STRIKE_DATA from '../../data/match-sim-strikes.json';
import { curlShare, strikeContactOn } from './strike-contact.js';

const KINDS = { placed: 'placed', chip: 'chip', freeKick: 'plannedFreeKick', header: 'header', divingHeader: 'header', halfVolley: 'hard', scissorVolley: 'hard' };

// At a free kick the player says himself which way it bends and how far, from -1, all the way to the left, to 1.
export const bentContact = bend => ({ ...strikeContactOn('freeKick'), right: -bend * STRIKE_DATA.curl.freeKickAcross });

// Where the boot meets the ball at a shot. A placed one bends as far as his technique goes.
export function shotContact(owner, { style, strike, isHard, bend }) {
  if (bend != null) return bentContact(bend);
  return strikeContactOn(isHard ? 'hard' : KINDS[style] ?? 'drive', strike, style === 'placed' || style === 'freeKick' ? curlShare(owner) : 1);
}
