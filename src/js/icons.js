// icons.js — uma única família de ícones (traço 1.75, cantos arredondados). Nenhum emoji como ícone.
const P = {
  play: '<path d="M8 5.5v13l11-6.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  back: '<path d="M17 5v14M15 12 6 5.5v13z"/>',
  next: '<path d="M7 5v14M9 12l9-6.5v13z"/>',
  layer: '<path d="M5 6v12M12 6v12M19 6v12" opacity=".45"/><path d="m9 8 5 4-5 4z"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  warn: '<path d="M12 4 3 19.5h18zM12 10v4.5M12 17v.01"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>',
  shuffle: '<path d="M4 7h3.5c4 0 5 10 9 10H20M4 17h3.5c1.4 0 2.4-1.2 3.3-2.6M20 7h-3.5c-1.4 0-2.4 1.2-3.3 2.6M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/>',
  swap: '<path d="M7 4 3.5 7.5 7 11M3.5 7.5H15M17 13l3.5 3.5L17 20M20.5 16.5H9"/>',
  hint: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  flag: '<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>',
  mountain: '<path d="m3 19 6-11 4 7 2-3 6 7z"/>',
  keys: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
  present: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  freeze: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9v6M14 9v6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  swords: '<path d="M5 19 15 9M15 9V5h4v4h-4zM19 19 9 9M9 9V5H5v4h4z"/>',
};
export function icon(name, size = 18) {
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || ''}</svg>`;
}
