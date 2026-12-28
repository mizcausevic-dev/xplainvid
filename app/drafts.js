// The autosaved project, and the earlier ones it replaced. Studio keeps one current project per browser. Opening a link, a
// file or a template used to write over it; now whatever was stored moves to a short list first, and it is only written
// over once that worked. Every write goes through here, so a second Studio tab cannot lose the first one's work either.
// The project, with `draft: { id, untouched }` beside its own keys. One write holds both, so a full disk can never leave a
// project under another one's id. Older versions saved no draft, and readers drop keys they do not know.
export const PROJECT_KEY = 'xv.studio.project.v1';
const EARLIER_KEY = 'xv.studio.earlier.v1';
export const EARLIER_MAX = 8;

export const newDraftId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

/** `store` is { get(key), set(key, value) -> false when the browser refuses }. */
export function createDrafts(store) {
  const list = () => { const x = parse(store.get(EARLIER_KEY)); return (Array.isArray(x) ? x : []).filter((d) => d && typeof d.id === 'string' && Array.isArray(d.project?.scenes)).slice(0, EARLIER_MAX); };
  const write = (all) => { // the oldest go first when the browser runs out of room
    for (let n = Math.min(all.length, EARLIER_MAX); n >= 1; n--) if (store.set(EARLIER_KEY, JSON.stringify(all.slice(0, n)))) return true;
    return !all.length && store.set(EARLIER_KEY, '[]');
  };
  /** { id, untouched } of the stored project. One saved by an older version has no id yet. */
  const meta = () => { const m = parse(store.get(PROJECT_KEY))?.draft; return { id: typeof m?.id === 'string' ? m.id : 'first', untouched: m?.untouched === true }; };
  return {
    list, meta,
    /** Save the current project. False when it could not be saved without losing another one. */
    save(id, project, untouched = false) {
      const raw = store.get(PROJECT_KEY), was = meta(), old = raw && was.id !== id && !was.untouched ? parse(raw) : null;
      if (old) delete old.draft;
      if (old?.scenes?.length && !write([{ id: was.id, at: Date.now(), project: old }, ...list().filter((d) => d.id !== was.id)])) return false;
      const json = JSON.stringify({ ...project, draft: { id, untouched } }), keep = old?.scenes?.length ? 1 : 0; // the one that just made way is never the price
      while (!store.set(PROJECT_KEY, json)) { const all = list(); if (all.length <= keep || !write(all.slice(0, -1))) return false; }
      const all = list(); if (all.some((d) => d.id === id)) write(all.filter((d) => d.id !== id)); // it is the current one again
      return true;
    },
    remove(id) { return write(list().filter((d) => d.id !== id)); },
  };
}
