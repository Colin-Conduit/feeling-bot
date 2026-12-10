const svg = (body, sw = 1.6) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  left: svg('<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>'),
  right: svg('<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>'),
  chevron: svg('<path d="M6 9l6 6 6-6"/>', 2),
  close: svg('<path d="M6 6l12 12"/><path d="M18 6L6 18"/>', 2),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2),
};
