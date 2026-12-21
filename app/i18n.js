// XplainVid UI-chrome translations. Style content (titles, taglines, fields) stays English by design.
// Usage: initI18n(); t('key', { n: 3 }); applyI18n(root); onLangChange(fn); setLang('fr').
// Static markup opts in with data-i18n (textContent), data-i18n-aria (aria-label),
// data-i18n-ph (placeholder) and data-i18n-tip (data-tip tooltip + title fallback).

export const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'pt-BR', label: 'Português (BR)' },
  { code: 'ja', label: '日本語' },
  { code: 'zh-CN', label: '简体中文' },
  { code: 'ko', label: '한국어' },
];

const en = {
  'skip': 'Skip to content',
  'nav.primary': 'Primary',
  'nav.styles': 'Styles',
  'nav.studio': 'Studio',
  'nav.thumbs': 'Thumbnails',
  'nav.github': 'Source code on GitHub',
  'theme.toggle': 'Switch theme',
  'theme.toLight': 'Switch to light theme',
  'theme.toDark': 'Switch to dark theme',
  'lang.label': 'Language',

  'hero.eyebrow': 'Open source · MIT · Runs in your browser',
  'hero.title1': 'Explainer videos',
  'hero.title2': 'from pure code.',
  'hero.sub': 'Preview, edit and export MP4 right in your browser. Every frame is a function of time, so renders are deterministic, scriptable and free. $0 render bills.',
  'hero.cta': 'Start in Studio',
  'hero.browse': 'Browse styles',
  'hero.surprise': 'Surprise me',
  'hero.featured': 'Featured styles',
  'hero.customize': 'Customize',
  'hero.play': 'Play',
  'hero.pause': 'Pause',
  'hero.stage': 'Live preview of {title}',
  'stat.styles': '{n} styles',
  'stat.collections': '{n} collections',
  'stat.cost': '$0 render bills',

  'install.label': 'Ways to render',
  'install.browser': 'Browser',
  'install.cli': 'CLI',
  'install.skill': 'Claude Code skill',
  'install.browserText': 'Nothing to install. Pick a style, edit the copy, export an MP4.',
  'install.cliText': 'Render headlessly from your terminal, frame-exact and reproducible.',
  'install.skillText': 'Paste this into your coding agent to make videos from a prompt.',
  'install.open': 'Open Studio',
  'copy': 'Copy',
  'copied': 'Copied',
  'copyFailed': 'Copy failed. Select the text and copy it manually.',

  'lib.title': 'The style library',
  'lib.sub': 'Hover a card to play it live. Open one to edit every line of copy, switch aspect ratios and export.',
  'search.label': 'Search styles',
  'search.ph': 'Search styles or tags',
  'filter.browse': 'Browse',
  'filter.featured': 'Featured',
  'filter.all': 'All styles',
  'filter.collections': 'Collections',
  'filter.label': 'Filter styles',
  'tech.label': 'Rendering',
  'tech.all': 'All',
  'sort.label': 'Sort',
  'sort.curated': 'Curated',
  'sort.az': 'A to Z',
  'sort.short': 'Shortest first',
  'sort.long': 'Longest first',
  'results.one': '{n} style',
  'results.other': '{n} styles',
  'empty.title': 'No styles match your filters',
  'empty.body': 'Try a broader search, another collection, or clear everything.',
  'empty.clear': 'Clear filters',
  'loading': 'Loading the style library',
  'registry.error': 'The style library could not be loaded. Reload the page to try again.',
  'card.error': 'This style failed to render',
  'card.featured': 'Featured',

  'modal.label': 'Style preview',
  'modal.close': 'Close preview',
  'modal.prev': 'Previous style',
  'modal.next': 'Next style',
  'modal.play': 'Play',
  'modal.pause': 'Pause',
  'modal.seek': 'Seek',
  'modal.aspect': 'Aspect ratio',
  'modal.soundOn': 'Mute sound',
  'modal.soundOff': 'Play sound',
  'modal.soundUnavailable': 'Sound could not start in this browser. Reload the page to try again.',
  'modal.customize': 'Customize',
  'modal.reset': 'Reset',
  'modal.resetDone': 'Restored the default copy',
  'modal.bestFor': 'Best for',
  'modal.palette': 'Palette',
  'modal.details': 'Details',
  'modal.mood': 'Mood',
  'modal.tech': 'Rendering',
  'modal.duration': 'Length',
  'modal.noFields': 'This style has no editable fields.',
  'modal.listHint': 'One item per line, up to {n}.',
  'modal.keys': 'Space play · ← → switch style · Esc close',
  'modal.of': '{i} of {n}',
  'modal.actions': 'Actions',
  'modal.on': 'On',

  'act.copyPrompt': 'Copy prompt',
  'act.copyLink': 'Copy share link',
  'act.studio': 'Open in Studio',
  'act.export': 'Export MP4',
  'act.png': 'Download PNG',
  'act.cancel': 'Cancel',
  'toast.prompt': 'Prompt copied with your current copy filled in',
  'toast.link': 'Share link copied',
  'export.preparing': 'Preparing export',
  'export.audio': 'Mixing the soundtrack',
  'export.rendering': 'Rendering {p}%',
  'export.done': 'Exported {file}',
  'export.cancelled': 'Export cancelled',
  'export.unavailable': 'Export could not load. Reload the page, or export from Studio.',
  'export.unsupported': 'This browser cannot encode video. Try a recent Chrome, Edge or Safari.',
  'export.failed': 'Export failed: {msg}', 'deeplink.missing': 'Style "{id}" was not found. Showing the full library.',
  'png.done': 'Saved {file}',

  'footer.tagline': 'Canvas, WebGL and WebCodecs. Every frame renders on your machine.',
  'footer.credit': 'Inspired by the open-source explainer-video project (MIT)',
  'footer.product': 'Product',
  'footer.resources': 'Resources',
  'footer.studio': 'Studio',
  'footer.thumbs': 'Thumbnails',
  'footer.skill': 'Agent skill',
  'footer.license': 'License (MIT)',
  'footer.source': 'Source code',
};

const es = {
  'skip': 'Saltar al contenido', 'nav.primary': 'Principal', 'nav.styles': 'Estilos', 'nav.studio': 'Estudio', 'nav.thumbs': 'Miniaturas',
  'nav.github': 'Código fuente en GitHub', 'theme.toggle': 'Cambiar tema', 'theme.toLight': 'Cambiar a tema claro', 'theme.toDark': 'Cambiar a tema oscuro', 'lang.label': 'Idioma',
  'hero.eyebrow': 'Código abierto · MIT · Funciona en tu navegador', 'hero.title1': 'Videos explicativos', 'hero.title2': 'hechos solo con código.',
  'hero.sub': 'Previsualiza, edita y exporta MP4 directamente en tu navegador. Cada fotograma es una función del tiempo: renders deterministas, programables y gratuitos. $0 en facturas de render.',
  'hero.cta': 'Empezar en el Estudio', 'hero.browse': 'Ver estilos', 'hero.surprise': 'Sorpréndeme', 'hero.featured': 'Estilos destacados', 'hero.customize': 'Personalizar',
  'hero.play': 'Reproducir', 'hero.pause': 'Pausar', 'hero.stage': 'Vista previa en vivo de {title}',
  'stat.styles': '{n} estilos', 'stat.collections': '{n} colecciones', 'stat.cost': '$0 en render',
  'install.label': 'Formas de renderizar', 'install.browser': 'Navegador', 'install.cli': 'CLI', 'install.skill': 'Skill de Claude Code',
  'install.browserText': 'Nada que instalar. Elige un estilo, edita el texto y exporta un MP4.', 'install.cliText': 'Renderiza sin interfaz desde la terminal, exacto y reproducible.',
  'install.skillText': 'Pega esto en tu agente de código para crear videos desde un prompt.', 'install.open': 'Abrir Estudio',
  'copy': 'Copiar', 'copied': 'Copiado', 'copyFailed': 'No se pudo copiar. Selecciona el texto y cópialo manualmente.',
  'lib.title': 'La biblioteca de estilos', 'lib.sub': 'Pasa el cursor sobre una tarjeta para verla en vivo. Ábrela para editar cada texto, cambiar el formato y exportar.',
  'search.label': 'Buscar estilos', 'search.ph': 'Busca estilos, etiquetas, ambientes', 'filter.browse': 'Explorar', 'filter.featured': 'Destacados', 'filter.all': 'Todos los estilos',
  'filter.collections': 'Colecciones', 'filter.label': 'Filtrar estilos', 'tech.label': 'Render', 'tech.all': 'Todos', 'sort.label': 'Ordenar', 'sort.curated': 'Seleccionados',
  'sort.az': 'A a Z', 'sort.short': 'Más cortos primero', 'sort.long': 'Más largos primero', 'results.one': '{n} estilo', 'results.other': '{n} estilos',
  'empty.title': 'Ningún estilo coincide con tus filtros', 'empty.body': 'Prueba una búsqueda más amplia, otra colección o borra todo.', 'empty.clear': 'Borrar filtros',
  'loading': 'Cargando la biblioteca de estilos', 'registry.error': 'No se pudo cargar la biblioteca de estilos. Recarga la página para intentarlo de nuevo.',
  'card.error': 'Este estilo no se pudo renderizar', 'card.featured': 'Destacado',
  'modal.label': 'Vista previa del estilo', 'modal.close': 'Cerrar vista previa', 'modal.prev': 'Estilo anterior', 'modal.next': 'Estilo siguiente', 'modal.play': 'Reproducir',
  'modal.pause': 'Pausar', 'modal.seek': 'Buscar posición', 'modal.aspect': 'Relación de aspecto', 'modal.soundOn': 'Silenciar', 'modal.soundOff': 'Activar sonido',
  'modal.soundUnavailable': 'El sonido no pudo iniciarse en este navegador. Recarga la página para intentarlo de nuevo.', 'modal.customize': 'Personalizar', 'modal.reset': 'Restablecer', 'modal.resetDone': 'Texto predeterminado restaurado',
  'modal.bestFor': 'Ideal para', 'modal.palette': 'Paleta', 'modal.details': 'Detalles', 'modal.mood': 'Ambiente', 'modal.tech': 'Render', 'modal.duration': 'Duración',
  'modal.noFields': 'Este estilo no tiene campos editables.', 'modal.listHint': 'Un elemento por línea, hasta {n}.', 'modal.keys': 'Espacio reproducir · ← → cambiar estilo · Esc cerrar',
  'modal.of': '{i} de {n}', 'modal.actions': 'Acciones', 'modal.on': 'Sí',
  'act.copyPrompt': 'Copiar prompt', 'act.copyLink': 'Copiar enlace', 'act.studio': 'Abrir en el Estudio', 'act.export': 'Exportar MP4', 'act.png': 'Descargar PNG', 'act.cancel': 'Cancelar',
  'toast.prompt': 'Prompt copiado con tu texto actual', 'toast.link': 'Enlace copiado', 'export.preparing': 'Preparando la exportación', 'export.audio': 'Mezclando la banda sonora',
  'export.rendering': 'Renderizando {p}%', 'export.done': 'Exportado {file}', 'export.cancelled': 'Exportación cancelada',
  'export.unavailable': 'La exportación no se pudo cargar. Recarga la página o exporta desde el Estudio.', 'export.unsupported': 'Este navegador no puede codificar video. Prueba un Chrome, Edge o Safari reciente.',
  'export.failed': 'La exportación falló: {msg}', 'deeplink.missing': 'No se encontró el estilo "{id}". Se muestra toda la biblioteca.', 'png.done': 'Guardado {file}',
  'footer.tagline': 'Canvas, WebGL y WebCodecs. Cada fotograma se renderiza en tu equipo.', 'footer.credit': 'Inspirado en el proyecto de código abierto explainer-video (MIT)',
  'footer.product': 'Producto', 'footer.resources': 'Recursos', 'footer.studio': 'Estudio', 'footer.thumbs': 'Miniaturas', 'footer.skill': 'Skill para agentes',
  'footer.license': 'Licencia (MIT)', 'footer.source': 'Código fuente',
};

const fr = {
  'skip': 'Aller au contenu', 'nav.primary': 'Navigation principale', 'nav.styles': 'Styles', 'nav.studio': 'Studio', 'nav.thumbs': 'Miniatures',
  'nav.github': 'Code source sur GitHub', 'theme.toggle': 'Changer de thème', 'theme.toLight': 'Passer au thème clair', 'theme.toDark': 'Passer au thème sombre', 'lang.label': 'Langue',
  'hero.eyebrow': 'Open source · MIT · Dans votre navigateur', 'hero.title1': 'Des vidéos explicatives', 'hero.title2': 'en pur code.',
  'hero.sub': 'Prévisualisez, modifiez et exportez en MP4 directement dans le navigateur. Chaque image est une fonction du temps : des rendus déterministes, scriptables et gratuits. 0 $ de facture de rendu.',
  'hero.cta': 'Ouvrir le Studio', 'hero.browse': 'Voir les styles', 'hero.surprise': 'Au hasard', 'hero.featured': 'Styles à la une', 'hero.customize': 'Personnaliser',
  'hero.play': 'Lecture', 'hero.pause': 'Pause', 'hero.stage': 'Aperçu en direct de {title}',
  'stat.styles': '{n} styles', 'stat.collections': '{n} collections', 'stat.cost': '0 $ de rendu',
  'install.label': 'Façons de faire le rendu', 'install.browser': 'Navigateur', 'install.cli': 'CLI', 'install.skill': 'Skill Claude Code',
  'install.browserText': 'Rien à installer. Choisissez un style, modifiez le texte, exportez un MP4.', 'install.cliText': 'Rendu sans interface depuis le terminal, exact à l’image près et reproductible.',
  'install.skillText': 'Collez ceci dans votre agent de code pour créer des vidéos à partir d’un prompt.', 'install.open': 'Ouvrir le Studio',
  'copy': 'Copier', 'copied': 'Copié', 'copyFailed': 'Échec de la copie. Sélectionnez le texte et copiez-le manuellement.',
  'lib.title': 'La bibliothèque de styles', 'lib.sub': 'Survolez une carte pour la lire en direct. Ouvrez-la pour modifier chaque texte, changer de format et exporter.',
  'search.label': 'Rechercher des styles', 'search.ph': 'Styles, tags, ambiances', 'filter.browse': 'Parcourir', 'filter.featured': 'À la une', 'filter.all': 'Tous les styles',
  'filter.collections': 'Collections', 'filter.label': 'Filtrer les styles', 'tech.label': 'Rendu', 'tech.all': 'Tous', 'sort.label': 'Trier', 'sort.curated': 'Sélection',
  'sort.az': 'De A à Z', 'sort.short': 'Plus courts d’abord', 'sort.long': 'Plus longs d’abord', 'results.one': '{n} style', 'results.other': '{n} styles',
  'empty.title': 'Aucun style ne correspond à vos filtres', 'empty.body': 'Élargissez la recherche, changez de collection ou réinitialisez tout.', 'empty.clear': 'Effacer les filtres',
  'loading': 'Chargement de la bibliothèque de styles', 'registry.error': 'Impossible de charger la bibliothèque de styles. Rechargez la page pour réessayer.',
  'card.error': 'Le rendu de ce style a échoué', 'card.featured': 'À la une',
  'modal.label': 'Aperçu du style', 'modal.close': 'Fermer l’aperçu', 'modal.prev': 'Style précédent', 'modal.next': 'Style suivant', 'modal.play': 'Lecture',
  'modal.pause': 'Pause', 'modal.seek': 'Position', 'modal.aspect': 'Format', 'modal.soundOn': 'Couper le son', 'modal.soundOff': 'Activer le son',
  'modal.soundUnavailable': 'Le son n’a pas pu démarrer dans ce navigateur. Rechargez la page pour réessayer.', 'modal.customize': 'Personnaliser', 'modal.reset': 'Réinitialiser', 'modal.resetDone': 'Texte par défaut restauré',
  'modal.bestFor': 'Idéal pour', 'modal.palette': 'Palette', 'modal.details': 'Détails', 'modal.mood': 'Ambiance', 'modal.tech': 'Rendu', 'modal.duration': 'Durée',
  'modal.noFields': 'Ce style n’a aucun champ modifiable.', 'modal.listHint': 'Un élément par ligne, jusqu’à {n}.', 'modal.keys': 'Espace lecture · ← → changer de style · Échap fermer',
  'modal.of': '{i} sur {n}', 'modal.actions': 'Actions', 'modal.on': 'Oui',
  'act.copyPrompt': 'Copier le prompt', 'act.copyLink': 'Copier le lien', 'act.studio': 'Ouvrir dans le Studio', 'act.export': 'Exporter en MP4', 'act.png': 'Télécharger le PNG', 'act.cancel': 'Annuler',
  'toast.prompt': 'Prompt copié avec votre texte actuel', 'toast.link': 'Lien de partage copié', 'export.preparing': 'Préparation de l’export', 'export.audio': 'Mixage de la bande-son',
  'export.rendering': 'Rendu {p} %', 'export.done': 'Exporté : {file}', 'export.cancelled': 'Export annulé',
  'export.unavailable': 'L’export n’a pas pu se charger. Rechargez la page ou exportez depuis le Studio.', 'export.unsupported': 'Ce navigateur ne peut pas encoder de vidéo. Essayez un Chrome, Edge ou Safari récent.',
  'export.failed': 'Échec de l’export : {msg}', 'deeplink.missing': 'Le style « {id} » est introuvable. Toute la bibliothèque est affichée.', 'png.done': 'Enregistré : {file}',
  'footer.tagline': 'Canvas, WebGL et WebCodecs. Chaque image est rendue sur votre machine.', 'footer.credit': 'Inspiré du projet open source explainer-video (MIT)',
  'footer.product': 'Produit', 'footer.resources': 'Ressources', 'footer.studio': 'Studio', 'footer.thumbs': 'Miniatures', 'footer.skill': 'Skill pour agents',
  'footer.license': 'Licence (MIT)', 'footer.source': 'Code source',
};

const de = {
  'skip': 'Zum Inhalt springen', 'nav.primary': 'Hauptnavigation', 'nav.styles': 'Stile', 'nav.studio': 'Studio', 'nav.thumbs': 'Thumbnails',
  'nav.github': 'Quellcode auf GitHub', 'theme.toggle': 'Design wechseln', 'theme.toLight': 'Zum hellen Design wechseln', 'theme.toDark': 'Zum dunklen Design wechseln', 'lang.label': 'Sprache',
  'hero.eyebrow': 'Open Source · MIT · Läuft im Browser', 'hero.title1': 'Erklärvideos', 'hero.title2': 'aus purem Code.',
  'hero.sub': 'Vorschau, Bearbeitung und MP4-Export direkt im Browser. Jedes Bild ist eine Funktion der Zeit: deterministisch, skriptbar und kostenlos. 0 $ Renderkosten.',
  'hero.cta': 'Im Studio starten', 'hero.browse': 'Stile ansehen', 'hero.surprise': 'Zufallsstil', 'hero.featured': 'Ausgewählte Stile', 'hero.customize': 'Anpassen',
  'hero.play': 'Abspielen', 'hero.pause': 'Pausieren', 'hero.stage': 'Live-Vorschau von {title}',
  'stat.styles': '{n} Stile', 'stat.collections': '{n} Sammlungen', 'stat.cost': '0 $ Renderkosten',
  'install.label': 'Wege zum Rendern', 'install.browser': 'Browser', 'install.cli': 'CLI', 'install.skill': 'Claude-Code-Skill',
  'install.browserText': 'Keine Installation. Stil wählen, Text bearbeiten, MP4 exportieren.', 'install.cliText': 'Headless im Terminal rendern, bildgenau und reproduzierbar.',
  'install.skillText': 'Füge das in deinen Coding-Agenten ein, um Videos per Prompt zu erstellen.', 'install.open': 'Studio öffnen',
  'copy': 'Kopieren', 'copied': 'Kopiert', 'copyFailed': 'Kopieren fehlgeschlagen. Markiere den Text und kopiere ihn manuell.',
  'lib.title': 'Die Stilbibliothek', 'lib.sub': 'Fahre über eine Karte, um sie live abzuspielen. Öffne sie, um jeden Text zu bearbeiten, das Format zu wechseln und zu exportieren.',
  'search.label': 'Stile durchsuchen', 'search.ph': 'Stile, Tags, Stimmungen suchen', 'filter.browse': 'Entdecken', 'filter.featured': 'Ausgewählt', 'filter.all': 'Alle Stile',
  'filter.collections': 'Sammlungen', 'filter.label': 'Stile filtern', 'tech.label': 'Rendering', 'tech.all': 'Alle', 'sort.label': 'Sortieren', 'sort.curated': 'Kuratiert',
  'sort.az': 'A bis Z', 'sort.short': 'Kürzeste zuerst', 'sort.long': 'Längste zuerst', 'results.one': '{n} Stil', 'results.other': '{n} Stile',
  'empty.title': 'Keine Stile passen zu deinen Filtern', 'empty.body': 'Versuche eine breitere Suche, eine andere Sammlung oder setze alles zurück.', 'empty.clear': 'Filter zurücksetzen',
  'loading': 'Stilbibliothek wird geladen', 'registry.error': 'Die Stilbibliothek konnte nicht geladen werden. Lade die Seite neu, um es erneut zu versuchen.',
  'card.error': 'Dieser Stil konnte nicht gerendert werden', 'card.featured': 'Ausgewählt',
  'modal.label': 'Stilvorschau', 'modal.close': 'Vorschau schließen', 'modal.prev': 'Vorheriger Stil', 'modal.next': 'Nächster Stil', 'modal.play': 'Abspielen',
  'modal.pause': 'Pausieren', 'modal.seek': 'Position', 'modal.aspect': 'Seitenverhältnis', 'modal.soundOn': 'Ton aus', 'modal.soundOff': 'Ton an',
  'modal.soundUnavailable': 'Der Ton konnte in diesem Browser nicht starten. Lade die Seite neu, um es erneut zu versuchen.', 'modal.customize': 'Anpassen', 'modal.reset': 'Zurücksetzen', 'modal.resetDone': 'Standardtext wiederhergestellt',
  'modal.bestFor': 'Ideal für', 'modal.palette': 'Palette', 'modal.details': 'Details', 'modal.mood': 'Stimmung', 'modal.tech': 'Rendering', 'modal.duration': 'Länge',
  'modal.noFields': 'Dieser Stil hat keine bearbeitbaren Felder.', 'modal.listHint': 'Ein Eintrag pro Zeile, bis zu {n}.', 'modal.keys': 'Leertaste abspielen · ← → Stil wechseln · Esc schließen',
  'modal.of': '{i} von {n}', 'modal.actions': 'Aktionen', 'modal.on': 'An',
  'act.copyPrompt': 'Prompt kopieren', 'act.copyLink': 'Link kopieren', 'act.studio': 'Im Studio öffnen', 'act.export': 'MP4 exportieren', 'act.png': 'PNG herunterladen', 'act.cancel': 'Abbrechen',
  'toast.prompt': 'Prompt mit deinem aktuellen Text kopiert', 'toast.link': 'Link kopiert', 'export.preparing': 'Export wird vorbereitet', 'export.audio': 'Soundtrack wird gemischt',
  'export.rendering': 'Rendern {p} %', 'export.done': 'Exportiert: {file}', 'export.cancelled': 'Export abgebrochen',
  'export.unavailable': 'Der Export konnte nicht geladen werden. Lade die Seite neu oder exportiere im Studio.', 'export.unsupported': 'Dieser Browser kann kein Video kodieren. Nutze ein aktuelles Chrome, Edge oder Safari.',
  'export.failed': 'Export fehlgeschlagen: {msg}', 'deeplink.missing': 'Der Stil „{id}“ wurde nicht gefunden. Die ganze Bibliothek wird angezeigt.', 'png.done': 'Gespeichert: {file}',
  'footer.tagline': 'Canvas, WebGL und WebCodecs. Jedes Bild wird auf deinem Gerät gerendert.', 'footer.credit': 'Inspiriert vom Open-Source-Projekt explainer-video (MIT)',
  'footer.product': 'Produkt', 'footer.resources': 'Ressourcen', 'footer.studio': 'Studio', 'footer.thumbs': 'Thumbnails', 'footer.skill': 'Agenten-Skill',
  'footer.license': 'Lizenz (MIT)', 'footer.source': 'Quellcode',
};

const ptBR = {
  'skip': 'Pular para o conteúdo', 'nav.primary': 'Principal', 'nav.styles': 'Estilos', 'nav.studio': 'Estúdio', 'nav.thumbs': 'Miniaturas',
  'nav.github': 'Código-fonte no GitHub', 'theme.toggle': 'Alternar tema', 'theme.toLight': 'Mudar para o tema claro', 'theme.toDark': 'Mudar para o tema escuro', 'lang.label': 'Idioma',
  'hero.eyebrow': 'Código aberto · MIT · Roda no navegador', 'hero.title1': 'Vídeos explicativos', 'hero.title2': 'feitos só com código.',
  'hero.sub': 'Visualize, edite e exporte MP4 direto no navegador. Cada quadro é uma função do tempo: renders determinísticos, programáveis e gratuitos. US$ 0 em renderização.',
  'hero.cta': 'Começar no Estúdio', 'hero.browse': 'Ver estilos', 'hero.surprise': 'Me surpreenda', 'hero.featured': 'Estilos em destaque', 'hero.customize': 'Personalizar',
  'hero.play': 'Reproduzir', 'hero.pause': 'Pausar', 'hero.stage': 'Prévia ao vivo de {title}',
  'stat.styles': '{n} estilos', 'stat.collections': '{n} coleções', 'stat.cost': 'US$ 0 em render',
  'install.label': 'Formas de renderizar', 'install.browser': 'Navegador', 'install.cli': 'CLI', 'install.skill': 'Skill do Claude Code',
  'install.browserText': 'Nada para instalar. Escolha um estilo, edite o texto e exporte um MP4.', 'install.cliText': 'Renderize sem interface pelo terminal, quadro a quadro e reproduzível.',
  'install.skillText': 'Cole isto no seu agente de código para criar vídeos a partir de um prompt.', 'install.open': 'Abrir Estúdio',
  'copy': 'Copiar', 'copied': 'Copiado', 'copyFailed': 'Não foi possível copiar. Selecione o texto e copie manualmente.',
  'lib.title': 'A biblioteca de estilos', 'lib.sub': 'Passe o mouse sobre um card para vê-lo ao vivo. Abra para editar cada texto, trocar o formato e exportar.',
  'search.label': 'Buscar estilos', 'search.ph': 'Busque estilos, tags, climas', 'filter.browse': 'Explorar', 'filter.featured': 'Destaques', 'filter.all': 'Todos os estilos',
  'filter.collections': 'Coleções', 'filter.label': 'Filtrar estilos', 'tech.label': 'Renderização', 'tech.all': 'Todos', 'sort.label': 'Ordenar', 'sort.curated': 'Curadoria',
  'sort.az': 'A a Z', 'sort.short': 'Mais curtos primeiro', 'sort.long': 'Mais longos primeiro', 'results.one': '{n} estilo', 'results.other': '{n} estilos',
  'empty.title': 'Nenhum estilo corresponde aos filtros', 'empty.body': 'Tente uma busca mais ampla, outra coleção ou limpe tudo.', 'empty.clear': 'Limpar filtros',
  'loading': 'Carregando a biblioteca de estilos', 'registry.error': 'Não foi possível carregar a biblioteca de estilos. Recarregue a página para tentar de novo.',
  'card.error': 'Este estilo não pôde ser renderizado', 'card.featured': 'Destaque',
  'modal.label': 'Prévia do estilo', 'modal.close': 'Fechar prévia', 'modal.prev': 'Estilo anterior', 'modal.next': 'Próximo estilo', 'modal.play': 'Reproduzir',
  'modal.pause': 'Pausar', 'modal.seek': 'Posição', 'modal.aspect': 'Proporção', 'modal.soundOn': 'Silenciar', 'modal.soundOff': 'Ativar som',
  'modal.soundUnavailable': 'Não foi possível iniciar o som neste navegador. Recarregue a página para tentar de novo.', 'modal.customize': 'Personalizar', 'modal.reset': 'Restaurar', 'modal.resetDone': 'Texto padrão restaurado',
  'modal.bestFor': 'Ideal para', 'modal.palette': 'Paleta', 'modal.details': 'Detalhes', 'modal.mood': 'Clima', 'modal.tech': 'Renderização', 'modal.duration': 'Duração',
  'modal.noFields': 'Este estilo não tem campos editáveis.', 'modal.listHint': 'Um item por linha, até {n}.', 'modal.keys': 'Espaço reproduzir · ← → trocar estilo · Esc fechar',
  'modal.of': '{i} de {n}', 'modal.actions': 'Ações', 'modal.on': 'Sim',
  'act.copyPrompt': 'Copiar prompt', 'act.copyLink': 'Copiar link', 'act.studio': 'Abrir no Estúdio', 'act.export': 'Exportar MP4', 'act.png': 'Baixar PNG', 'act.cancel': 'Cancelar',
  'toast.prompt': 'Prompt copiado com o seu texto atual', 'toast.link': 'Link copiado', 'export.preparing': 'Preparando a exportação', 'export.audio': 'Mixando a trilha sonora',
  'export.rendering': 'Renderizando {p}%', 'export.done': 'Exportado {file}', 'export.cancelled': 'Exportação cancelada',
  'export.unavailable': 'Não foi possível carregar a exportação. Recarregue a página ou exporte pelo Estúdio.', 'export.unsupported': 'Este navegador não consegue codificar vídeo. Use um Chrome, Edge ou Safari recente.',
  'export.failed': 'A exportação falhou: {msg}', 'deeplink.missing': 'O estilo "{id}" não foi encontrado. Mostrando a biblioteca completa.', 'png.done': 'Salvo {file}',
  'footer.tagline': 'Canvas, WebGL e WebCodecs. Cada quadro é renderizado na sua máquina.', 'footer.credit': 'Inspirado no projeto de código aberto explainer-video (MIT)',
  'footer.product': 'Produto', 'footer.resources': 'Recursos', 'footer.studio': 'Estúdio', 'footer.thumbs': 'Miniaturas', 'footer.skill': 'Skill para agentes',
  'footer.license': 'Licença (MIT)', 'footer.source': 'Código-fonte',
};

const ja = {
  'skip': '本文へスキップ', 'nav.primary': 'メインナビゲーション', 'nav.styles': 'スタイル', 'nav.studio': 'スタジオ', 'nav.thumbs': 'サムネイル',
  'nav.github': 'GitHub のソースコード', 'theme.toggle': 'テーマを切り替え', 'theme.toLight': 'ライトテーマに切り替え', 'theme.toDark': 'ダークテーマに切り替え', 'lang.label': '言語',
  'hero.eyebrow': 'オープンソース · MIT · ブラウザで動作', 'hero.title1': '解説動画を', 'hero.title2': 'コードだけで。',
  'hero.sub': 'プレビュー、編集、MP4 書き出しまでブラウザ内で完結。すべてのフレームは時間の関数なので、レンダリングは決定的でスクリプト可能、しかも無料。レンダリング費用は 0 ドル。',
  'hero.cta': 'スタジオで始める', 'hero.browse': 'スタイルを見る', 'hero.surprise': 'おまかせ', 'hero.featured': '注目のスタイル', 'hero.customize': 'カスタマイズ',
  'hero.play': '再生', 'hero.pause': '一時停止', 'hero.stage': '{title} のライブプレビュー',
  'stat.styles': '{n} スタイル', 'stat.collections': '{n} コレクション', 'stat.cost': 'レンダリング費 0 ドル',
  'install.label': 'レンダリング方法', 'install.browser': 'ブラウザ', 'install.cli': 'CLI', 'install.skill': 'Claude Code スキル',
  'install.browserText': 'インストール不要。スタイルを選び、テキストを編集して MP4 を書き出すだけ。', 'install.cliText': 'ターミナルからヘッドレスでレンダリング。フレーム単位で正確かつ再現可能。',
  'install.skillText': 'これをコーディングエージェントに貼り付ければ、プロンプトから動画を作れます。', 'install.open': 'スタジオを開く',
  'copy': 'コピー', 'copied': 'コピーしました', 'copyFailed': 'コピーできませんでした。テキストを選択して手動でコピーしてください。',
  'lib.title': 'スタイルライブラリ', 'lib.sub': 'カードにカーソルを合わせるとライブ再生。開けばすべてのテキスト編集、アスペクト比の切り替え、書き出しができます。',
  'search.label': 'スタイルを検索', 'search.ph': 'スタイル、タグ、ムードで検索', 'filter.browse': '一覧', 'filter.featured': '注目', 'filter.all': 'すべてのスタイル',
  'filter.collections': 'コレクション', 'filter.label': 'スタイルを絞り込む', 'tech.label': 'レンダリング', 'tech.all': 'すべて', 'sort.label': '並び替え', 'sort.curated': 'おすすめ順',
  'sort.az': 'A から Z', 'sort.short': '短い順', 'sort.long': '長い順', 'results.one': '{n} スタイル', 'results.other': '{n} スタイル',
  'empty.title': '条件に一致するスタイルはありません', 'empty.body': '検索語を広げるか、別のコレクションを選ぶか、条件をすべてクリアしてください。', 'empty.clear': '条件をクリア',
  'loading': 'スタイルライブラリを読み込み中', 'registry.error': 'スタイルライブラリを読み込めませんでした。ページを再読み込みしてください。',
  'card.error': 'このスタイルはレンダリングに失敗しました', 'card.featured': '注目',
  'modal.label': 'スタイルのプレビュー', 'modal.close': 'プレビューを閉じる', 'modal.prev': '前のスタイル', 'modal.next': '次のスタイル', 'modal.play': '再生',
  'modal.pause': '一時停止', 'modal.seek': 'シーク', 'modal.aspect': 'アスペクト比', 'modal.soundOn': 'ミュート', 'modal.soundOff': 'サウンドをオン',
  'modal.soundUnavailable': 'このブラウザではサウンドを開始できませんでした。ページを再読み込みしてもう一度お試しください。', 'modal.customize': 'カスタマイズ', 'modal.reset': 'リセット', 'modal.resetDone': 'デフォルトのテキストに戻しました',
  'modal.bestFor': 'おすすめの用途', 'modal.palette': 'パレット', 'modal.details': '詳細', 'modal.mood': 'ムード', 'modal.tech': 'レンダリング', 'modal.duration': '長さ',
  'modal.noFields': 'このスタイルには編集可能な項目がありません。', 'modal.listHint': '1 行に 1 項目、最大 {n} 件。', 'modal.keys': 'Space 再生 · ← → スタイル切替 · Esc 閉じる',
  'modal.of': '{i} / {n}', 'modal.actions': '操作', 'modal.on': 'オン',
  'act.copyPrompt': 'プロンプトをコピー', 'act.copyLink': '共有リンクをコピー', 'act.studio': 'スタジオで開く', 'act.export': 'MP4 を書き出す', 'act.png': 'PNG をダウンロード', 'act.cancel': 'キャンセル',
  'toast.prompt': '現在のテキストを反映したプロンプトをコピーしました', 'toast.link': '共有リンクをコピーしました', 'export.preparing': '書き出しを準備中', 'export.audio': 'サウンドトラックをミックス中',
  'export.rendering': 'レンダリング中 {p}%', 'export.done': '{file} を書き出しました', 'export.cancelled': '書き出しをキャンセルしました',
  'export.unavailable': '書き出し機能を読み込めませんでした。ページを再読み込みするか、スタジオから書き出してください。', 'export.unsupported': 'このブラウザは動画をエンコードできません。最新の Chrome、Edge、Safari をお使いください。',
  'export.failed': '書き出しに失敗しました: {msg}', 'deeplink.missing': 'スタイル「{id}」が見つかりません。ライブラリ全体を表示しています。', 'png.done': '{file} を保存しました',
  'footer.tagline': 'Canvas、WebGL、WebCodecs。すべてのフレームはあなたのマシンでレンダリングされます。', 'footer.credit': 'オープンソースの explainer-video プロジェクト (MIT) に着想を得ています',
  'footer.product': 'プロダクト', 'footer.resources': 'リソース', 'footer.studio': 'スタジオ', 'footer.thumbs': 'サムネイル', 'footer.skill': 'エージェント用スキル',
  'footer.license': 'ライセンス (MIT)', 'footer.source': 'ソースコード',
};

const zhCN = {
  'skip': '跳到主要内容', 'nav.primary': '主导航', 'nav.styles': '风格', 'nav.studio': '工作室', 'nav.thumbs': '缩略图',
  'nav.github': 'GitHub 上的源代码', 'theme.toggle': '切换主题', 'theme.toLight': '切换到浅色主题', 'theme.toDark': '切换到深色主题', 'lang.label': '语言',
  'hero.eyebrow': '开源 · MIT · 在浏览器中运行', 'hero.title1': '讲解视频，', 'hero.title2': '纯代码生成。',
  'hero.sub': '在浏览器中直接预览、编辑并导出 MP4。每一帧都是时间的函数，渲染结果确定、可脚本化且免费。渲染费用 0 美元。',
  'hero.cta': '在工作室开始', 'hero.browse': '浏览风格', 'hero.surprise': '随便看看', 'hero.featured': '精选风格', 'hero.customize': '自定义',
  'hero.play': '播放', 'hero.pause': '暂停', 'hero.stage': '{title} 的实时预览',
  'stat.styles': '{n} 种风格', 'stat.collections': '{n} 个合集', 'stat.cost': '渲染费用 0 美元',
  'install.label': '渲染方式', 'install.browser': '浏览器', 'install.cli': '命令行', 'install.skill': 'Claude Code 技能',
  'install.browserText': '无需安装。选择风格、编辑文案、导出 MP4。', 'install.cliText': '在终端中无头渲染，逐帧精确且可复现。',
  'install.skillText': '把这段话粘贴给你的编程智能体，即可用提示词生成视频。', 'install.open': '打开工作室',
  'copy': '复制', 'copied': '已复制', 'copyFailed': '复制失败。请选中文本后手动复制。',
  'lib.title': '风格库', 'lib.sub': '将鼠标悬停在卡片上即可实时播放。打开后可编辑每一行文案、切换画幅比例并导出。',
  'search.label': '搜索风格', 'search.ph': '搜索风格、标签、情绪', 'filter.browse': '浏览', 'filter.featured': '精选', 'filter.all': '全部风格',
  'filter.collections': '合集', 'filter.label': '筛选风格', 'tech.label': '渲染方式', 'tech.all': '全部', 'sort.label': '排序', 'sort.curated': '精选顺序',
  'sort.az': '按字母顺序', 'sort.short': '时长从短到长', 'sort.long': '时长从长到短', 'results.one': '{n} 种风格', 'results.other': '{n} 种风格',
  'empty.title': '没有符合筛选条件的风格', 'empty.body': '试试更宽泛的搜索词、其他合集，或清除全部筛选。', 'empty.clear': '清除筛选',
  'loading': '正在加载风格库', 'registry.error': '无法加载风格库。请刷新页面重试。',
  'card.error': '此风格渲染失败', 'card.featured': '精选',
  'modal.label': '风格预览', 'modal.close': '关闭预览', 'modal.prev': '上一个风格', 'modal.next': '下一个风格', 'modal.play': '播放',
  'modal.pause': '暂停', 'modal.seek': '定位', 'modal.aspect': '画幅比例', 'modal.soundOn': '静音', 'modal.soundOff': '开启声音',
  'modal.soundUnavailable': '此浏览器无法启动声音。请刷新页面后重试。', 'modal.customize': '自定义', 'modal.reset': '重置', 'modal.resetDone': '已恢复默认文案',
  'modal.bestFor': '适用场景', 'modal.palette': '配色', 'modal.details': '详情', 'modal.mood': '情绪', 'modal.tech': '渲染方式', 'modal.duration': '时长',
  'modal.noFields': '此风格没有可编辑的字段。', 'modal.listHint': '每行一项，最多 {n} 项。', 'modal.keys': '空格 播放 · ← → 切换风格 · Esc 关闭',
  'modal.of': '第 {i} / {n} 个', 'modal.actions': '操作', 'modal.on': '开',
  'act.copyPrompt': '复制提示词', 'act.copyLink': '复制分享链接', 'act.studio': '在工作室中打开', 'act.export': '导出 MP4', 'act.png': '下载 PNG', 'act.cancel': '取消',
  'toast.prompt': '已复制提示词，并填入当前文案', 'toast.link': '已复制分享链接', 'export.preparing': '正在准备导出', 'export.audio': '正在混合配乐',
  'export.rendering': '渲染中 {p}%', 'export.done': '已导出 {file}', 'export.cancelled': '已取消导出',
  'export.unavailable': '无法加载导出功能。请刷新页面，或在工作室中导出。', 'export.unsupported': '此浏览器无法编码视频。请使用最新版 Chrome、Edge 或 Safari。',
  'export.failed': '导出失败：{msg}', 'deeplink.missing': '未找到样式“{id}”。已显示完整样式库。', 'png.done': '已保存 {file}',
  'footer.tagline': 'Canvas、WebGL 与 WebCodecs。每一帧都在你的设备上渲染。', 'footer.credit': '灵感来自开源项目 explainer-video (MIT)',
  'footer.product': '产品', 'footer.resources': '资源', 'footer.studio': '工作室', 'footer.thumbs': '缩略图', 'footer.skill': '智能体技能',
  'footer.license': '许可证 (MIT)', 'footer.source': '源代码',
};

const ko = {
  'skip': '본문으로 건너뛰기', 'nav.primary': '주요 메뉴', 'nav.styles': '스타일', 'nav.studio': '스튜디오', 'nav.thumbs': '썸네일',
  'nav.github': 'GitHub 소스 코드', 'theme.toggle': '테마 전환', 'theme.toLight': '라이트 테마로 전환', 'theme.toDark': '다크 테마로 전환', 'lang.label': '언어',
  'hero.eyebrow': '오픈 소스 · MIT · 브라우저에서 실행', 'hero.title1': '설명 영상을', 'hero.title2': '코드만으로.',
  'hero.sub': '미리보기, 편집, MP4 내보내기를 모두 브라우저에서. 모든 프레임이 시간의 함수라 렌더링이 결정적이고 스크립트로 제어되며 무료입니다. 렌더링 비용 0달러.',
  'hero.cta': '스튜디오에서 시작', 'hero.browse': '스타일 둘러보기', 'hero.surprise': '무작위 스타일', 'hero.featured': '추천 스타일', 'hero.customize': '사용자 지정',
  'hero.play': '재생', 'hero.pause': '일시정지', 'hero.stage': '{title} 실시간 미리보기',
  'stat.styles': '스타일 {n}개', 'stat.collections': '컬렉션 {n}개', 'stat.cost': '렌더링 비용 0달러',
  'install.label': '렌더링 방법', 'install.browser': '브라우저', 'install.cli': 'CLI', 'install.skill': 'Claude Code 스킬',
  'install.browserText': '설치할 것이 없습니다. 스타일을 고르고 문구를 고친 뒤 MP4로 내보내세요.', 'install.cliText': '터미널에서 헤드리스로 렌더링합니다. 프레임 단위로 정확하고 재현 가능합니다.',
  'install.skillText': '코딩 에이전트에 붙여 넣으면 프롬프트로 영상을 만들 수 있습니다.', 'install.open': '스튜디오 열기',
  'copy': '복사', 'copied': '복사됨', 'copyFailed': '복사하지 못했습니다. 텍스트를 선택해 직접 복사하세요.',
  'lib.title': '스타일 라이브러리', 'lib.sub': '카드에 마우스를 올리면 실시간으로 재생됩니다. 열면 모든 문구를 편집하고, 화면 비율을 바꾸고, 내보낼 수 있습니다.',
  'search.label': '스타일 검색', 'search.ph': '스타일, 태그, 분위기 검색', 'filter.browse': '둘러보기', 'filter.featured': '추천', 'filter.all': '전체 스타일',
  'filter.collections': '컬렉션', 'filter.label': '스타일 필터', 'tech.label': '렌더링', 'tech.all': '전체', 'sort.label': '정렬', 'sort.curated': '추천순',
  'sort.az': '이름순', 'sort.short': '짧은 순', 'sort.long': '긴 순', 'results.one': '스타일 {n}개', 'results.other': '스타일 {n}개',
  'empty.title': '필터와 일치하는 스타일이 없습니다', 'empty.body': '검색어를 넓히거나 다른 컬렉션을 선택하거나 필터를 모두 지워 보세요.', 'empty.clear': '필터 지우기',
  'loading': '스타일 라이브러리를 불러오는 중', 'registry.error': '스타일 라이브러리를 불러오지 못했습니다. 페이지를 새로고침해 다시 시도하세요.',
  'card.error': '이 스타일을 렌더링하지 못했습니다', 'card.featured': '추천',
  'modal.label': '스타일 미리보기', 'modal.close': '미리보기 닫기', 'modal.prev': '이전 스타일', 'modal.next': '다음 스타일', 'modal.play': '재생',
  'modal.pause': '일시정지', 'modal.seek': '탐색', 'modal.aspect': '화면 비율', 'modal.soundOn': '음소거', 'modal.soundOff': '소리 켜기',
  'modal.soundUnavailable': '이 브라우저에서 소리를 시작하지 못했습니다. 페이지를 새로고침해 다시 시도하세요.', 'modal.customize': '사용자 지정', 'modal.reset': '초기화', 'modal.resetDone': '기본 문구로 되돌렸습니다',
  'modal.bestFor': '추천 용도', 'modal.palette': '팔레트', 'modal.details': '세부 정보', 'modal.mood': '분위기', 'modal.tech': '렌더링', 'modal.duration': '길이',
  'modal.noFields': '이 스타일에는 편집할 항목이 없습니다.', 'modal.listHint': '한 줄에 하나씩, 최대 {n}개.', 'modal.keys': 'Space 재생 · ← → 스타일 전환 · Esc 닫기',
  'modal.of': '{n}개 중 {i}번째', 'modal.actions': '작업', 'modal.on': '켜짐',
  'act.copyPrompt': '프롬프트 복사', 'act.copyLink': '공유 링크 복사', 'act.studio': '스튜디오에서 열기', 'act.export': 'MP4 내보내기', 'act.png': 'PNG 다운로드', 'act.cancel': '취소',
  'toast.prompt': '현재 문구를 채운 프롬프트를 복사했습니다', 'toast.link': '공유 링크를 복사했습니다', 'export.preparing': '내보내기 준비 중', 'export.audio': '사운드트랙 믹싱 중',
  'export.rendering': '렌더링 {p}%', 'export.done': '{file} 내보내기 완료', 'export.cancelled': '내보내기를 취소했습니다',
  'export.unavailable': '내보내기 기능을 불러오지 못했습니다. 페이지를 새로고침하거나 스튜디오에서 내보내세요.', 'export.unsupported': '이 브라우저는 동영상을 인코딩할 수 없습니다. 최신 Chrome, Edge 또는 Safari를 사용하세요.',
  'export.failed': '내보내기 실패: {msg}', 'deeplink.missing': '스타일 "{id}"을(를) 찾을 수 없습니다. 전체 라이브러리를 표시합니다.', 'png.done': '{file} 저장 완료',
  'footer.tagline': 'Canvas, WebGL, WebCodecs. 모든 프레임은 내 기기에서 렌더링됩니다.', 'footer.credit': '오픈 소스 explainer-video 프로젝트(MIT)에서 영감을 받았습니다',
  'footer.product': '제품', 'footer.resources': '자료', 'footer.studio': '스튜디오', 'footer.thumbs': '썸네일', 'footer.skill': '에이전트 스킬',
  'footer.license': '라이선스 (MIT)', 'footer.source': '소스 코드',
};

export const STRINGS = { en, es, fr, de, 'pt-BR': ptBR, ja, 'zh-CN': zhCN, ko };

const KEY = 'xv.lang';
let lang = 'en';
const listeners = new Set();

/** Map any tag ("pt", "zh-Hans", "EN-us") to a supported code, or null. */
export function matchLang(tag) {
  if (!tag) return null;
  const s = String(tag).trim().toLowerCase();
  const exact = LANGS.find((l) => l.code.toLowerCase() === s);
  if (exact) return exact.code;
  const base = s.split(/[-_]/)[0];
  if (base === 'pt') return 'pt-BR';
  if (base === 'zh') return 'zh-CN';
  return LANGS.find((l) => l.code.toLowerCase() === base)?.code || null;
}

/** Priority: ?lang= > saved choice > browser languages > English. */
export function initI18n() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  const fromQuery = matchLang(new URLSearchParams(location.search).get('lang'));
  const fromNav = (navigator.languages || [navigator.language]).map(matchLang).find(Boolean);
  lang = fromQuery || matchLang(saved) || fromNav || 'en';
  if (fromQuery) { try { localStorage.setItem(KEY, lang); } catch { /* ignore */ } }
  document.documentElement.lang = lang;
  return lang;
}

export const getLang = () => lang;

export function setLang(code) {
  const next = matchLang(code) || 'en';
  if (next === lang) return;
  lang = next;
  try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
  document.documentElement.lang = lang;
  applyI18n(document);
  for (const fn of listeners) fn(lang);
}

export function onLangChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Translate a key; {name} placeholders are filled from vars. Falls back to English, then the key. */
export function t(key, vars) {
  let s = STRINGS[lang]?.[key] ?? en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

/** Plural-aware count label using `<base>.one` / `<base>.other`. */
export function tn(base, n) { return t(n === 1 ? `${base}.one` : `${base}.other`, { n: n.toLocaleString(lang) }); }

export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  for (const el of root.querySelectorAll('[data-i18n-ph]')) el.setAttribute('placeholder', t(el.dataset.i18nPh));
  for (const el of root.querySelectorAll('[data-i18n-tip]')) el.setAttribute('data-tip', t(el.dataset.i18nTip));
}
