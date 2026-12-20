// Style registry. Each collection folder exports an array of style modules (see STYLE_CONTRACT.md).
import { COLLECTIONS } from './collections.js';
import launch from './launch/index.js';
import shorts from './shorts/index.js';
import aiDev from './ai-dev/index.js';
import investigate from './investigate/index.js';
import maps from './maps/index.js';
import science from './science/index.js';
import ideas from './ideas/index.js';
import art from './art/index.js';

const byCollection = { launch, shorts, 'ai-dev': aiDev, investigate, maps, science, ideas, art };
export const STYLES = COLLECTIONS.flatMap((c) => (byCollection[c.id] || []).map((s) => ({ ...s, collection: c.id })));
export const STYLE_MAP = Object.fromEntries(STYLES.map((s) => [s.id, s]));
// own-property lookup only: ids like "__proto__" or "constructor" from URLs/CLI must not resolve to Object.prototype members
export const getStyle = (id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(STYLE_MAP, id) ? STYLE_MAP[id] : null);
export { COLLECTIONS };
