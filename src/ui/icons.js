const svg = (body, sw = 1.6) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  left: svg('<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>'),
  right: svg('<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>'),
  chevron: svg('<path d="M6 9l6 6 6-6"/>', 2),
  close: svg('<path d="M6 6l12 12"/><path d="M18 6L6 18"/>', 2),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2),
  // Dock, palette and gallery icons: 24x24, drawn to read at 18px.
  grid: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>'),
  think: svg('<path d="M10.5 4c.6 4.4 2.1 5.9 6.5 6.5-4.4.6-5.9 2.1-6.5 6.5-.6-4.4-2.1-5.9-6.5-6.5C8.4 9.9 9.9 8.4 10.5 4z"/><path d="M18.5 15.5v4.5"/><path d="M16.25 17.75h4.5"/>'),
  dice: svg('<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" stroke-width="2.4"/>'),
  sliders: svg('<path d="M4 8h9"/><path d="M19 8h1"/><circle cx="16" cy="8" r="2.5"/><path d="M4 16h1"/><path d="M11 16h9"/><circle cx="8" cy="16" r="2.5"/>'),
  chat: svg('<path d="M6 4.5h12a2.5 2.5 0 012.5 2.5v7a2.5 2.5 0 01-2.5 2.5h-6.5L7.5 20v-3.5H6A2.5 2.5 0 013.5 14V7A2.5 2.5 0 016 4.5z"/>'),
  mic: svg('<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0"/><path d="M12 18v3"/><path d="M9 21h6"/>'),
  palette: svg('<path d="M12 3.5a8.5 8.5 0 100 17c1.3 0 2-.8 2-1.7 0-.9-.7-1.4-.7-2.2 0-.9.7-1.6 1.7-1.6h1.6a3.9 3.9 0 003.9-3.9c0-4.1-3.9-7.6-8.5-7.6z"/><path d="M7.5 12h.01M9.5 8h.01M14.5 8h.01" stroke-width="2.4"/>'),
  sun: svg('<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>'),
  moon: svg('<path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z"/>'),
  camera: svg('<path d="M4 9a2 2 0 012-2h2l1.5-2h5L16 7h2a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2z"/><circle cx="12" cy="13" r="3.4"/>'),
  record: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.6" fill="currentColor"/>'),
  link: svg('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>'),
  expand: svg('<path d="M4 9.5V4h5.5"/><path d="M20 9.5V4h-5.5"/><path d="M4 14.5V20h5.5"/><path d="M20 14.5V20h-5.5"/>'),
  compress: svg('<path d="M9.5 4v5.5H4"/><path d="M14.5 4v5.5H20"/><path d="M9.5 20v-5.5H4"/><path d="M14.5 20v-5.5H20"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  command: svg('<path d="M15 6v12a3 3 0 103-3H6a3 3 0 103 3V6a3 3 0 10-3 3h12a3 3 0 10-3-3z"/>'),
  panel: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M14.5 4.5v15"/>'),
  keyboard: svg('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01" stroke-width="2.2"/><path d="M8 14.2h8"/>'),
  star: svg('<path d="M12 3.5l2.7 5.5 6 .9-4.4 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.3 9.9l6-.9z"/>'),
  trash: svg('<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6 7l1 12.5h10L18 7"/><path d="M10 11v5M14 11v5"/>'),
  plus: svg('<path d="M12 5v14"/><path d="M5 12h14"/>', 2),
  undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>'),
  redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/>'),
};
