/* The names under which the game keeps things in the browser. A browser has one storage per address, and a preview
   of an unreleased version may be opened at an address that another version uses: there every name gets a prefix of its
   own, so a preview can never reach a real career, its backups or its pictures. Whatever is stored goes through this. */
import { PREVIEW_COMMIT } from './version.js';

const PREVIEW_PREFIX = 'onizleme:';

export const storedName = name => (PREVIEW_COMMIT ? PREVIEW_PREFIX : '') + name;
