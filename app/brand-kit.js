// The brand kit dialog in Studio: one place for logo, colors, font, name, link and call to action.
// The kit is saved in this browser only. It can be saved to a file and opened on another device.
import { emptyKit, cleanKit, BRAND_FONTS, BRAND_LIMITS } from '../engine/brand.js';
import { addImage, addDataUrl, getImage, packImages } from '../engine/images.js';
import { downloadBlob } from '../engine/export.js';
import { saveImage } from './image-store.js';

const KEY = 'xv.brand.v1';
export const hasKit = (k) => !!(k.name || k.url || k.cta || k.accent || k.accent2 || k.font || k.logo);

export function createBrandKit({ $, h, icon, field, counterFor, segControl, switchRow, toast, store, slug, openDialog, onApply, canApply }) {
  let kit = emptyKit();
  try { kit = cleanKit(JSON.parse(store.get(KEY))) || kit; } catch { /* nothing saved yet */ }
  const save = () => { if (!store.set(KEY, JSON.stringify(kit))) toast('The brand kit could not be saved: browser storage is full or blocked.', { tone: 'error' }); };
  const set = (k, v) => { kit[k] = v; save(); sync(); };
  const sync = () => { $('brand-apply').disabled = !hasKit(kit) || !canApply(); $('brand-apply-hint').textContent = canApply() ? 'Changes every scene at once. One Undo takes it back.' : 'Add scenes first, then apply the kit. New videos from release notes use it by themselves.'; };

  const words = (key, label, hint, type = 'text') => {
    const inp = h('input', { class: 'input', type, maxLength: BRAND_LIMITS[key], value: kit[key], autocomplete: 'off', spellcheck: 'false' });
    inp.addEventListener('input', () => set(key, inp.value.trim()));
    inp.addEventListener('blur', () => { kit = cleanKit(kit) || emptyKit(); inp.value = kit[key]; save(); });
    return field(label, inp, { counter: counterFor(inp, BRAND_LIMITS[key]), hint });
  };
  const color = (key, label) => {
    const id = `brand-${key}`, on = kit[key];
    const col = h('input', { class: 'color', type: 'color', id, value: on || '#7c5cff' }), hex = h('input', { class: 'input mono hex', type: 'text', maxLength: 7, value: on, placeholder: 'Not set', 'aria-label': `${label} hex value`, spellcheck: 'false' });
    col.addEventListener('input', () => { hex.value = col.value; set(key, col.value); });
    hex.addEventListener('change', () => { const v = hex.value.trim().toLowerCase(); if (v === '' || /^#[0-9a-f]{6}$/.test(v)) { if (v) col.value = v; set(key, v); } else { hex.value = kit[key]; toast('Use a hex color like #3ddc97, or leave it empty'); } });
    return h('div', { class: 'field' }, h('div', { class: 'field-head' }, h('label', { htmlFor: id, text: label })), h('div', { class: 'color-row' }, col, hex));
  };
  function render() {
    const logo = getImage(kit.logo), pick = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, id: 'brand-logo-file' });
    pick.addEventListener('change', async () => {
      const file = pick.files[0]; pick.value = ''; if (!file) return;
      try { const img = await addImage(file); kit.logo = img.id; save(); const kept = await saveImage(img.id); render(); if (!kept) toast('The logo works now, but this browser will not keep it after you close the page.', { tone: 'error', timeout: 8000 }); } catch (e) { toast(e.message, { tone: 'error', timeout: 7000 }); }
    });
    const choose = h('button', { class: logo ? 'btn btn-sm' : 'btn dropzone', type: 'button', id: 'brand-logo-btn', onclick: () => pick.click() }, icon('upload'), logo ? 'Replace' : h('span', {}, h('b', { text: 'Add your logo' }), h('span', { class: 'hint', text: 'PNG with a clear background works best. JPEG and WebP work too.' })));
    const font = h('select', { class: 'select' }, ...BRAND_FONTS.map(([id, name]) => h('option', { value: id, selected: id === kit.font, text: name })));
    font.addEventListener('change', () => set('font', font.value));
    $('brand-body').replaceChildren(
      h('div', { class: 'field' }, h('span', { class: 'label', text: 'Logo' }), pick,
        logo ? h('div', { class: 'img-card' }, h('span', { class: 'img-thumb checker' }, h('img', { src: logo.url, alt: 'Your logo' })), h('div', { class: 'btn-row' }, choose, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { set('logo', ''); render(); } }, icon('trash'), 'Remove'))) : choose,
        logo ? switchRow('Show the logo in every scene', kit.showLogo, (v) => set('showLogo', v), 'It goes in a top corner that the scene keeps free of text. A few styles fill both corners and stay without it, mainly Launch Countdown and Redacted Dossier.') : null,
        logo?.alpha ? switchRow('Put a plain backing behind it', kit.plate !== 'none', (v) => set('plate', v ? 'auto' : 'none'), 'Keeps a dark logo readable on a dark scene, and a light one on a light scene.') : null),
      h('div', { class: 'brand-two' }, color('accent', 'Main color'), color('accent2', 'Second color')),
      h('p', { class: 'hint', text: 'A color that would be hard to see on a style\'s background is made lighter or darker there, just enough to read.' }),
      field('Font', font, { hint: 'Replaces the text font. Big display lettering, code and handwriting are part of a style and stay.' }),
      h('div', { class: 'brand-two' }, words('name', 'Product name'), words('url', 'Link', null)),
      words('cta', 'Call to action', 'For example: Update now'));
    sync();
  }
  async function exportKit() {
    const out = { ...kit, type: 'xplainvid-brand-kit' }; if (kit.logo) out.images = packImages([kit.logo]);
    downloadBlob(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }), `${slug(kit.name || 'brand')}.brandkit.json`); toast('Brand kit saved to a file');
  }
  async function importKit(file) {
    if (!file) return;
    const bad = (why) => toast(`${why} Your kit was left as it is.`, { tone: 'error', timeout: 7000 });
    if (file.size > 10_000_000) return bad('That file is over 10 MB, which is too large for a brand kit.');
    let json; try { json = JSON.parse(await file.text()); } catch { return bad('That file is not valid JSON.'); }
    const next = cleanKit(json); if (!next) return bad('That file is not a brand kit.');
    if (next.logo) { try { next.logo = (await addDataUrl(json.images?.[next.logo])).id; await saveImage(next.logo); } catch { next.logo = ''; toast('The logo in that file could not be read, so the kit has no logo.', { tone: 'error' }); } }
    kit = next; save(); render(); toast('Brand kit opened');
  }
  $('brand-export').addEventListener('click', exportKit);
  $('brand-import').addEventListener('click', () => $('file-brand').click());
  $('file-brand').addEventListener('change', (e) => { importKit(e.target.files[0]); e.target.value = ''; });
  $('brand-apply').addEventListener('click', () => { $('dlg-brand').close(); onApply({ ...kit }); });
  return { get kit() { return { ...kit }; }, open() { render(); openDialog($('dlg-brand')); } };
}
