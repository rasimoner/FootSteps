/* The names under which the game keeps things in the browser. A browser has one storage per address, and a preview
   of an unreleased version lives at the same address as the live game: there every name gets a prefix of its own, so
   a preview can never reach a live career, its backups or its pictures. Whatever is stored goes through this. */
import { PREVIEW_COMMIT } from './version.js';

const PREVIEW_PREFIX = 'onizleme:';

export const storedName = name => (PREVIEW_COMMIT ? PREVIEW_PREFIX : '') + name;
