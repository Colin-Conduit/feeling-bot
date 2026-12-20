// Optional UI features of <feeling-bot>. Switch on the ones you want with
// features="gallery dock", or all of them with the "aio" attribute.
//
// A feature module exports:
//   name   its name in the features list
//   css    CSS text added to the shadow root (use the --fb-* tokens in styles.js)
//   mount(ctx) -> cleanup function
//
// ctx is built in element.js (_mountFeatures):
//   host      the <feeling-bot> element
//   root      its shadow root: append your UI here
//   bot       the createFeelingBot API
//   commands  the command registry (commands.js): register every action here
//   controls  the Controls panel API, or null
//   addSection(title, el, { open }) -> the <details> added to the Controls panel, or null
//   toast(text)
//   store     { get(key, fallback), set(key, value) } backed by localStorage
//   actions   { savePng, recordClip, openExport, downloadConfig, importConfig, saveSheet }
//   has(name) true when another feature is switched on
import * as theme from './theme.js';
import * as gallery from './gallery.js';
import * as editor from './editor.js';
import * as assistant from './assistant.js';
import * as audio from './audio.js';
import * as share from './share.js';
import * as dock from './dock.js';
import * as palette from './palette.js';

// Mount order: the palette and dock come last so they can list what the
// others registered.
export const FEATURES = [theme, gallery, editor, assistant, audio, share, dock, palette];
