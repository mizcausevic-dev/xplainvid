// Funnel events, without analytics. track() only announces an event inside the page: it sends nothing, stores nothing
// and loads nothing. A deployment that wants GA4 or similar can listen for `xplainvid:event`, or define
// `window.dataLayer` before this runs. Pass ids and formats only, never the copy a user typed.
//
//   style_previewed { style, surface }   studio_opened {}            cli_copied { style }     json_copied { style }
//   link_copied { style }                mp4_exported { source, style?, ext }       props_edited { source, style }
//   notes_opened { own }                 sample_played { sample }  sample_opened { sample }
//   preset_opened { preset }             offer_clicked { place? }
export function track(name, detail = {}) {
  try {
    dispatchEvent(new CustomEvent('xplainvid:event', { detail: { name, ...detail } }));
    if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: name, ...detail });
  } catch { /* a broken listener must never break the app */ }
}
