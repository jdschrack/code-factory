import { svg } from 'lit';

// Inline SVG icons: 24px box, 1.75px stroke, round caps/joins, no fills.
const PATHS = {
  menu: svg`<path d="M4 7h16M4 12h16M4 17h16"/>`,
  select: svg`<path d="M5 4l13 7-6 1.5L9.5 19z"/>`,
  hand: svg`<path d="M18 11V6a1.5 1.5 0 0 0-3 0v4M15 10V4.5a1.5 1.5 0 0 0-3 0V10M12 10V5.5a1.5 1.5 0 0 0-3 0V12M9 12V8.5a1.5 1.5 0 0 0-3 0V14a6 6 0 0 0 12 0v-3z"/>`,
  frame: svg`<path d="M7 3v18M17 3v18M3 7h18M3 17h18"/>`,
  rect: svg`<rect x="4" y="6" width="16" height="12" rx="2"/>`,
  ellipse: svg`<ellipse cx="12" cy="12" rx="8" ry="7"/>`,
  line: svg`<path d="M5 19L19 5"/>`,
  text: svg`<path d="M5 6h14M12 6v13M9 19h6"/>`,
  button: svg`<rect x="3" y="7" width="18" height="10" rx="5"/><path d="M8 12h8"/>`,
  input: svg`<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 10v4"/>`,
  pin: svg`<path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>`,
  undo: svg`<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>`,
  redo: svg`<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>`,
  code: svg`<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>`,
  play: svg`<path d="M7 5l12 7-12 7z"/>`,
  component: svg`<path d="M12 3l4 4-4 4-4-4zM12 13l4 4-4 4-4-4zM5 10l4 2-4 2-2-2zM19 10l2 2-2 2-4-2z"/>`,
  block: svg`<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>`,
  help: svg`<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2.1-2.3 3.7M12 17.5v.01"/>`,
  panelLeft: svg`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>`,
  panelRight: svg`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>`,
  search: svg`<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>`,
  duplicate: svg`<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>`,
  trash: svg`<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/>`,
  up: svg`<path d="M12 19V5M6 11l6-6 6 6"/>`,
  down: svg`<path d="M12 5v14M6 13l6 6 6-6"/>`,
  parent: svg`<path d="M9 11L4 6l5-5"/><path d="M4 6h9a5 5 0 0 1 5 5v9"/>`,
  edit: svg`<path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16zM13 7l4 4"/>`,
  link: svg`<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>`,
  close: svg`<path d="M6 6l12 12M18 6L6 18"/>`,
  plus: svg`<path d="M12 5v14M5 12h14"/>`,
  back: svg`<path d="M19 12H5M11 6l-6 6 6 6"/>`,
  refresh: svg`<path d="M20 11a8 8 0 1 0 2 5.3M20 4v7h-7"/>`,
  sun: svg`<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,
  moon: svg`<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>`,
  contrast: svg`<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z"/>`,
  layers: svg`<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 4.5 9-4.5"/>`,
  check: svg`<path d="M5 12l5 5L20 7"/>`,
  chevronDown: svg`<path d="M6 9l6 6 6-6"/>`,
  arrowRight: svg`<path d="M5 12h14M13 6l6 6-6 6"/>`,
  stack: svg`<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/>`,
  row: svg`<rect x="4" y="5" width="6" height="14" rx="1.5"/><rect x="14" y="5" width="6" height="14" rx="1.5"/>`,
  grid: svg`<path d="M4 10h16M4 14h16M10 4v16M14 4v16"/><rect x="4" y="4" width="16" height="16" rx="2"/>`,
  sync: svg`<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>`,
};

export function icon(name, size = 18) {
  const path = PATHS[name] || PATHS.rect;
  return svg`<svg
    width=${size}
    height=${size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    style="display:block;flex:none;"
  >${path}</svg>`;
}
