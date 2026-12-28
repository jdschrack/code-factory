import { LitElement, html, css } from 'lit';
import { findFrame, findNode, findNodePath, getCanvasTool, isFrameFreeform } from './model.js';
import { MIME_BLOCK, MIME_COMPONENT, MIME_NODE, MIME_PRESET, buildNodeDOM, startInlineEdit } from './artboard-node.js';
import { icon } from './icons.js';

const DRAW_TOOLS = new Set(['frame', 'rect', 'ellipse', 'line', 'text', 'button', 'input']);
const snap4 = (n, altKey) => (altKey ? Math.round(n) : Math.round(n / 4) * 4);

export class StudioCanvas extends LitElement {
  static properties = {
    doc: { type: Object },
    pageId: { type: String },
    selectedFrameId: { type: String },
    selectedNodeId: { type: String },
    mode: { type: String }, // 'design' | 'prototype'
    activeTool: { type: String },
    zoom: { type: Number },
    panX: { type: Number },
    panY: { type: Number },
    editingComponent: { type: Object },
    editingBlock: { type: Object },
    componentInstanceCount: { type: Number },
    statusText: { type: String },
    statusTitle: { type: String },
    statusTone: { type: String },
    canRetrySave: { type: Boolean },
    _arrows: { state: true },
    _hud: { state: true },
    _selBox: { state: true },
    _drawBox: { state: true },
    _ctxMenu: { state: true },
  };

  static styles = css`
    :host {
      --_bg: var(--panel, #ffffff);
      --_ground: var(--ground, #f5f4f0);
      --_sunken: var(--sunken, #eeede7);
      --_ink: var(--ink, #18181b);
      --_muted: var(--muted, #5c5c66);
      --_rule: var(--rule, #e4e2db);
      --_rule-strong: var(--rule-strong, #cfccc2);
      --_accent: var(--accent, #d9480f);
      --_accent-soft: var(--accent-soft, #fff1e8);
      --_accent-text: var(--accent-text, #b83a08);
      --_on-accent: var(--on-accent, #ffffff);
      --_ok: var(--ok, #157347);
      --_ok-tint: var(--ok-tint, #e6f5ec);
      --_info: var(--info, #2255c4);
      --_info-tint: var(--info-tint, #e8effd);
      --_warn: var(--warn, #9a6000);
      --_warn-tint: var(--warn-tint, #fcf0d6);
      --_bad: var(--bad, #c92a2a);
      --_bad-tint: var(--bad-tint, #fdeaea);
      --_mono: var(--mono, ui-monospace, "SF Mono", Menlo, monospace);
      --_sans: var(--sans, "Figtree", system-ui, sans-serif);
      --_radius: var(--radius, 8px);
      --_radius-sm: var(--radius-sm, 6px);
      --_shadow-xs: var(--shadow-xs, 0 1px 2px rgb(24 24 27 / 0.05));
      --_shadow-md: var(--shadow-md, 0 6px 18px -4px rgb(24 24 27 / 0.09));
      display: block;
      position: relative;
      height: 100%;
      width: 100%;
      overflow: hidden;
      background-color: var(--_ground);
      background-image: radial-gradient(var(--_rule-strong) 1px, transparent 1px);
      background-size: 20px 20px;
      font-family: var(--_sans);
      user-select: none;
    }
    button { font: inherit; color: inherit; }
    button:focus-visible, .sel-corner:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .viewport {
      position: absolute;
      inset: 0;
      overflow: hidden;
      cursor: default;
    }
    .viewport[data-tool="hand"] { cursor: grab; }
    .viewport.panning { cursor: grabbing; }
    .viewport[data-drawing="true"],
    .viewport[data-tool="pin"] { cursor: crosshair; }
    .viewport[data-tool="text"] { cursor: text; }

    .stage {
      position: absolute;
      top: 0;
      left: 0;
      transform-origin: 0 0;
      will-change: transform;
    }
    .artboard-wrap {
      position: absolute;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .artboard-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 6px;
      padding: 4px 8px;
      border-radius: var(--_radius);
      background: var(--_bg);
      border: 1px solid var(--_rule-strong);
      cursor: move;
      font-size: 0.75rem;
      color: var(--_ink);
      box-sizing: border-box;
      max-width: 100%;
    }
    .artboard-wrap[data-selected="true"] .artboard-head {
      border-color: var(--_accent);
    }
    .artboard-title {
      font-weight: 700;
      flex: 1 1 110px;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .artboard-controls {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      margin-left: auto;
    }
    .artboard-dim {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      color: var(--_muted);
    }
    .mode-pill {
      display: inline-flex;
      align-items: center;
      min-height: 30px;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: var(--_radius);
      border: 1px solid var(--_rule-strong);
      background: var(--_sunken);
      color: var(--_ink);
      cursor: pointer;
    }
    .mode-pill[data-free="true"] {
      background: var(--_info-tint);
      border-color: var(--_info);
      color: var(--_info);
    }
    .theme-pills {
      display: inline-flex;
      gap: 2px;
      background: var(--_sunken);
      padding: 2px;
      border-radius: var(--_radius);
    }
    .theme-pills button {
      min-height: 28px;
      border: 0;
      background: transparent;
      color: var(--_muted);
      font-size: 0.75rem;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: var(--_radius);
      cursor: pointer;
    }
    .theme-pills button[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_ink);
      font-weight: 700;
    }
    .frame-act {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 30px;
      min-height: 30px;
      border: 0;
      background: transparent;
      color: var(--_muted);
      border-radius: var(--_radius);
      padding: 4px;
      cursor: pointer;
    }
    .frame-act:hover { background: var(--_sunken); color: var(--_ink); }
    .frame-act.danger:hover { background: var(--_bad-tint); color: var(--_bad); }

    .artboard-surface {
      position: relative;
      box-sizing: border-box;
      border-radius: 8px;
      border: 1px solid var(--_rule-strong);
      overflow: auto;
      background: var(--ui-surface-ground, #f1f0ec);
      color: var(--ui-ink, #14161a);
      font-family: var(--ui-font-sans, system-ui, sans-serif);
    }
    .artboard-surface[data-theme="light"] { color-scheme: light; }
    .artboard-surface[data-theme="dark"] { color-scheme: dark; }
    .artboard-surface[data-theme="hc"] { color-scheme: light; }
    .artboard-surface[data-drop-frame="true"] {
      outline: 2px dashed var(--_accent);
      outline-offset: 4px;
    }
    .artboard-wrap[data-selected="true"] .artboard-surface {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .artboard-surface [data-node-id] {
      cursor: pointer;
      transition: outline-color 100ms ease, opacity 100ms ease;
    }
    .viewport[data-drawing="true"] .artboard-surface [data-node-id] { cursor: inherit; }
    .artboard-surface [data-node-id]:hover {
      outline: 1.5px dashed var(--_accent);
      outline-offset: 1px;
    }
    .artboard-surface [data-studio-selected="true"] {
      outline: 2px solid var(--_accent) !important;
      outline-offset: 1px;
    }
    .artboard-surface [data-dragging="true"] { opacity: 0.4; }
    .artboard-surface [data-drop-pos="before"] { border-top: 3px solid var(--_accent); }
    .artboard-surface [data-drop-pos="after"] { border-bottom: 3px solid var(--_accent); }
    .artboard-surface [data-drop-pos="inside"] {
      outline: 2px dashed var(--_ok) !important;
      outline-offset: -2px;
      background-color: var(--_ok-tint);
    }
    .artboard-surface [data-inline-editing="true"] {
      outline: 2px solid var(--_info) !important;
      cursor: text;
      user-select: text;
    }
    .artboard-surface [data-has-link="true"] {
      position: relative;
    }
    .artboard-surface [data-has-link="true"]::after {
      content: "→";
      position: absolute;
      top: -8px;
      right: -8px;
      width: 20px;
      height: 20px;
      border-radius: 999px;
      background: var(--_accent);
      color: var(--_on-accent);
      font-size: 0.75rem;
      font-weight: 700;
      display: grid;
      place-items: center;
      pointer-events: none;
    }
    .resize-handle {
      position: absolute;
      right: -6px;
      bottom: -6px;
      width: 14px;
      height: 14px;
      border-radius: var(--_radius);
      background: var(--_accent);
      border: 2px solid var(--_bg);
      cursor: nwse-resize;
    }

    /* 4-corner resize overlay around the selected element */
    .sel-box {
      position: absolute;
      pointer-events: none;
      border: 1.5px solid var(--_accent);
      z-index: 23;
      box-sizing: border-box;
    }
    .sel-corner {
      position: absolute;
      width: 12px;
      height: 12px;
      background: var(--_bg);
      border: 2px solid var(--_accent);
      border-radius: var(--_radius);
      pointer-events: auto;
      box-sizing: border-box;
    }
    .sel-corner.nw { top: -6px; left: -6px; cursor: nwse-resize; }
    .sel-corner.ne { top: -6px; right: -6px; cursor: nesw-resize; }
    .sel-corner.sw { bottom: -6px; left: -6px; cursor: nesw-resize; }
    .sel-corner.se { bottom: -6px; right: -6px; cursor: nwse-resize; }
    .sel-dim {
      position: absolute;
      left: 50%;
      bottom: -26px;
      transform: translateX(-50%);
      padding: 2px 6px;
      border-radius: var(--_radius);
      background: var(--_ink);
      color: var(--_ground);
      font: 600 0.6875rem/1.3 var(--_mono);
      white-space: nowrap;
    }

    /* Rubber-band drawing preview */
    .draw-box {
      position: absolute;
      z-index: 30;
      pointer-events: none;
      border: 1.5px solid var(--_accent);
      background: var(--_info-tint);
      opacity: 0.7;
      box-sizing: border-box;
    }
    .draw-box[data-shape="ellipse"] { border-radius: 999px; }

    /* Floating contextual HUD right above the selected element */
    .selection-hud {
      position: absolute;
      z-index: 25;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 3px 6px;
      border-radius: var(--_radius);
      background: var(--_ink);
      color: var(--_ground);
      border: 1px solid var(--_rule-strong);
      font-size: 0.75rem;
      transform: translateY(-100%);
      margin-top: -10px;
      white-space: nowrap;
    }
    .selection-hud .hud-name {
      font-weight: 700;
      padding: 0 4px;
      max-width: 140px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .selection-hud .hud-tag {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      opacity: 0.8;
      padding-right: 4px;
    }
    .selection-hud button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 32px;
      min-height: 32px;
      border: 0;
      background: transparent;
      color: var(--_ground);
      border-radius: var(--_radius);
      padding: 4px;
      cursor: pointer;
    }
    .selection-hud button:hover {
      background: rgb(255 255 255 / 0.16);
    }
    .selection-hud button.danger:hover {
      background: var(--_bad);
      color: #ffffff;
    }

    /* Bottom breadcrumb bar */
    .breadcrumbs {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 4px;
      min-height: 36px;
      padding: 2px 10px;
      background: var(--_bg);
      border-top: 1px solid var(--_rule);
      font-size: 0.75rem;
      color: var(--_muted);
      overflow: hidden;
      white-space: nowrap;
    }
    .crumb-path {
      display: flex;
      align-items: center;
      gap: 3px;
      min-width: 0;
      overflow: hidden;
    }
    .crumb-path > span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }
    .crumb-right {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex: none;
      min-width: 0;
    }
    @media (max-width: 74em) {
      .breadcrumbs .tip { display: none; }
    }
    .breadcrumbs button {
      display: inline-flex;
      align-items: center;
      min-height: 30px;
      border: 0;
      background: transparent;
      padding: 2px 7px;
      border-radius: var(--_radius-sm);
      cursor: pointer;
      white-space: nowrap;
      color: var(--_muted);
      flex: none;
    }
    .breadcrumbs button:hover { background: var(--_sunken); color: var(--_ink); }
    .breadcrumbs button[aria-current="location"] { font-weight: 700; color: var(--_ink); }
    .breadcrumbs .tip {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      font-family: var(--_mono);
      font-size: 0.6875rem;
      white-space: nowrap;
    }
    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 600;
      color: var(--_muted);
      padding: 3px 9px;
      border-radius: var(--_radius-sm);
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      white-space: nowrap;
      flex: none;
    }
    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--_muted);
      flex: none;
    }
    .status-pill[data-tone="saved"] .status-dot { background: var(--_ok); }
    .status-pill[data-tone="saving"] .status-dot { background: var(--_accent); }
    .status-pill[data-tone="live"] {
      background: var(--_ok-tint);
      border-color: color-mix(in oklch, var(--_ok) 35%, transparent);
      color: var(--_ok);
    }
    .status-pill[data-tone="live"] .status-dot { background: var(--_ok); }
    .status-pill[data-tone="error"] {
      background: var(--_bad-tint);
      border-color: color-mix(in oklch, var(--_bad) 40%, transparent);
      color: var(--_bad);
    }
    .status-pill[data-tone="error"] .status-dot { background: var(--_bad); }
    .status-pill[data-tone="conflict"] {
      background: var(--_warn-tint);
      border-color: color-mix(in oklch, var(--_warn) 45%, transparent);
      color: var(--_warn);
    }
    .status-pill[data-tone="conflict"] .status-dot { background: var(--_warn); }
    .breadcrumbs button.status-retry {
      min-height: 24px;
      padding: 1px 8px;
      margin-left: 2px;
      border: 1px solid var(--_bad);
      border-radius: var(--_radius-sm);
      background: var(--_bg);
      color: var(--_bad);
      font-family: var(--_sans);
      font-size: 0.72rem;
      font-weight: 700;
    }
    .breadcrumbs button.status-retry:hover {
      background: var(--_bad);
      color: #ffffff;
    }

    /* Context menu */
    .ctx-menu {
      position: fixed;
      z-index: 45;
      min-width: 200px;
      padding: 6px;
      border-radius: var(--_radius);
      background: var(--_bg);
      border: 1px solid var(--_ink);
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 0.8125rem;
    }
    .ctx-menu button {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 34px;
      border: 0;
      background: transparent;
      text-align: left;
      padding: 6px 10px;
      border-radius: var(--_radius);
      cursor: pointer;
      color: var(--_ink);
    }
    .ctx-menu button:hover { background: var(--_sunken); }
    .ctx-menu button.danger { color: var(--_bad); }
    .ctx-menu hr { border: 0; border-top: 1px solid var(--_rule); margin: 3px 0; }

    .proto-svg {
      position: absolute;
      top: 0;
      left: 0;
      width: 6000px;
      height: 6000px;
      pointer-events: none;
      overflow: visible;
    }
    .pin {
      position: absolute;
      transform: translate(-50%, -100%);
      min-width: 34px;
      min-height: 34px;
      border-radius: 999px 999px 999px 4px;
      border: 2px solid var(--_bg);
      background: var(--_accent);
      color: var(--_on-accent);
      font: 700 0.75rem/1 var(--_mono);
      display: grid;
      place-items: center;
      cursor: pointer;
      z-index: 15;
    }
    .pin[data-resolved="true"] {
      background: var(--_sunken);
      color: var(--_muted);
      border-color: var(--_rule-strong);
    }
    .empty-canvas {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--_muted);
      pointer-events: none;
      padding: 16px;
      text-align: center;
    }
    .canvas-banners {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 26;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      max-width: calc(100% - 20px);
      pointer-events: none;
    }
    .comp-banner {
      pointer-events: auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 6px 12px;
      border-radius: var(--_radius);
      background: var(--_ink);
      color: var(--_ground);
      border: 1px solid var(--_rule-strong);
      font-size: 0.8125rem;
      max-width: 100%;
    }
    .tool-banner {
      pointer-events: auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px 10px;
      padding: 6px 10px 6px 12px;
      border-radius: var(--_radius);
      background: var(--_bg);
      color: var(--_ink);
      border: 1px solid color-mix(in oklch, var(--_accent) 45%, var(--_rule-strong));
      box-shadow: var(--_shadow-md);
      font-size: 0.8125rem;
      max-width: 100%;
    }
    .tool-banner-lead {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      color: var(--_ink);
    }
    .tool-banner-lead svg { color: var(--_accent-text); }
    .tool-banner-hint { color: var(--_muted); }
    .tool-banner-done {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 30px;
      border: 1px solid color-mix(in oklch, var(--_accent) 40%, transparent);
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-radius: var(--_radius-sm);
      padding: 3px 10px;
      font-size: 0.75rem;
      font-weight: 700;
      cursor: pointer;
    }
    .tool-banner-done:hover {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: transparent;
    }
    .tool-banner-done kbd {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      opacity: 0.85;
    }
    .comp-banner-title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .comp-banner code {
      background: var(--_bg);
      color: var(--_ink);
      padding: 2px 6px;
      border-radius: var(--_radius);
      font-family: var(--_mono);
      font-size: 0.75rem;
    }
    .comp-banner button {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 32px;
      border: 1px solid var(--_ground);
      background: transparent;
      color: var(--_ground);
      border-radius: var(--_radius);
      padding: 4px 10px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }
    .comp-banner button:hover {
      background: var(--_bg);
      color: var(--_ink);
    }
    @media (max-width: 63.99em) {
      .mode-pill, .theme-pills button, .frame-act, .selection-hud button, .breadcrumbs button:not(.status-retry), .ctx-menu button, .pin, .comp-banner button, .tool-banner-done {
        min-height: 44px;
      }
      .frame-act, .selection-hud button, .pin { min-width: 44px; }
      .breadcrumbs button.status-retry { min-height: 32px; padding: 2px 10px; }
      .breadcrumbs .tip { display: none; }
    }
  `;

  constructor() {
    super();
    this.zoom = 1;
    this.panX = 24;
    this.panY = 24;
    this.mode = 'design';
    this.activeTool = 'select';
    this._arrows = [];
    this._hud = null;
    this._selBox = null;
    this._drawBox = null;
    this._ctxMenu = null;
    this._panning = false;
    this._closeCtx = () => { if (this._ctxMenu) this._ctxMenu = null; };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('pointerdown', this._closeCtx);
  }

  firstUpdated() {
    const vp = this.renderRoot.querySelector('.viewport');
    if (vp && typeof ResizeObserver !== 'undefined') {
      this._lastVpW = Math.round(vp.getBoundingClientRect().width);
      this._vpResizeObserver = new ResizeObserver(entries => {
        const w = Math.round(entries[0]?.contentRect?.width || 0);
        if (w >= 120 && Math.abs(w - (this._lastVpW || 0)) >= 40) {
          this._lastVpW = w;
          this.fitToPage();
        }
      });
      this._vpResizeObserver.observe(vp);
    }
  }

  disconnectedCallback() {
    window.removeEventListener('pointerdown', this._closeCtx);
    this._vpResizeObserver?.disconnect();
    super.disconnectedCallback();
  }

  _emit(name, detail = {}) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  _currentPage() {
    return this.doc?.pages?.find(p => p.id === this.pageId) || this.doc?.pages?.[0] || null;
  }

  fitToPage() {
    const page = this._currentPage();
    const vp = this.renderRoot.querySelector('.viewport');
    if (!page?.frames?.length || !vp) return;
    const rect = vp.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 100) return;

    const first = page.frames[0];
    const compact = rect.width < 520;
    const padX = compact ? 16 : 56;
    const padY = compact ? 76 : 128;
    const availW = Math.max(180, rect.width - padX * 2);
    const availH = Math.max(200, rect.height - padY);
    const zoom = Math.min(1, Math.max(0.32, +Math.min(availW / (first.width || 390), availH / ((first.height || 780) + 40)).toFixed(2)));
    const panX = Math.round(Math.max(padX, (rect.width - (first.width || 390) * zoom) / 2) - (first.x || 0) * zoom);
    const panY = Math.round((compact ? 24 : 52) - (first.y || 0) * zoom);
    this._emit('viewport-change', { zoom, panX, panY });
  }

  focusTextNode(nodeId) {
    requestAnimationFrame(() => this._triggerInlineEdit(nodeId));
  }

  updated(changed) {
    this._syncArtboardDOM();
    requestAnimationFrame(() => {
      this._updateSelectionOverlays();
      if (this.mode === 'prototype' || changed.has('doc') || changed.has('mode') || changed.has('pageId')) {
        this._computeArrows();
      }
    });
  }

  _syncArtboardDOM() {
    const page = this._currentPage();
    if (!page) return;
    for (const frame of page.frames || []) {
      const surface = this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(frame.id)}"]`);
      if (!surface) continue;
      surface.replaceChildren();
      surface.style.cssText = '';
      surface.style.width = `${frame.width}px`;
      surface.style.minHeight = `${frame.height}px`;
      if (frame.background) surface.style.background = frame.background;
      for (const [k, v] of Object.entries(frame.style || {})) {
        surface.style.setProperty(k, v);
      }
      const freeform = isFrameFreeform(frame);
      for (const child of frame.children || []) {
        surface.append(buildNodeDOM(child, {
          preview: false,
          mode: this.mode,
          activeTool: this.activeTool,
          frameId: frame.id,
          isFreeform: freeform,
          selectedId: this.selectedNodeId,
          onSelect: nodeId => {
            if (this.activeTool !== 'select') return;
            this._ctxMenu = null;
            this._emit('select-node', { frameId: frame.id, nodeId });
          },
          onInlineEdit: (nodeId, text) => {
            this._emit('update-node-text', { nodeId, text });
          },
          onContextMenu: (e, fId, node) => {
            this._ctxMenu = { kind: 'node', x: e.clientX, y: e.clientY, frameId: fId, node };
          },
          onDropOnNode: payload => {
            this._emit('canvas-drop', payload);
          },
          onFreeformDragStart: (e, el, fId, node) => {
            this._startMoveFreeformNode(e, el, fId, node);
          },
        }));
      }
    }
  }

  _updateSelectionOverlays() {
    if (!this.selectedNodeId || this.activeTool === 'pin') {
      if (this._hud) this._hud = null;
      if (this._selBox) this._selBox = null;
      return;
    }
    const vp = this.renderRoot.querySelector('.viewport');
    const el = this.renderRoot.querySelector(`[data-node-id="${CSS.escape(this.selectedNodeId)}"]`);
    const hit = findNode(this.doc, this.selectedNodeId);
    if (!vp || !el || !hit) {
      if (this._hud) this._hud = null;
      if (this._selBox) this._selBox = null;
      return;
    }
    const vr = vp.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const z = this.zoom || 1;
    const left = Math.round(er.left - vr.left);
    const top = Math.round(er.top - vr.top);
    const width = Math.round(er.width);
    const height = Math.round(er.height);
    const realW = Math.round(er.width / z);
    const realH = Math.round(er.height / z);

    const nextBox = { left, top, width, height, realW, realH, node: hit.node, frame: hit.frame };
    if (!this._selBox || this._selBox.left !== left || this._selBox.top !== top || this._selBox.width !== width || this._selBox.height !== height || this._selBox.node.id !== hit.node.id) {
      this._selBox = nextBox;
    }

    const hudLeft = Math.max(8, Math.min(vr.width - 280, left));
    const hudTop = Math.max(40, top);
    const nextHud = {
      left: Math.round(hudLeft),
      top: Math.round(hudTop),
      node: hit.node,
      parentId: hit.parent?.id || '',
      frameId: hit.frame.id,
      canInlineEdit: !hit.node.children?.length && !['input', 'hr', 'img', 'br'].includes(hit.node.tag),
    };
    if (!this._hud || this._hud.left !== nextHud.left || this._hud.top !== nextHud.top || this._hud.node.id !== nextHud.node.id || this._hud.node.name !== nextHud.node.name) {
      this._hud = nextHud;
    }
  }

  _startMoveFreeformNode(e, el, frameId, node) {
    const surface = this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(frameId)}"]`);
    if (!surface) return;
    const z = this.zoom || 1;
    const startX = e.clientX;
    const startY = e.clientY;
    const sr = surface.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const origLeft = Number.parseFloat(node.style?.left) || Math.round((er.left - sr.left) / z);
    const origTop = Number.parseFloat(node.style?.top) || Math.round((er.top - sr.top) / z);
    let moved = false;
    let lastLeft = origLeft;
    let lastTop = origTop;

    const onMove = mv => {
      const dx = (mv.clientX - startX) / z;
      const dy = (mv.clientY - startY) / z;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      lastLeft = snap4(origLeft + dx, mv.altKey);
      lastTop = snap4(origTop + dy, mv.altKey);
      el.style.position = 'absolute';
      el.style.left = `${lastLeft}px`;
      el.style.top = `${lastTop}px`;
      this._updateSelectionOverlays();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        this._emit('batch-node-style', {
          nodeId: node.id,
          styles: { position: 'absolute', left: `${lastLeft}px`, top: `${lastTop}px` },
        });
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  _startResizeNode(e, corner) {
    e.preventDefault();
    e.stopPropagation();
    const box = this._selBox;
    if (!box) return;
    const el = this.renderRoot.querySelector(`[data-node-id="${CSS.escape(box.node.id)}"]`);
    const surface = this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(box.frame.id)}"]`);
    if (!el || !surface) return;

    const z = this.zoom || 1;
    const isAbs = isFrameFreeform(box.frame) || box.node.style?.position === 'absolute';
    const sr = surface.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = Math.round(er.width / z);
    const origH = Math.round(er.height / z);
    const origLeft = Number.parseFloat(box.node.style?.left) || Math.round((er.left - sr.left) / z);
    const origTop = Number.parseFloat(box.node.style?.top) || Math.round((er.top - sr.top) / z);

    let lastW = origW;
    let lastH = origH;
    let lastL = origLeft;
    let lastT = origTop;

    const onMove = mv => {
      const dx = (mv.clientX - startX) / z;
      const dy = (mv.clientY - startY) / z;
      let w = origW;
      let h = origH;
      let l = origLeft;
      let t = origTop;

      if (corner.includes('e')) w = Math.max(16, snap4(origW + dx, mv.altKey));
      if (corner.includes('s')) h = Math.max(16, snap4(origH + dy, mv.altKey));
      if (corner.includes('w')) {
        w = Math.max(16, snap4(origW - dx, mv.altKey));
        l = snap4(origLeft + (origW - w), mv.altKey);
      }
      if (corner.includes('n')) {
        h = Math.max(16, snap4(origH - dy, mv.altKey));
        t = snap4(origTop + (origH - h), mv.altKey);
      }
      if (mv.shiftKey) {
        const side = Math.max(w, h);
        w = side;
        h = side;
      }
      lastW = w; lastH = h; lastL = l; lastT = t;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      if (isAbs) {
        el.style.position = 'absolute';
        el.style.left = `${l}px`;
        el.style.top = `${t}px`;
      }
      this._updateSelectionOverlays();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const styles = { width: `${lastW}px`, height: `${lastH}px`, 'box-sizing': 'border-box' };
      if (isAbs) {
        styles.position = 'absolute';
        styles.left = `${lastL}px`;
        styles.top = `${lastT}px`;
      }
      this._emit('batch-node-style', { nodeId: box.node.id, styles });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  _triggerInlineEdit(nodeId) {
    const el = this.renderRoot.querySelector(`[data-node-id="${CSS.escape(nodeId)}"]`);
    const hit = findNode(this.doc, nodeId);
    if (el && hit) {
      startInlineEdit(el, hit.node, (id, text) => this._emit('update-node-text', { nodeId: id, text }));
    }
  }

  _computeArrows() {
    if (this.mode !== 'prototype') {
      if (this._arrows.length) this._arrows = [];
      return;
    }
    const page = this._currentPage();
    const stage = this.renderRoot.querySelector('.stage');
    if (!page || !stage) return;
    const stageRect = stage.getBoundingClientRect();
    const z = this.zoom || 1;
    const arrows = [];
    const walk = (frame, nodes) => {
      for (const n of nodes || []) {
        if (n.interaction?.target_frame_id) {
          const srcEl = this.renderRoot.querySelector(`[data-node-id="${CSS.escape(n.id)}"]`);
          const dstEl = this.renderRoot.querySelector(`[data-frame-wrap="${CSS.escape(n.interaction.target_frame_id)}"]`);
          if (srcEl && dstEl) {
            const sr = srcEl.getBoundingClientRect();
            const dr = dstEl.getBoundingClientRect();
            const x1 = (sr.right - stageRect.left) / z;
            const y1 = (sr.top + sr.height / 2 - stageRect.top) / z;
            const x2 = (dr.left - stageRect.left) / z;
            const y2 = (dr.top + 80 - stageRect.top) / z;
            const dx = Math.max(60, Math.abs(x2 - x1) * 0.45);
            arrows.push({ id: `${n.id}->${n.interaction.target_frame_id}`, d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}` });
          }
        }
        if (n.children?.length) walk(frame, n.children);
      }
    };
    for (const f of page.frames || []) walk(f, f.children);
    this._arrows = arrows;
  }

  _onWheel(e) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const next = Math.min(2.5, Math.max(0.25, +(this.zoom * factor).toFixed(2)));
      this._emit('viewport-change', { zoom: next, panX: this.panX, panY: this.panY });
    } else if (!e.composedPath().some(el => el?.classList?.contains?.('artboard-surface'))) {
      e.preventDefault();
      this._emit('viewport-change', { zoom: this.zoom, panX: this.panX - e.deltaX, panY: this.panY - e.deltaY });
    }
  }

  _onViewportPointerDown(e) {
    if (e.button !== 0 && e.button !== 1) return;
    const vp = this.renderRoot.querySelector('.viewport');
    const stage = this.renderRoot.querySelector('.stage');
    if (!vp || !stage) return;

    if (this.activeTool === 'pin') {
      const rect = stage.getBoundingClientRect();
      const x = Math.round((e.clientX - rect.left) / (this.zoom || 1));
      const y = Math.round((e.clientY - rect.top) / (this.zoom || 1));
      const frameWrap = e.composedPath().find(el => el?.dataset?.frameWrap);
      const nodeEl = e.composedPath().find(el => el?.dataset?.nodeId);
      this._emit('drop-pin', {
        x, y,
        frameId: frameWrap?.dataset?.frameWrap || '',
        nodeId: nodeEl?.dataset?.nodeId || '',
      });
      return;
    }

    if (DRAW_TOOLS.has(this.activeTool) && e.button === 0) {
      e.preventDefault();
      e.stopPropagation();
      const tool = this.activeTool;
      const vr = vp.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      const z = this.zoom || 1;
      const surfaceEl = e.composedPath().find(el => el?.dataset?.frameSurface);
      const targetFrameId = surfaceEl?.dataset?.frameSurface || '';
      const targetSurfaceRect = surfaceEl?.getBoundingClientRect() || null;

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      let curX = startClientX;
      let curY = startClientY;

      const updateBox = (shift) => {
        let x1 = startClientX;
        let y1 = startClientY;
        let x2 = curX;
        let y2 = curY;
        let w = Math.abs(x2 - x1);
        let h = Math.abs(y2 - y1);
        if (shift) {
          const s = Math.max(w, h);
          x2 = x1 + Math.sign(x2 - x1 || 1) * s;
          y2 = y1 + Math.sign(y2 - y1 || 1) * s;
          w = s; h = s;
        }
        const left = Math.min(x1, x2) - vr.left;
        const top = Math.min(y1, y2) - vr.top;
        this._drawBox = {
          left: Math.round(left),
          top: Math.round(top),
          width: Math.round(w),
          height: Math.round(h),
          realW: Math.round(w / z),
          realH: Math.round(h / z),
          shape: tool,
        };
      };

      const onMove = mv => {
        curX = mv.clientX;
        curY = mv.clientY;
        updateBox(mv.shiftKey);
      };
      const onUp = up => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        this._suppressNextClick = true;
        setTimeout(() => { this._suppressNextClick = false; }, 0);
        const box = this._drawBox;
        this._drawBox = null;
        const dragged = box && (box.realW > 8 || box.realH > 8);

        if (tool === 'frame') {
          const fx = snap4((Math.min(startClientX, up.clientX) - sr.left) / z, up.altKey);
          const fy = snap4((Math.min(startClientY, up.clientY) - sr.top) / z, up.altKey);
          const fw = dragged ? Math.max(200, snap4(box.realW, up.altKey)) : 390;
          const fh = dragged ? Math.max(160, snap4(box.realH, up.altKey)) : 780;
          this._emit('draw-frame', { x: fx, y: fy, width: fw, height: fh });
          return;
        }

        const defaults = {
          rect: { w: 220, h: 120 },
          ellipse: { w: 72, h: 72 },
          line: { w: 220, h: 2 },
          text: { w: 180, h: 28 },
          button: { w: 140, h: 44 },
          input: { w: 240, h: 44 },
        }[tool] || { w: 160, h: 80 };

        const w = dragged ? Math.max(16, snap4(box.realW, up.altKey)) : defaults.w;
        const h = dragged ? Math.max(tool === 'line' ? 2 : 16, snap4(box.realH, up.altKey)) : defaults.h;
        let x = 24;
        let y = 24;
        if (targetSurfaceRect) {
          x = Math.max(0, snap4((Math.min(startClientX, up.clientX) - targetSurfaceRect.left) / z, up.altKey));
          y = Math.max(0, snap4((Math.min(startClientY, up.clientY) - targetSurfaceRect.top) / z, up.altKey));
        }
        this._emit('draw-node', { tool, frameId: targetFrameId, rect: { x, y, width: w, height: h } });
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    const isBg = this.activeTool === 'hand' || e.target.classList?.contains('viewport') || e.target.classList?.contains('stage') || e.button === 1;
    if (!isBg) return;
    e.preventDefault();
    this._panning = true;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = this.panX;
    const origY = this.panY;
    const onMove = mv => {
      this._emit('viewport-change', { zoom: this.zoom, panX: origX + (mv.clientX - startX), panY: origY + (mv.clientY - startY) });
    };
    const onUp = () => {
      this._panning = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  _startMoveFrame(e, frame) {
    if (e.target.closest('button') || this.activeTool === 'hand') return;
    e.preventDefault();
    e.stopPropagation();
    this._emit('select-frame', { frameId: frame.id });
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = frame.x || 0;
    const origY = frame.y || 0;
    const z = this.zoom || 1;
    let lastX = origX;
    let lastY = origY;
    const onMove = mv => {
      lastX = Math.round(origX + (mv.clientX - startX) / z);
      lastY = Math.round(origY + (mv.clientY - startY) / z);
      const wrap = this.renderRoot.querySelector(`[data-frame-wrap="${CSS.escape(frame.id)}"]`);
      if (wrap) wrap.style.transform = `translate(${lastX}px, ${lastY}px)`;
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (lastX !== origX || lastY !== origY) {
        this._emit('move-frame', { frameId: frame.id, x: lastX, y: lastY });
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  _startResizeFrame(e, frame) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = frame.width || 390;
    const origH = frame.height || 780;
    const z = this.zoom || 1;
    let lastW = origW;
    let lastH = origH;
    const onMove = mv => {
      lastW = Math.max(200, Math.round(origW + (mv.clientX - startX) / z));
      lastH = Math.max(160, Math.round(origH + (mv.clientY - startY) / z));
      const surface = this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(frame.id)}"]`);
      const head = this.renderRoot.querySelector(`[data-frame-wrap="${CSS.escape(frame.id)}"] .artboard-head`);
      if (surface) {
        surface.style.width = `${lastW}px`;
        surface.style.minHeight = `${lastH}px`;
      }
      if (head) head.style.width = `${lastW}px`;
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (lastW !== origW || lastH !== origH) {
        this._emit('resize-frame', { frameId: frame.id, width: lastW, height: lastH });
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  _renderStatusPill() {
    if (!this.statusText) return '';
    return html`
      <span class="status-pill" data-tone=${this.statusTone || 'saved'} role="status" aria-live="polite" title=${this.statusTitle || this.statusText}>
        <span class="status-dot" aria-hidden="true"></span>
        <span>${this.statusText}</span>
        ${this.canRetrySave ? html`
          <button type="button" class="status-retry" @click=${() => this._emit('retry-save')}>Retry</button>
        ` : ''}
      </span>
    `;
  }

  _renderBreadcrumbs() {
    if (this.selectedNodeId) {
      const path = findNodePath(this.doc, this.selectedNodeId);
      if (path) {
        return html`
          <div class="crumb-path">
            <button type="button" @click=${() => this._emit('select-frame', { frameId: path.frame.id })}>${path.frame.name}</button>
            ${path.trail.map((n, i) => html`
              <span>›</span>
              <button
                type="button"
                aria-current=${i === path.trail.length - 1 ? 'location' : 'false'}
                @click=${() => this._emit('select-node', { frameId: path.frame.id, nodeId: n.id })}
              >${n.name}</button>
            `)}
          </div>
          <div class="crumb-right">
            <span class="tip">Drag corners to resize · Arrows nudge · Ctrl+D duplicate</span>
            ${this._renderStatusPill()}
          </div>
        `;
      }
    }
    const fHit = this.selectedFrameId ? findFrame(this.doc, this.selectedFrameId) : null;
    return html`
      <div class="crumb-path">
        <span>${fHit ? fHit.frame.name : 'Canvas'}</span>
      </div>
      <div class="crumb-right">
        <span class="tip">F Frame · T Text · R Rect · B Button · Ctrl+0 Fit</span>
        ${this._renderStatusPill()}
      </div>
    `;
  }

  render() {
    const page = this._currentPage();
    const pins = (this.doc?.comments || []).filter(c => !c.page_id || c.page_id === page?.id);
    const isDrawing = DRAW_TOOLS.has(this.activeTool);
    const inWorkbench = !!this.editingComponent || !!this.editingBlock;
    return html`
      <link rel="stylesheet" href="/static/studio-kit.css">

      <div
        class="viewport ${this._panning ? 'panning' : ''}"
        data-tool=${this.activeTool}
        data-drawing=${isDrawing ? 'true' : 'false'}
        @wheel=${this._onWheel}
        @pointerdown=${this._onViewportPointerDown}
      >
        <div class="stage" style="transform: translate(${this.panX}px, ${this.panY}px) scale(${this.zoom});">
          ${(page?.frames || []).map(f => {
            const free = isFrameFreeform(f);
            return html`
              <div
                class="artboard-wrap"
                data-frame-wrap=${f.id}
                data-selected=${this.selectedFrameId === f.id && !this.selectedNodeId ? 'true' : 'false'}
                style="transform: translate(${f.x || 0}px, ${f.y || 0}px);"
              >
                <div
                  class="artboard-head"
                  style="width:${Math.round(f.width)}px;"
                  @pointerdown=${e => this._startMoveFrame(e, f)}
                  @contextmenu=${e => {
                    if (inWorkbench) return;
                    e.preventDefault();
                    e.stopPropagation();
                    this._emit('select-frame', { frameId: f.id });
                    this._ctxMenu = { kind: 'frame', x: e.clientX, y: e.clientY, frameId: f.id, frame: f };
                  }}
                >
                  <span class="artboard-title">${f.name}</span>
                  <span class="artboard-dim">${Math.round(f.width)}×${Math.round(f.height)}</span>
                  <div class="artboard-controls">
                    ${!inWorkbench ? html`
                      <button
                        type="button"
                        class="mode-pill"
                        data-free=${free ? 'true' : 'false'}
                        title="Toggle between Freeform (X/Y drawing) and Auto-Layout (Flex Stack)"
                        @click=${e => { e.stopPropagation(); this._emit('toggle-frame-layout', { frameId: f.id, freeform: !free }); }}
                      >${free ? 'Freeform' : 'Auto-Layout'}</button>
                    ` : ''}
                    <div class="theme-pills" role="group" aria-label="Frame theme">
                      ${['light', 'dark', 'hc'].map(t => html`
                        <button
                          type="button"
                          aria-pressed=${f.theme === t}
                          @click=${e => { e.stopPropagation(); this._emit('set-frame-theme', { frameId: f.id, theme: t }); }}
                        >${t === 'hc' ? 'HC' : t[0].toUpperCase() + t.slice(1)}</button>
                      `)}
                    </div>
                    ${!inWorkbench ? html`
                      <button type="button" class="frame-act" title="Duplicate frame" aria-label="Duplicate frame ${f.name}" @click=${e => { e.stopPropagation(); this._emit('duplicate-frame', { frameId: f.id }); }}>${icon('duplicate', 15)}</button>
                      <button type="button" class="frame-act danger" title="Delete frame" aria-label="Delete frame ${f.name}" @click=${e => { e.stopPropagation(); this._emit('delete-frame', { frameId: f.id }); }}>${icon('close', 15)}</button>
                    ` : ''}
                  </div>
                </div>
                <div
                  class="artboard-surface"
                  data-frame-surface=${f.id}
                  data-theme=${f.theme || 'light'}
                  @contextmenu=${e => {
                    if (inWorkbench || e.target !== e.currentTarget) return;
                    e.preventDefault();
                    e.stopPropagation();
                    this._emit('select-frame', { frameId: f.id });
                    this._ctxMenu = { kind: 'frame', x: e.clientX, y: e.clientY, frameId: f.id, frame: f };
                  }}
                  @dragover=${e => {
                    const types = e.dataTransfer?.types || [];
                    if (!types.includes(MIME_NODE) && !types.includes(MIME_PRESET) && !types.includes(MIME_COMPONENT) && !types.includes(MIME_BLOCK)) return;
                    e.preventDefault();
                    e.currentTarget.dataset.dropFrame = 'true';
                  }}
                  @dragleave=${e => {
                    if (e.currentTarget === e.target) delete e.currentTarget.dataset.dropFrame;
                  }}
                  @drop=${e => {
                    delete e.currentTarget.dataset.dropFrame;
                    const dragNodeId = e.dataTransfer?.getData(MIME_NODE);
                    const presetKey = e.dataTransfer?.getData(MIME_PRESET);
                    const componentId = e.dataTransfer?.getData(MIME_COMPONENT);
                    const blockId = e.dataTransfer?.getData(MIME_BLOCK);
                    if (!dragNodeId && !presetKey && !componentId && !blockId) return;
                    e.preventDefault();
                    this._emit('canvas-drop', { dragNodeId, presetKey, componentId, blockId, targetFrameId: f.id, targetNodeId: '', position: 'inside' });
                  }}
                  @click=${e => {
                    if (this._suppressNextClick || this.activeTool !== 'select') return;
                    if (e.target === e.currentTarget) this._emit('select-frame', { frameId: f.id });
                  }}
                ></div>
                <div
                  class="resize-handle"
                  title="Drag to resize frame"
                  @pointerdown=${e => this._startResizeFrame(e, f)}
                ></div>
              </div>
            `;
          })}

          ${this.mode === 'prototype' ? html`
            <svg class="proto-svg" aria-hidden="true">
              <defs>
                <marker id="studio-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--_accent)"></path>
                </marker>
              </defs>
              ${this._arrows.map(a => html`
                <path d=${a.d} fill="none" stroke="var(--_accent)" stroke-width="2.5" marker-end="url(#studio-arrow)"></path>
              `)}
            </svg>
          ` : ''}

          ${pins.map((pin, idx) => html`
            <button
              type="button"
              class="pin"
              data-resolved=${pin.resolved ? 'true' : 'false'}
              style="left:${pin.x}px; top:${pin.y}px;"
              title="${pin.author}: ${pin.body}"
              @click=${e => { e.stopPropagation(); this._emit('select-pin', { pinId: pin.id }); }}
            >${idx + 1}</button>
          `)}
        </div>

        <div class="canvas-banners">
          ${this.editingComponent ? html`
            <div class="comp-banner" @pointerdown=${e => e.stopPropagation()}>
              <span class="comp-banner-title">${icon('component', 16)} Component: <strong>${this.editingComponent.name}</strong> <code>&lt;${this.editingComponent.tag}&gt;</code></span>
              <button type="button" @click=${() => this._emit('sync-component', { componentId: this.editingComponent.id })}>
                ${icon('sync', 14)} Sync to ${this.componentInstanceCount || 0} instances
              </button>
              <button type="button" @click=${() => this._emit('exit-workbench')}>${icon('back', 14)} Back to Pages</button>
            </div>
          ` : this.editingBlock ? html`
            <div class="comp-banner" @pointerdown=${e => e.stopPropagation()}>
              <span class="comp-banner-title">${icon('block', 16)} Shared Block: <strong>${this.editingBlock.name}</strong> <code>${this.editingBlock.group}</code></span>
              <button type="button" @click=${() => this._emit('exit-workbench')}>${icon('back', 14)} Done Editing</button>
            </div>
          ` : ''}

          ${this.activeTool && this.activeTool !== 'select' && this.activeTool !== 'hand' ? (() => {
            const toolMeta = getCanvasTool(this.activeTool);
            return html`
              <div class="tool-banner" role="status" aria-live="polite" @pointerdown=${e => e.stopPropagation()}>
                <span class="tool-banner-lead">
                  ${icon(toolMeta.iconName, 15)}
                  <strong>${toolMeta.label} tool</strong>
                  <span class="tool-banner-hint">— ${toolMeta.actionHint} · Esc for Select</span>
                </span>
                <button type="button" class="tool-banner-done" @click=${() => this._emit('set-tool', { tool: 'select' })}>
                  Done <kbd>(Esc)</kbd>
                </button>
              </div>
            `;
          })() : ''}
        </div>

        ${this._selBox && this.activeTool === 'select' ? html`
          <div
            class="sel-box"
            style="left:${this._selBox.left}px; top:${this._selBox.top}px; width:${this._selBox.width}px; height:${this._selBox.height}px;"
          >
            <div class="sel-corner nw" title="Resize" @pointerdown=${e => this._startResizeNode(e, 'nw')}></div>
            <div class="sel-corner ne" title="Resize" @pointerdown=${e => this._startResizeNode(e, 'ne')}></div>
            <div class="sel-corner sw" title="Resize" @pointerdown=${e => this._startResizeNode(e, 'sw')}></div>
            <div class="sel-corner se" title="Resize" @pointerdown=${e => this._startResizeNode(e, 'se')}></div>
            <span class="sel-dim">${this._selBox.realW} × ${this._selBox.realH}</span>
          </div>
        ` : ''}

        ${this._drawBox ? html`
          <div
            class="draw-box"
            data-shape=${this._drawBox.shape}
            style="left:${this._drawBox.left}px; top:${this._drawBox.top}px; width:${this._drawBox.width}px; height:${this._drawBox.height}px;"
          >
            <span class="sel-dim">${this._drawBox.realW} × ${this._drawBox.realH}</span>
          </div>
        ` : ''}

        ${this._hud && this.activeTool === 'select' ? html`
          <div class="selection-hud" style="left:${this._hud.left}px; top:${this._hud.top}px;" @pointerdown=${e => e.stopPropagation()}>
            <span class="hud-name">${this._hud.node.name}</span>
            <span class="hud-tag">&lt;${this._hud.node.tag}&gt;</span>
            ${this._hud.parentId ? html`
              <button type="button" title="Select parent container" aria-label="Select parent container" @click=${() => this._emit('select-node', { frameId: this._hud.frameId, nodeId: this._hud.parentId })}>${icon('parent', 15)}</button>
            ` : html`
              <button type="button" title="Select frame" aria-label="Select frame" @click=${() => this._emit('select-frame', { frameId: this._hud.frameId })}>${icon('parent', 15)}</button>
            `}
            ${this._hud.canInlineEdit ? html`
              <button type="button" title="Edit text inline" aria-label="Edit text inline" @click=${() => this._triggerInlineEdit(this._hud.node.id)}>${icon('edit', 15)}</button>
            ` : ''}
            ${!inWorkbench ? html`
              <button type="button" title="Make reusable Lit Component" aria-label="Make reusable Lit Component" @click=${() => this._emit('open-make-component', { nodeId: this._hud.node.id })}>${icon('component', 15)}</button>
            ` : ''}
            <button type="button" title="Move up" aria-label="Move up" @click=${() => this._emit('reorder-node', { nodeId: this._hud.node.id, delta: -1 })}>${icon('up', 15)}</button>
            <button type="button" title="Move down" aria-label="Move down" @click=${() => this._emit('reorder-node', { nodeId: this._hud.node.id, delta: 1 })}>${icon('down', 15)}</button>
            <button type="button" title="Duplicate" aria-label="Duplicate" @click=${() => this._emit('duplicate-node', { nodeId: this._hud.node.id })}>${icon('duplicate', 15)}</button>
            <button type="button" title="Link prototype action" aria-label="Link prototype action" @click=${() => this._emit('inspector-tab', { tab: 'prototype' })}>${icon('link', 15)}</button>
            <button type="button" class="danger" title="Delete (Del)" aria-label="Delete" @click=${() => this._emit('delete-node', { nodeId: this._hud.node.id })}>${icon('trash', 15)}</button>
          </div>
        ` : ''}

        <div class="breadcrumbs" aria-label="Selection path" @pointerdown=${e => e.stopPropagation()}>
          ${this._renderBreadcrumbs()}
        </div>

        ${!page?.frames?.length ? html`<div class="empty-canvas"><p>Press <strong>F</strong> (Frame) and drag to draw a blank artboard, or open Menu to add a preset.</p></div>` : ''}
      </div>

      ${this._ctxMenu?.kind === 'frame' ? html`
        <div class="ctx-menu" role="menu" style="left:${Math.min(window.innerWidth - 220, this._ctxMenu.x)}px; top:${Math.min(window.innerHeight - 360, this._ctxMenu.y)}px;" @pointerdown=${e => e.stopPropagation()}>
          <button type="button" role="menuitem" @click=${() => { this._ctxMenu = null; this._emit('open-preview'); }}>${icon('play', 16)} Preview from this frame</button>
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.frameId; this._ctxMenu = null; this._emit('duplicate-frame', { frameId: id }); }}>${icon('duplicate', 16)} Duplicate frame</button>
          <button type="button" role="menuitem" @click=${() => {
            const f = this._ctxMenu.frame;
            this._ctxMenu = null;
            this._emit('toggle-frame-layout', { frameId: f.id, freeform: !isFrameFreeform(f) });
          }}>${isFrameFreeform(this._ctxMenu.frame) ? icon('stack', 16) : icon('frame', 16)} ${isFrameFreeform(this._ctxMenu.frame) ? 'Switch to Auto-Layout' : 'Switch to Freeform X/Y'}</button>
          <hr>
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.frameId; this._ctxMenu = null; this._emit('set-frame-theme', { frameId: id, theme: 'light' }); }}>${icon('sun', 16)} Light theme</button>
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.frameId; this._ctxMenu = null; this._emit('set-frame-theme', { frameId: id, theme: 'dark' }); }}>${icon('moon', 16)} Dark theme</button>
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.frameId; this._ctxMenu = null; this._emit('set-frame-theme', { frameId: id, theme: 'hc' }); }}>${icon('contrast', 16)} High contrast theme</button>
          <hr>
          <button type="button" role="menuitem" @click=${() => { this._ctxMenu = null; this._emit('inspector-tab', { tab: 'code' }); }}>${icon('code', 16)} Copy Lit / HTML+CSS</button>
          <hr>
          <button type="button" role="menuitem" class="danger" @click=${() => { const id = this._ctxMenu.frameId; this._ctxMenu = null; this._emit('delete-frame', { frameId: id }); }}>${icon('trash', 16)} Delete frame</button>
        </div>
      ` : this._ctxMenu ? html`
        <div class="ctx-menu" role="menu" style="left:${Math.min(window.innerWidth - 220, this._ctxMenu.x)}px; top:${Math.min(window.innerHeight - 400, this._ctxMenu.y)}px;" @pointerdown=${e => e.stopPropagation()}>
          ${!this._ctxMenu.node.children?.length ? html`
            <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._triggerInlineEdit(id); }}>${icon('edit', 16)} Edit text inline</button>
          ` : ''}
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._emit('duplicate-node', { nodeId: id }); }}>${icon('duplicate', 16)} Duplicate</button>
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._emit('reorder-node', { nodeId: id, delta: -1 }); }}>${icon('up', 16)} Move up</button>
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._emit('reorder-node', { nodeId: id, delta: 1 }); }}>${icon('down', 16)} Move down</button>
          <hr>
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._emit('wrap-node', { nodeId: id, kind: 'card' }); }}>${icon('rect', 16)} Wrap in Card</button>
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._emit('wrap-node', { nodeId: id, kind: 'row' }); }}>${icon('row', 16)} Wrap in Row</button>
          <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._emit('wrap-node', { nodeId: id, kind: 'stack' }); }}>${icon('stack', 16)} Wrap in Stack</button>
          ${!inWorkbench ? html`
            <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._emit('open-make-component', { nodeId: id }); }}>${icon('component', 16)} Make Lit Component…</button>
            <button type="button" role="menuitem" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._emit('open-make-block', { nodeId: id }); }}>${icon('block', 16)} Save as Shared Block…</button>
          ` : ''}
          <hr>
          <button type="button" role="menuitem" @click=${() => { this._ctxMenu = null; this._emit('inspector-tab', { tab: 'prototype' }); }}>${icon('link', 16)} Wire prototype link</button>
          <button type="button" role="menuitem" @click=${() => { this._ctxMenu = null; this._emit('inspector-tab', { tab: 'code' }); }}>${icon('code', 16)} Copy Lit / HTML+CSS</button>
          <hr>
          <button type="button" role="menuitem" class="danger" @click=${() => { const id = this._ctxMenu.node.id; this._ctxMenu = null; this._emit('delete-node', { nodeId: id }); }}>${icon('trash', 16)} Delete</button>
        </div>
      ` : ''}
    `;
  }
}

customElements.define('studio-canvas', StudioCanvas);
