import { LitElement, html, css } from 'lit';
import {
  CANVAS_TOOLS,
  FRAME_PRESETS,
  INSERT_TOOLS,
  PRIMARY_TOOLS,
  buildBlockWorkbenchDoc,
  buildComponentWorkbenchDoc,
  canAcceptChildren,
  cloneDoc,
  cloneNodeWithFreshIds,
  computeSmartPinCoords,
  countComponentInstances,
  createDrawnNode,
  findBlock,
  findComponent,
  findFrame,
  findNode,
  findNodeInBlock,
  findNodeInComponent,
  findPage,
  getCanvasTool,
  insertNodeRelative,
  instantiateBlock,
  instantiateComponent,
  isFrameFreeform,
  makeBlockFromNode,
  makeComponentFromNode,
  moveNodeRelative,
  nextFramePosition,
  nudgeNodeStyle,
  presetByKey,
  slugifyTag,
  syncComponentInstances,
  uid,
  wrapNodeInContainer,
} from './model.js';
import { studioApi } from './api.js';
import { icon } from './icons.js';

export class FactoryDesignStudio extends LitElement {
  static properties = {
    channels: { type: Array },
    agents: { type: Array },
    projectName: { type: String },
    _docs: { state: true },
    _doc: { state: true },
    _pageId: { state: true },
    _selectedFrameId: { state: true },
    _selectedNodeId: { state: true },
    _selectedPinId: { state: true },
    _mode: { state: true }, // 'design' | 'prototype'
    _previewOpen: { state: true },
    _activeTool: { state: true },
    _inspectorTab: { state: true },
    _zoom: { state: true },
    _panX: { state: true },
    _panY: { state: true },
    _status: { state: true },
    _statusTitle: { state: true },
    _statusTone: { state: true },
    _liveBadge: { state: true },
    _saveError: { state: true },
    _conflict: { state: true },
    _undoCount: { state: true },
    _redoCount: { state: true },
    _blockUndoCount: { state: true },
    _blockRedoCount: { state: true },
    _newDialogOpen: { state: true },
    _newDocName: { state: true },
    _newDocStarter: { state: true },
    _renameDocModal: { state: true },
    _renamePageModal: { state: true },
    _pendingPin: { state: true },
    _pendingPinBody: { state: true },
    _pendingPinChannel: { state: true },
    _editingComponentId: { state: true },
    _editingBlockId: { state: true },
    _blockLibrary: { state: true },
    _compTheme: { state: true },
    _compWidth: { state: true },
    _compModal: { state: true },
    _blockModal: { state: true },
    _fileMenuOpen: { state: true },
    _zoomMenuOpen: { state: true },
    _insertMenuOpen: { state: true },
    _mobilePane: { state: true }, // 'canvas' | 'layers' | 'inspector'
    _showLeft: { state: true },
    _showRight: { state: true },
    _helpOpen: { state: true },
    _confirmModal: { state: true },
    _undoBanner: { state: true },
  };

  static styles = css`
    :host {
      --_bg: var(--panel, #ffffff);
      --_ground: var(--ground, #f5f4f0);
      --_sunken: var(--sunken, #eeede7);
      --_hover: var(--hover, #e8e6df);
      --_ink: var(--ink, #18181b);
      --_muted: var(--muted, #5c5c66);
      --_rule: var(--rule, #e4e2db);
      --_rule-strong: var(--rule-strong, #cfccc2);
      --_accent: var(--accent, #d9480f);
      --_accent-hover: var(--accent-hover, #bf3d0a);
      --_accent-soft: var(--accent-soft, #fff1e8);
      --_accent-text: var(--accent-text, #b83a08);
      --_on-accent: var(--on-accent, #ffffff);
      --_ok: var(--ok, #157347);
      --_ok-tint: var(--ok-tint, #e6f5ec);
      --_warn: var(--warn, #9a6000);
      --_warn-tint: var(--warn-tint, #fcf0d6);
      --_bad: var(--bad, #c92a2a);
      --_bad-tint: var(--bad-tint, #fdeaea);
      --_scrim: var(--scrim, rgb(24 24 27 / 0.45));
      --_mono: var(--mono, ui-monospace, "SF Mono", Menlo, monospace);
      --_sans: var(--sans, "Figtree", system-ui, sans-serif);
      --_radius: var(--radius, 8px);
      --_radius-sm: var(--radius-sm, 6px);
      --_radius-lg: var(--radius-lg, 12px);
      --_shadow-xs: var(--shadow-xs, 0 1px 2px rgb(24 24 27 / 0.05));
      --_shadow-md: var(--shadow-md, 0 6px 18px -4px rgb(24 24 27 / 0.09));
      --_shadow-lg: var(--shadow-lg, 0 24px 48px -12px rgb(24 24 27 / 0.22));
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      overflow: hidden;
      background: var(--_bg);
      color: var(--_ink);
      font-family: var(--_sans);
      position: relative;
    }
    button, input, select, textarea { font: inherit; color: inherit; }
    button:focus-visible,
    input:focus-visible,
    select:focus-visible,
    textarea:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }

    .toolbar {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px;
      min-height: 48px;
      padding: 6px 10px;
      border-bottom: 1px solid var(--_rule);
      background: var(--_bg);
      font-size: 0.78rem;
      position: relative;
      z-index: 30;
    }
    .nav-left, .nav-center, .nav-right {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }
    .nav-center { justify-content: center; gap: 6px; }
    .nav-right { justify-content: flex-end; flex-wrap: nowrap; }
    .nav-sep { width: 1px; height: 20px; background: var(--_rule); margin: 0 2px; flex: none; }

    .tool-strip {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      padding: 2px;
      border-radius: var(--_radius);
      overflow: visible;
      flex: none;
    }
    .tool-strip > button,
    .tool-strip .tool-trigger {
      border: 0;
      background: transparent;
      min-width: 32px;
      min-height: 30px;
      padding: 0 6px;
      border-radius: var(--_radius-sm);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 2px;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--_muted);
      cursor: pointer;
      flex: none;
      box-shadow: none;
      transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;
    }
    .tool-strip > button:hover,
    .tool-strip .tool-trigger:hover { background: var(--_bg); color: var(--_ink); }
    .tool-strip > button[aria-pressed="true"],
    .tool-strip .tool-trigger[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_accent-text);
      box-shadow: var(--_shadow-xs);
    }
    .tool-kbd {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 600;
      padding: 1px 5px;
      border-radius: var(--_radius-sm);
      background: var(--_sunken);
      border: 1px solid var(--_rule-strong);
      color: var(--_muted);
    }
    .dropdown button[aria-checked="true"] {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      font-weight: 700;
    }

    .doc-select {
      font-weight: 600;
      font-size: 0.78rem;
      min-width: 112px;
      max-width: 196px;
      min-height: 32px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: var(--_bg);
      padding: 3px 8px;
      box-shadow: var(--_shadow-xs);
      cursor: pointer;
    }
    .doc-select:hover { border-color: var(--_muted); }

    .menu-anchor { position: relative; flex: none; }
    .dropdown {
      position: absolute;
      top: calc(100% + 6px);
      left: 0;
      min-width: 240px;
      padding: 6px;
      border-radius: var(--_radius-lg);
      background: var(--_bg);
      border: 1px solid var(--_rule-strong);
      box-shadow: var(--_shadow-md);
      display: flex;
      flex-direction: column;
      gap: 2px;
      z-index: 60;
    }
    .dropdown.right { left: auto; right: 0; min-width: 180px; }
    .dropdown button {
      border: 0;
      background: transparent;
      text-align: left;
      min-height: 34px;
      padding: 6px 10px;
      border-radius: var(--_radius);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 0.8125rem;
      cursor: pointer;
    }
    .dropdown .item-lead {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .dropdown button:hover { background: var(--_sunken); }
    .dropdown button.danger { color: var(--_bad); }
    .dropdown button.danger:hover { background: var(--_bad-tint); }
    .dropdown hr { border: 0; border-top: 1px solid var(--_rule); margin: 4px 0; }
    .dropdown .menu-label {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--_muted);
      padding: 4px 10px 2px;
    }

    .toolbar button {
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      border-radius: var(--_radius);
      min-height: 32px;
      padding: 3px 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      flex: none;
      box-shadow: var(--_shadow-xs);
      transition: background 140ms ease, border-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
    }
    .toolbar button.icon-btn {
      min-width: 32px;
      padding: 0;
    }
    .toolbar button:hover:not(:disabled) {
      background: var(--_hover);
      border-color: var(--_muted);
      box-shadow: 0 2px 6px rgb(24 24 27 / 0.1);
    }
    .toolbar button[aria-pressed="true"] {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-color: color-mix(in oklch, var(--_accent) 40%, transparent);
    }
    .toolbar button:disabled { opacity: 0.45; cursor: default; box-shadow: none; }

    .toolbar .play-btn {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: transparent;
      font-weight: 600;
      padding: 3px 10px;
    }
    .toolbar .play-btn:hover {
      background: var(--_accent-hover);
      color: var(--_on-accent);
    }

    .seg {
      display: inline-flex;
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      padding: 2px;
      border-radius: var(--_radius);
      gap: 2px;
      flex: none;
    }
    .seg button {
      border: 0;
      background: transparent;
      min-height: 26px;
      padding: 2px 8px;
      border-radius: var(--_radius-sm);
      font-weight: 600;
      font-size: 0.78rem;
      color: var(--_muted);
      box-shadow: none;
    }
    .seg button[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_ink);
      border: 0;
      box-shadow: var(--_shadow-xs);
    }

    .conflict-banner,
    .save-error-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 12px;
      padding: 8px 12px;
      font-size: 0.8125rem;
      border-bottom: 1px solid var(--_rule);
      z-index: 25;
    }
    .conflict-banner {
      background: var(--_warn-tint);
      color: var(--_warn);
      border-bottom-color: color-mix(in oklch, var(--_warn) 35%, transparent);
    }
    .save-error-bar {
      display: none;
      background: var(--_bad-tint);
      color: var(--_bad);
      border-bottom-color: color-mix(in oklch, var(--_bad) 35%, transparent);
    }
    .conflict-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .conflict-banner button,
    .save-error-bar button {
      min-height: 30px;
      padding: 4px 10px;
      border-radius: var(--_radius-sm);
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }
    .conflict-banner .conflict-primary {
      background: var(--_accent);
      color: var(--_on-accent);
      border: 1px solid transparent;
    }
    .conflict-banner .conflict-primary:hover { background: var(--_accent-hover); }
    .conflict-banner .conflict-secondary,
    .save-error-bar button {
      background: var(--_bg);
      color: var(--_ink);
      border: 1px solid var(--_rule-strong);
    }
    .conflict-banner .conflict-secondary:hover,
    .save-error-bar button:hover { background: var(--_sunken); }

    .mobile-switcher {
      display: none;
      align-items: center;
      gap: 4px;
      padding: 6px 10px;
      border-bottom: 1px solid var(--_rule);
      background: var(--_sunken);
    }
    .mobile-switcher button {
      flex: 1;
      min-height: 44px;
      border: 1px solid transparent;
      border-radius: var(--_radius);
      background: transparent;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--_muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
    }
    .mobile-switcher button[aria-selected="true"] {
      background: var(--_bg);
      color: var(--_ink);
      border-color: var(--_rule-strong);
    }

    .workspace {
      --col-left: 248px;
      --col-right: 320px;
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: var(--col-left) minmax(0, 1fr) var(--col-right);
    }
    .workspace.hide-left { grid-template-columns: minmax(0, 1fr) var(--col-right); }
    .workspace.hide-right { grid-template-columns: var(--col-left) minmax(0, 1fr); }
    .workspace.hide-left.hide-right { grid-template-columns: minmax(0, 1fr); }
    .workspace.hide-left studio-layers { display: none; }
    .workspace.hide-right studio-inspector { display: none; }

    @media (max-width: 78em) {
      .workspace {
        --col-left: 248px;
        --col-right: 284px;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .nav-left { flex: 1 1 auto; order: 1; min-width: 0; }
      .nav-right { order: 2; }
      .nav-center { flex: 1 1 100%; order: 3; justify-content: space-between; }
      .doc-select { max-width: 60%; }
    }

    @media (max-width: 63.99em) {
      .toolbar button,
      .toolbar button.icon-btn,
      .tool-strip > button,
      .tool-strip .tool-trigger,
      .doc-select,
      .dropdown button,
      .seg button,
      .primary-btn,
      .secondary-btn,
      .danger-btn,
      .undo-banner button {
        min-height: 40px;
      }
      .toolbar button.icon-btn {
        min-width: 40px;
      }
    }

    @media (max-width: 47.99em) {
      .desktop-only,
      .phone-hide { display: none !important; }
      .save-error-bar { display: flex; }
      .mobile-switcher { display: flex; padding: 4px 8px; }
      .mobile-switcher button { min-height: 38px; }
      .toolbar { padding: 5px 8px; gap: 5px; }
      .toolbar button,
      .toolbar button.icon-btn,
      .tool-strip > button,
      .tool-strip .tool-trigger,
      .doc-select {
        min-height: 36px;
      }
      .toolbar button.icon-btn { min-width: 36px; }
      .workspace,
      .workspace.hide-left,
      .workspace.hide-right,
      .workspace.hide-left.hide-right {
        grid-template-columns: minmax(0, 1fr);
      }
      .workspace studio-layers,
      .workspace studio-canvas,
      .workspace studio-inspector {
        display: none;
      }
      .workspace[data-mobile-pane="layers"] studio-layers { display: flex; }
      .workspace[data-mobile-pane="canvas"] studio-canvas { display: block; }
      .workspace[data-mobile-pane="inspector"] studio-inspector { display: flex; }
      .nav-center { flex: 1 1 auto; order: 1; justify-content: flex-start; gap: 4px; }
      .nav-right { flex: 0 0 auto; order: 1; justify-content: flex-end; gap: 4px; }
      .nav-left { flex: 1 1 100%; order: 2; justify-content: space-between; gap: 4px; }
      .nav-sep { display: none; }
      .doc-select { min-width: 0; max-width: 100%; flex: 1 1 7rem; }
      .tool-strip { flex: 1 1 auto; justify-content: space-between; }
      .tool-strip > button,
      .tool-strip .tool-trigger {
        padding: 0 6px;
        font-size: 0.72rem;
        gap: 3px;
      }
    }

    .undo-banner {
      position: absolute;
      left: 50%;
      bottom: 16px;
      transform: translateX(-50%);
      z-index: 45;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 6px 8px 6px 14px;
      border-radius: var(--_radius);
      background: var(--_bg);
      color: var(--_ink);
      border: 1px solid var(--_ink);
      font-size: 0.8125rem;
      font-weight: 500;
      max-width: calc(100% - 24px);
    }
    .undo-banner span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .undo-banner .undo-action {
      border: 1px solid var(--_ink);
      border-radius: var(--_radius);
      min-height: 34px;
      padding: 4px 12px;
      background: var(--_accent);
      color: var(--_on-accent);
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      flex: none;
    }
    .undo-banner .undo-action:hover { background: var(--_ink); color: var(--_ground); }
    .undo-banner .undo-dismiss {
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      min-width: 34px;
      min-height: 34px;
      padding: 0;
      background: transparent;
      color: var(--_muted);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
    }
    .undo-banner .undo-dismiss:hover { background: var(--_sunken); color: var(--_ink); }

    .empty-state {
      flex: 1;
      display: grid;
      place-items: center;
      padding: 32px;
      text-align: center;
      background: var(--_ground);
    }
    .empty-card {
      max-width: 480px;
      background: var(--_bg);
      border: 1px solid var(--_rule);
      border-radius: var(--_radius-lg);
      box-shadow: var(--_shadow-md);
      padding: 28px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .empty-card h2 {
      margin: 0;
      font: 700 1.5rem/1.15 var(--_sans);
      letter-spacing: -0.025em;
      text-wrap: balance;
    }
    .empty-card p { margin: 0; color: var(--_muted); font-size: 0.9375rem; line-height: 1.55; }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 50;
      background: var(--_scrim);
      backdrop-filter: blur(4px);
      display: grid;
      place-items: center;
      padding: 16px;
    }
    .modal-card {
      width: min(440px, 100%);
      max-height: 90vh;
      overflow-y: auto;
      background: var(--_bg);
      border: 1px solid var(--_rule-strong);
      border-radius: var(--radius-xl, 16px);
      box-shadow: var(--_shadow-lg);
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .modal-card h3 {
      margin: 0;
      font-size: 1rem;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .modal-card p {
      margin: 0;
      font-size: 0.875rem;
      line-height: 1.45;
      color: var(--_muted);
    }
    .modal-card input[type="text"], .modal-card textarea, .modal-card select {
      width: 100%;
      box-sizing: border-box;
      min-height: 36px;
      padding: 7px 10px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: var(--_ground);
      font-size: 0.875rem;
    }
    .modal-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; flex-wrap: wrap; }
    .primary-btn {
      background: var(--_accent);
      color: var(--_on-accent);
      border: 1px solid transparent;
      font-weight: 600;
      min-height: 36px;
      padding: 7px 14px;
      border-radius: var(--_radius);
      font-size: 0.8125rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      box-shadow: var(--_shadow-xs);
    }
    .primary-btn:hover { background: var(--_accent-hover); color: var(--_on-accent); }
    .secondary-btn {
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      min-height: 36px;
      padding: 7px 14px;
      border-radius: var(--_radius);
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .secondary-btn:hover { background: var(--_sunken); }
    .danger-btn {
      background: var(--_bad);
      color: #ffffff;
      border: 1px solid var(--_ink);
      font-weight: 700;
      min-height: 36px;
      padding: 7px 14px;
      border-radius: var(--_radius);
      font-size: 0.8125rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .danger-btn:hover { filter: brightness(0.92); }

    .shortcut-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .shortcut-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      font-size: 0.8125rem;
      padding: 5px 0;
      border-bottom: 1px solid var(--_rule);
    }
    .shortcut-row:last-child { border-bottom: 0; }
    .shortcut-key {
      font-family: var(--_mono);
      font-size: 0.75rem;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: var(--_radius);
      background: var(--_sunken);
      border: 1px solid var(--_rule-strong);
      color: var(--_ink);
      white-space: nowrap;
    }
  `;

  constructor() {
    super();
    this.channels = [];
    this.agents = [];
    this.projectName = '';
    this._docs = [];
    this._doc = null;
    this._pageId = '';
    this._selectedFrameId = '';
    this._selectedNodeId = '';
    this._selectedPinId = '';
    this._mode = 'design';
    this._previewOpen = false;
    this._activeTool = 'select';
    this._inspectorTab = 'design';
    this._zoom = 0.9;
    this._panX = 28;
    this._panY = 24;
    this._status = '';
    this._statusTitle = '';
    this._statusTone = 'saved';
    this._liveBadge = '';
    this._saveError = null;
    this._conflict = null;
    this._requestedDocId = '';
    this._undo = [];
    this._redo = [];
    this._undoCount = 0;
    this._redoCount = 0;
    this._blockUndo = [];
    this._blockRedo = [];
    this._blockUndoCount = 0;
    this._blockRedoCount = 0;
    this._lastCoalesceKey = '';
    this._lastCoalesceAt = 0;
    this._saveTimer = null;
    this._saving = false;
    this._newDialogOpen = false;
    this._newDocName = '';
    this._newDocStarter = true;
    this._renameDocModal = null;
    this._renamePageModal = null;
    this._pendingPin = null;
    this._pendingPinBody = '';
    this._pendingPinChannel = 0;
    this._editingComponentId = '';
    this._editingBlockId = '';
    this._blockLibrary = { version: 0, blocks: [] };
    this._compTheme = 'light';
    this._compWidth = 440;
    this._compModal = null;
    this._blockModal = null;
    this._fileMenuOpen = false;
    this._zoomMenuOpen = false;
    this._insertMenuOpen = false;
    this._mobilePane = 'canvas';
    this._showLeft = true;
    this._showRight = true;
    this._helpOpen = false;
    this._confirmModal = null;
    this._undoBanner = null;
    this._undoBannerTimer = null;
    this._blockSaveTimer = null;
    this._lastFocusBeforeModal = null;
    this._closeMenus = () => {
      if (this._fileMenuOpen) this._fileMenuOpen = false;
      if (this._zoomMenuOpen) this._zoomMenuOpen = false;
      if (this._insertMenuOpen) this._insertMenuOpen = false;
    };

    this._onKeyDown = e => {
      if (!this.offsetParent) return; // hidden tab

      // Handle Escape BEFORE the input/textarea/select guard so Escape always closes modals/menus or exits active drawing tool.
      if (e.key === 'Escape') {
        if (this._previewOpen) return; // handled by studio-preview
        if (this._hasOpenModal()) {
          e.preventDefault();
          this._closeAllModals();
          return;
        }
        if (this._fileMenuOpen || this._zoomMenuOpen || this._insertMenuOpen) {
          e.preventDefault();
          this._closeMenus();
          return;
        }
        if (this._activeTool !== 'select') {
          e.preventDefault();
          this._activeTool = 'select';
          return;
        }
        return;
      }

      if (e.key === 'Tab' && this._hasOpenModal()) {
        this._trapModalFocus(e);
        return;
      }

      if (this._hasOpenModal() || this._previewOpen) return;
      if (e.composedPath().some(el => ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName) || el?.isContentEditable)) return;

      const mod = e.ctrlKey || e.metaKey;
      const lower = e.key.toLowerCase();

      if (mod && lower === 'z') {
        e.preventDefault();
        if (e.shiftKey) this._doRedo(); else this._doUndo();
      } else if (mod && lower === 'd') {
        e.preventDefault();
        if (this._selectedNodeId) {
          this._duplicateNode(this._selectedNodeId);
        } else if (this._selectedFrameId && !this._editingComponentId && !this._editingBlockId) {
          this._duplicateFrame(this._selectedFrameId);
        }
      } else if (mod && e.key === '0') {
        e.preventDefault();
        this._fitCanvas();
      } else if (!e.altKey && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        this._zoom = Math.min(2.5, +(this._zoom + 0.15).toFixed(2));
      } else if (!e.altKey && e.key === '-') {
        e.preventDefault();
        this._zoom = Math.max(0.25, +(this._zoom - 0.15).toFixed(2));
      } else if (!mod && !e.altKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        if (this._selectedNodeId && this._nudgeSelectedNode(e.key, e.shiftKey ? 16 : 4)) {
          e.preventDefault();
        }
      } else if (e.key === '?') {
        e.preventDefault();
        if (this._helpOpen) this._closeModal(() => { this._helpOpen = false; });
        else this._openModal(() => { this._helpOpen = true; });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (this._selectedNodeId) {
          e.preventDefault();
          this._deleteNode(this._selectedNodeId);
        } else if (this._selectedFrameId && !this._editingComponentId && !this._editingBlockId) {
          e.preventDefault();
          this._deleteFrame(this._selectedFrameId);
        }
      } else if (!mod && !e.altKey) {
        const hit = CANVAS_TOOLS.find(t => t.key.toLowerCase() === lower);
        if (hit) {
          e.preventDefault();
          this._activeTool = hit.id;
        }
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('pointerdown', this._closeMenus);
  }

  disconnectedCallback() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('pointerdown', this._closeMenus);
    clearTimeout(this._saveTimer);
    clearTimeout(this._blockSaveTimer);
    clearTimeout(this._undoBannerTimer);
    clearTimeout(this._liveTimer);
    super.disconnectedCallback();
  }

  _mentionHint() {
    const list = this.agents || [];
    const designer = list.find(a => /design|ui|ux/i.test(`${a.meta?.id || ''} ${a.meta?.role || ''}`));
    const first = designer || list[0];
    return first?.meta?.id ? `@${first.meta.id}` : '@agent';
  }

  _emitDocsCount() {
    this.dispatchEvent(new CustomEvent('studio-docs-changed', {
      detail: { count: (this._docs || []).length },
      bubbles: true,
      composed: true,
    }));
  }

  _syncUndoCounts() {
    this._undoCount = this._undo.length;
    this._redoCount = this._redo.length;
    this._blockUndoCount = this._blockUndo.length;
    this._blockRedoCount = this._blockRedo.length;
  }

  _showUndoBanner(message) {
    this._undoBanner = { message };
    clearTimeout(this._undoBannerTimer);
    this._undoBannerTimer = setTimeout(() => { this._undoBanner = null; }, 6000);
  }

  _dismissUndoBanner() {
    clearTimeout(this._undoBannerTimer);
    this._undoBanner = null;
  }

  _deepActiveElement() {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) {
      el = el.shadowRoot.activeElement;
    }
    return el;
  }

  _hasOpenModal() {
    return !!(
      this._newDialogOpen ||
      this._renameDocModal ||
      this._renamePageModal ||
      this._pendingPin ||
      this._compModal ||
      this._blockModal ||
      this._helpOpen ||
      this._confirmModal
    );
  }

  _openModal(fn, { selectText = false } = {}) {
    if (!this._hasOpenModal()) {
      this._lastFocusBeforeModal = this._deepActiveElement();
    }
    fn();
    this.updateComplete.then(() => {
      const card = this.renderRoot.querySelector('.modal-card');
      if (!card) return;
      const target = card.querySelector(
        'input:not([type="checkbox"]):not([disabled]):not([readonly]), textarea:not([disabled]), select:not([disabled]), button.primary-btn:not([disabled]), button:not([disabled])'
      );
      if (target && typeof target.focus === 'function') {
        target.focus();
        if (selectText && typeof target.select === 'function') target.select();
      }
    });
  }

  _closeModal(fn) {
    fn();
    if (!this._hasOpenModal()) {
      const prev = this._lastFocusBeforeModal;
      this._lastFocusBeforeModal = null;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        this.updateComplete.then(() => prev.focus());
      }
    }
  }

  _closeAllModals() {
    this._closeModal(() => {
      this._newDialogOpen = false;
      this._renameDocModal = null;
      this._renamePageModal = null;
      this._pendingPin = null;
      this._compModal = null;
      this._blockModal = null;
      this._helpOpen = false;
      this._confirmModal = null;
    });
  }

  _trapModalFocus(e) {
    const card = this.renderRoot.querySelector('.modal-card');
    if (!card) return;
    const focusables = [...card.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )];
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = this._deepActiveElement();
    if (e.shiftKey && (active === first || !card.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !card.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }

  _emitDocSelected(docId) {
    this.dispatchEvent(new CustomEvent('studio-doc-selected', {
      detail: { docId: docId || '' },
      bubbles: true,
      composed: true,
    }));
  }

  // Public API for host router to deep-link `#design/<docId>`.
  async openDocById(docId) {
    const id = String(docId || '').trim();
    if (!id) return false;
    this._requestedDocId = id;
    if (this._doc?.id === id) return true;
    return await this._openDoc(id);
  }

  _requestConfirm({ title, message, confirmLabel = 'Delete', onConfirm }) {
    this._openModal(() => {
      this._confirmModal = { title, message, confirmLabel, onConfirm };
    });
  }

  // Called by host app.js when the Design tab activates or when an SSE `design` event arrives.
  async refreshFromServer(isExternalEvent = false) {
    try {
      const [{ documents }, blocksLib] = await Promise.all([
        studioApi.listDocs(),
        studioApi.getBlocks().catch(() => null),
      ]);
      if (blocksLib?.blocks && (!this._blockLibrary?.version || blocksLib.version >= this._blockLibrary.version)) {
        this._blockLibrary = blocksLib;
      }
      this._docs = documents || [];
      this._emitDocsCount();
      if (!this._doc && this._docs.length) {
        const preferred = this._requestedDocId && this._docs.find(d => d.id === this._requestedDocId);
        await this._openDoc(preferred ? preferred.id : this._docs[0].id);
        return;
      }
      if (this._doc) {
        const meta = this._docs.find(d => d.id === this._doc.id);
        if (!meta) {
          this._doc = null;
          this._conflict = null;
          if (this._docs.length) await this._openDoc(this._docs[0].id);
          else this._emitDocSelected('');
          return;
        }
        if (this._conflict && this._conflict.docId === this._doc.id) {
          return;
        }
        if (meta.version > this._doc.version && !this._saving) {
          const { document: fresh } = await studioApi.getDoc(this._doc.id);
          this._doc = fresh;
          this._ensureValidSelection();
          this._status = 'Saved';
          this._statusTone = 'saved';
          this._statusTitle = `v${fresh.version} · ${fresh.updated_by || 'saved'}`;
          if (isExternalEvent) {
            this._liveBadge = `Live update · ${fresh.updated_by || 'agent'}`;
            clearTimeout(this._liveTimer);
            this._liveTimer = setTimeout(() => { this._liveBadge = ''; }, 4000);
          }
        }
      }
    } catch (err) {
      this._notify(err.message, true);
    }
  }

  async _openDoc(id) {
    try {
      const { document: doc } = await studioApi.getDoc(id);
      this._doc = doc;
      this._requestedDocId = doc.id;
      this._conflict = null;
      this._saveError = null;
      this._undo = [];
      this._redo = [];
      this._syncUndoCounts();
      this._pageId = doc.pages?.[0]?.id || '';
      this._selectedFrameId = doc.pages?.[0]?.frames?.[0]?.id || '';
      this._selectedNodeId = '';
      this._selectedPinId = '';
      this._editingComponentId = '';
      this._editingBlockId = '';
      this._status = 'Saved';
      this._statusTone = 'saved';
      this._statusTitle = `v${doc.version} · ${doc.updated_by || 'saved'}`;
      this._emitDocSelected(doc.id);
      this._syncContext();
      this.updateComplete.then(() => requestAnimationFrame(() => this._fitCanvas()));
      return true;
    } catch (err) {
      this._notify(err.message, true);
      return false;
    }
  }

  _fitCanvas() {
    this.renderRoot.querySelector('studio-canvas')?.fitToPage?.();
  }

  _ensureValidSelection() {
    if (!this._doc) return;
    if (!findPage(this._doc, this._pageId)) {
      this._pageId = this._doc.pages?.[0]?.id || '';
    }
    if (this._selectedNodeId && !findNode(this._doc, this._selectedNodeId)) {
      this._selectedNodeId = '';
    }
    if (this._selectedFrameId && !findFrame(this._doc, this._selectedFrameId)) {
      const p = findPage(this._doc, this._pageId);
      this._selectedFrameId = p?.frames?.[0]?.id || '';
    }
  }

  _syncContext() {
    if (!this._doc) return;
    studioApi.setContext({
      doc_id: this._doc.id,
      page_id: this._pageId,
      frame_id: this._selectedFrameId,
      node_id: this._selectedNodeId,
      mode: this._previewOpen ? 'preview' : this._mode,
      zoom: this._zoom,
    }).catch(() => {});
  }

  _mutate(fn, recordUndo = true, coalesceKey = '') {
    if (!this._doc) return;
    const prev = cloneDoc(this._doc);
    const next = cloneDoc(this._doc);
    fn(next);
    if (recordUndo) {
      const now = Date.now();
      const shouldCoalesce = coalesceKey && coalesceKey === this._lastCoalesceKey && (now - this._lastCoalesceAt) < 800 && this._undo.length > 0;
      if (!shouldCoalesce) {
        this._undo = [...this._undo.slice(-39), prev];
      }
      this._lastCoalesceKey = coalesceKey;
      this._lastCoalesceAt = now;
      this._redo = [];
      this._syncUndoCounts();
    }
    this._doc = next;
    this._scheduleSave();
  }

  _scheduleSave() {
    this._status = 'Saving…';
    this._statusTone = 'saving';
    this._statusTitle = 'Saving changes…';
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this._flushSave(), 250);
  }

  async _flushSave() {
    if (!this._doc) return;
    this._saving = true;
    this._status = 'Saving…';
    this._statusTone = 'saving';
    const snapshot = this._doc;
    try {
      const { document: saved } = await studioApi.saveDoc(snapshot.id, snapshot, snapshot.version);
      this._doc = saved;
      this._saveError = null;
      this._conflict = null;
      this._status = 'Saved';
      this._statusTone = 'saved';
      this._statusTitle = `v${saved.version} · saved`;
      const { documents } = await studioApi.listDocs();
      this._docs = documents || [];
      this._emitDocsCount();
    } catch (err) {
      if (err.status === 409) {
        this._conflict = { docId: snapshot.id };
        this._saveError = null;
        this._status = 'Conflict';
        this._statusTone = 'conflict';
        this._statusTitle = 'Design was updated on disk — choose Reload latest or Save my copy';
      } else {
        this._saveError = { kind: 'doc', message: err.message };
        this._status = 'Save failed';
        this._statusTone = 'error';
        this._statusTitle = err.message;
        this._notify(err.message, true);
      }
    } finally {
      this._saving = false;
    }
  }

  _scheduleBlockSave() {
    this._status = 'Saving…';
    this._statusTone = 'saving';
    this._statusTitle = 'Saving shared blocks…';
    clearTimeout(this._blockSaveTimer);
    this._blockSaveTimer = setTimeout(() => this._flushBlockSave(), 250);
  }

  async _flushBlockSave() {
    this._status = 'Saving…';
    this._statusTone = 'saving';
    try {
      const saved = await studioApi.saveBlocks(this._blockLibrary);
      this._blockLibrary = saved;
      this._saveError = null;
      this._status = 'Saved';
      this._statusTone = 'saved';
      this._statusTitle = `Blocks v${saved.version} · saved`;
    } catch (err) {
      this._saveError = { kind: 'blocks', message: err.message };
      this._status = 'Save failed';
      this._statusTone = 'error';
      this._statusTitle = err.message;
      this._notify(err.message, true);
    }
  }

  _retrySave() {
    if (this._saveError?.kind === 'blocks') {
      this._flushBlockSave();
    } else {
      this._flushSave();
    }
  }

  async _resolveConflictReload() {
    const docId = this._conflict?.docId || this._doc?.id;
    this._conflict = null;
    if (docId) await this._openDoc(docId);
  }

  async _resolveConflictSaveMine() {
    if (!this._doc) return;
    const localDoc = cloneDoc(this._doc);
    this._saving = true;
    this._status = 'Saving…';
    this._statusTone = 'saving';
    try {
      const { document: latest } = await studioApi.getDoc(localDoc.id);
      localDoc.version = latest.version;
      const { document: saved } = await studioApi.saveDoc(localDoc.id, localDoc, latest.version);
      this._doc = saved;
      this._conflict = null;
      this._saveError = null;
      this._status = 'Saved';
      this._statusTone = 'saved';
      this._statusTitle = `v${saved.version} · saved`;
      const { documents } = await studioApi.listDocs();
      this._docs = documents || [];
      this._emitDocsCount();
      this._notify(`Saved your copy (v${saved.version})`);
    } catch (err) {
      if (err.status === 409) {
        this._conflict = { docId: localDoc.id };
        this._status = 'Conflict';
        this._statusTone = 'conflict';
        this._notify('File changed again on disk — try Save my copy once more.', true);
      } else {
        this._saveError = { kind: 'doc', message: err.message };
        this._status = 'Save failed';
        this._statusTone = 'error';
        this._statusTitle = err.message;
        this._notify(err.message, true);
      }
    } finally {
      this._saving = false;
    }
  }

  _doUndo() {
    if (this._editingBlockId) {
      if (!this._blockUndo.length) return;
      const prev = this._blockUndo[this._blockUndo.length - 1];
      this._blockUndo = this._blockUndo.slice(0, -1);
      this._blockRedo = [...this._blockRedo, structuredClone(this._blockLibrary)];
      prev.version = this._blockLibrary.version;
      this._blockLibrary = prev;
      this._syncUndoCounts();
      this._scheduleBlockSave();
      this._dismissUndoBanner();
      return;
    }
    if (!this._undo.length || !this._doc) return;
    const prev = this._undo[this._undo.length - 1];
    this._undo = this._undo.slice(0, -1);
    this._redo = [...this._redo, cloneDoc(this._doc)];
    prev.version = this._doc.version;
    this._doc = prev;
    this._syncUndoCounts();
    this._ensureValidSelection();
    this._scheduleSave();
    this._dismissUndoBanner();
  }

  _doRedo() {
    if (this._editingBlockId) {
      if (!this._blockRedo.length) return;
      const next = this._blockRedo[this._blockRedo.length - 1];
      this._blockRedo = this._blockRedo.slice(0, -1);
      this._blockUndo = [...this._blockUndo, structuredClone(this._blockLibrary)];
      next.version = this._blockLibrary.version;
      this._blockLibrary = next;
      this._syncUndoCounts();
      this._scheduleBlockSave();
      return;
    }
    if (!this._redo.length || !this._doc) return;
    const next = this._redo[this._redo.length - 1];
    this._redo = this._redo.slice(0, -1);
    this._undo = [...this._undo, cloneDoc(this._doc)];
    next.version = this._doc.version;
    this._doc = next;
    this._syncUndoCounts();
    this._ensureValidSelection();
    this._scheduleSave();
  }

  async _createDoc(name, starter) {
    const clean = (name || '').trim();
    if (!clean) return;
    try {
      const { document: doc } = await studioApi.createDoc('', clean, starter);
      this._closeModal(() => {
        this._newDialogOpen = false;
        this._newDocName = '';
      });
      const { documents } = await studioApi.listDocs();
      this._docs = documents || [];
      this._emitDocsCount();
      this._doc = doc;
      this._requestedDocId = doc.id;
      this._conflict = null;
      this._saveError = null;
      this._undo = [];
      this._redo = [];
      this._syncUndoCounts();
      this._pageId = doc.pages?.[0]?.id || '';
      this._selectedFrameId = doc.pages?.[0]?.frames?.[0]?.id || '';
      this._selectedNodeId = '';
      this._status = 'Saved';
      this._statusTone = 'saved';
      this._statusTitle = `v${doc.version} · created`;
      this._emitDocSelected(doc.id);
      this._syncContext();
    } catch (err) {
      this._notify(err.message, true);
    }
  }

  _openRenameDoc() {
    if (!this._doc) return;
    this._openModal(() => {
      this._renameDocModal = { name: this._doc.name || '' };
    }, { selectText: true });
  }

  async _submitRenameDoc() {
    const nextName = (this._renameDocModal?.name || '').trim();
    this._closeModal(() => { this._renameDocModal = null; });
    if (!this._doc || !nextName || nextName === this._doc.name) return;
    const docId = this._doc.id;
    this._docs = (this._docs || []).map(d => (d.id === docId ? { ...d, name: nextName } : d));
    this._mutate(d => { d.name = nextName; });
    clearTimeout(this._saveTimer);
    await this._flushSave();
  }

  _openRenamePage(pageId) {
    const page = findPage(this._doc, pageId);
    if (!page) return;
    this._openModal(() => {
      this._renamePageModal = { pageId: page.id, name: page.name || '' };
    }, { selectText: true });
  }

  _submitRenamePage() {
    const modal = this._renamePageModal;
    this._closeModal(() => { this._renamePageModal = null; });
    const nextName = (modal?.name || '').trim();
    if (!this._doc || !modal?.pageId || !nextName) return;
    this._mutate(d => {
      const p = findPage(d, modal.pageId);
      if (p) p.name = nextName;
    });
  }

  _deletePage(pageId) {
    if (this._editingComponentId || this._editingBlockId) return;
    const pages = this._doc?.pages || [];
    if (pages.length <= 1) return;
    const idx = pages.findIndex(p => p.id === pageId);
    if (idx < 0) return;
    const pageName = pages[idx].name || 'Page';
    this._mutate(d => {
      d.pages = d.pages.filter(p => p.id !== pageId);
    });
    const remaining = this._doc?.pages || [];
    const nextPage = remaining[Math.min(idx, remaining.length - 1)] || remaining[0];
    this._pageId = nextPage?.id || '';
    this._selectedFrameId = nextPage?.frames?.[0]?.id || '';
    this._selectedNodeId = '';
    this._showUndoBanner(`Deleted page "${pageName}"`);
    this._syncContext();
    this.updateComplete.then(() => requestAnimationFrame(() => this._fitCanvas()));
  }

  _duplicateFrame(frameId) {
    if (this._editingComponentId || this._editingBlockId) return;
    const id = uid('fr');
    this._mutate(d => {
      const hit = findFrame(d, frameId);
      if (!hit) return;
      const copy = structuredClone(hit.frame);
      copy.id = id;
      copy.name = `${hit.frame.name} copy`;
      copy.x = (hit.frame.x || 0) + (hit.frame.width || 390) + 48;
      copy.children = (copy.children || []).map(cloneNodeWithFreshIds);
      hit.page.frames.push(copy);
    });
    this._selectedFrameId = id;
    this._selectedNodeId = '';
    this._syncContext();
  }

  _duplicateNode(nodeId) {
    let newId = '';
    this._mutateActiveNode(nodeId, hit => {
      if (!hit.list) return;
      const copy = cloneNodeWithFreshIds(hit.node);
      copy.name = `${hit.node.name} copy`;
      newId = copy.id;
      hit.list.splice(hit.index + 1, 0, copy);
    });
    if (newId) {
      this._selectedNodeId = newId;
      this._syncContext();
    }
  }

  _nudgeSelectedNode(key, step) {
    if (!this._selectedNodeId) return false;
    let targetNode = null;
    let canNudge = false;
    if (this._editingBlockId) {
      const blk = findBlock(this._blockLibrary, this._editingBlockId);
      const hit = findNodeInBlock(blk, this._selectedNodeId);
      if (hit?.node?.style?.position === 'absolute') {
        targetNode = hit.node;
        canNudge = true;
      }
    } else if (this._editingComponentId) {
      const comp = findComponent(this._doc, this._editingComponentId);
      const hit = findNodeInComponent(comp, this._selectedNodeId);
      if (hit?.node?.style?.position === 'absolute') {
        targetNode = hit.node;
        canNudge = true;
      }
    } else {
      const hit = findNode(this._doc, this._selectedNodeId);
      if (hit && (isFrameFreeform(hit.frame) || hit.node.style?.position === 'absolute')) {
        targetNode = hit.node;
        canNudge = true;
      }
    }
    if (!canNudge || !targetNode) return false;
    const dx = key === 'ArrowRight' ? step : key === 'ArrowLeft' ? -step : 0;
    const dy = key === 'ArrowDown' ? step : key === 'ArrowUp' ? -step : 0;
    const styles = nudgeNodeStyle(targetNode, dx, dy);
    this._mutateActiveNode(this._selectedNodeId, hit => {
      hit.node.style = { ...(hit.node.style || {}), ...styles };
    }, `nudge:${this._selectedNodeId}`);
    return true;
  }

  _deleteCurrentDoc() {
    if (!this._doc) return;
    const targetDoc = this._doc;
    this._requestConfirm({
      title: 'Delete design document?',
      message: `This permanently deletes "${targetDoc.name}" from the workspace.`,
      confirmLabel: 'Delete design',
      onConfirm: async () => {
        try {
          await studioApi.deleteDoc(targetDoc.id);
          this._doc = null;
          await this.refreshFromServer(false);
        } catch (err) {
          this._notify(err.message, true);
        }
      },
    });
  }

  _addPage() {
    const num = (this._doc?.pages?.length || 0) + 1;
    const id = uid('pg');
    this._mutate(d => {
      d.pages.push({ id, name: `Page ${num}`, frames: [] });
    });
    this._pageId = id;
    this._selectedFrameId = '';
    this._selectedNodeId = '';
    this._syncContext();
  }

  _addFrame(preset) {
    const id = uid('fr');
    this._mutate(d => {
      const p = findPage(d, this._pageId);
      if (!p) return;
      const pos = preset.x !== undefined ? { x: preset.x, y: preset.y } : nextFramePosition(p);
      p.frames.push({
        id,
        name: `${preset.label || 'Screen'} · Light`,
        x: pos.x,
        y: pos.y,
        width: preset.width || 390,
        height: preset.height || 844,
        theme: 'light',
        background: 'var(--ui-surface-ground)',
        style: preset.freeform
          ? { display: 'block', position: 'relative' }
          : {
            display: 'flex',
            'flex-direction': 'column',
            gap: 'var(--ui-space-4)',
            padding: 'var(--ui-space-4)',
          },
        children: [],
      });
    });
    this._selectedFrameId = id;
    this._selectedNodeId = '';
    this._syncContext();
  }

  _deleteFrame(frameId) {
    if (this._editingComponentId || this._editingBlockId) return;
    const hit = findFrame(this._doc, frameId);
    if (!hit) return;
    const frameName = hit.frame?.name || 'Frame';
    this._mutate(d => {
      const target = findFrame(d, frameId);
      if (!target) return;
      target.page.frames = target.page.frames.filter(f => f.id !== frameId);
      if (this._selectedFrameId === frameId) {
        this._selectedFrameId = target.page.frames[0]?.id || '';
        this._selectedNodeId = '';
      }
    });
    this._showUndoBanner(`Deleted frame "${frameName}"`);
    this._syncContext();
  }

  _findMutableNode(doc, nodeId) {
    if (this._editingComponentId) {
      const comp = findComponent(doc, this._editingComponentId);
      return findNodeInComponent(comp, nodeId);
    }
    return findNode(doc, nodeId);
  }

  _mutateBlocks(fn, recordUndo = true) {
    const prev = structuredClone(this._blockLibrary || { version: 0, blocks: [] });
    const next = structuredClone(prev);
    fn(next);
    if (recordUndo) {
      this._blockUndo = [...this._blockUndo.slice(-39), prev];
      this._blockRedo = [];
      this._syncUndoCounts();
    }
    this._blockLibrary = next;
    this._scheduleBlockSave();
  }

  _mutateActiveNode(nodeId, fn, coalesceKey = '') {
    if (this._editingBlockId) {
      this._mutateBlocks(lib => {
        const block = findBlock(lib, this._editingBlockId);
        const hit = findNodeInBlock(block, nodeId);
        if (hit) fn(hit);
      });
      return;
    }
    this._mutate(d => {
      const hit = this._findMutableNode(d, nodeId);
      if (hit) fn(hit);
    }, true, coalesceKey);
  }

  _enterComponentWorkbench(compId) {
    const comp = findComponent(this._doc, compId);
    if (!comp) return;
    this._editingBlockId = '';
    this._editingComponentId = comp.id;
    this._selectedFrameId = '__comp_frame__';
    this._selectedNodeId = comp.template?.id || '';
    this._mode = 'design';
    this._inspectorTab = 'design';
    this._mobilePane = 'canvas';
    this.updateComplete.then(() => requestAnimationFrame(() => this._fitCanvas()));
  }

  _enterBlockWorkbench(blockId) {
    const block = findBlock(this._blockLibrary, blockId);
    if (!block) return;
    this._editingComponentId = '';
    this._editingBlockId = block.id;
    this._selectedFrameId = '__block_frame__';
    this._selectedNodeId = block.template?.id || '';
    this._mode = 'design';
    this._inspectorTab = 'design';
    this._mobilePane = 'canvas';
    this.updateComplete.then(() => requestAnimationFrame(() => this._fitCanvas()));
  }

  _exitWorkbench() {
    this._editingComponentId = '';
    this._editingBlockId = '';
    const p = findPage(this._doc, this._pageId);
    this._selectedFrameId = p?.frames?.[0]?.id || '';
    this._selectedNodeId = '';
    this._syncContext();
    this.updateComplete.then(() => requestAnimationFrame(() => this._fitCanvas()));
  }

  _submitBlockModal() {
    const m = this._blockModal;
    if (!m || !m.name.trim()) return;
    this._closeModal(() => { this._blockModal = null; });
    let newBlockId = '';
    if (m.mode === 'from-node' && m.nodeId) {
      const hit = findNode(this._doc, m.nodeId);
      if (!hit) return;
      const blk = makeBlockFromNode(hit.node, m.name, m.group, m.description);
      newBlockId = blk.id;
      this._mutateBlocks(lib => { lib.blocks = [...(lib.blocks || []), blk]; });
      this._notify(`Saved shared block "${blk.name}" in ${blk.group}`);
    } else {
      const blk = {
        id: uid('blk'),
        group: (m.group || 'Custom').trim() || 'Custom',
        name: m.name.trim(),
        description: (m.description || '').trim(),
        template: {
          id: uid('nd'),
          name: m.name.trim(),
          kind: 'card',
          tag: 'section',
          classes: ['ui-card', 'ui-stack'],
          style: { padding: 'var(--ui-space-4)', gap: 'var(--ui-space-2)' },
          children: [
            { id: uid('nd'), name: 'Heading', kind: 'heading', tag: 'h3', text: m.name.trim(), style: { margin: '0' } },
            { id: uid('nd'), name: 'Body', kind: 'text', tag: 'p', text: 'Edit this shared block visually using the tools above.', classes: ['ui-muted'], style: { margin: '0' } },
          ],
        },
      };
      newBlockId = blk.id;
      this._mutateBlocks(lib => { lib.blocks = [...(lib.blocks || []), blk]; });
      this._enterBlockWorkbench(newBlockId);
    }
  }

  _submitCompModal() {
    const m = this._compModal;
    if (!m || !m.name.trim()) return;
    this._closeModal(() => { this._compModal = null; });
    let createdId = '';
    if (m.mode === 'from-node' && m.nodeId) {
      this._mutate(d => {
        const comp = makeComponentFromNode(d, m.nodeId, m.name, m.tag, m.description);
        if (comp) createdId = comp.id;
      });
      if (createdId) {
        this._notify(`Created component <${slugifyTag(m.tag || m.name)}> — open Components tab or click Edit Component.`);
      }
    } else {
      const cleanName = m.name.trim();
      const cleanTag = slugifyTag(m.tag || cleanName);
      const compId = uid('cmp');
      createdId = compId;
      this._mutate(d => {
        d.components = [...(d.components || []), {
          id: compId,
          name: cleanName,
          tag: cleanTag,
          description: (m.description || '').trim(),
          props: { label: cleanName },
          template: {
            id: uid('nd'),
            name: cleanName,
            kind: 'card',
            tag: 'section',
            classes: ['ui-card', 'ui-stack'],
            style: { padding: 'var(--ui-space-4)', gap: 'var(--ui-space-2)' },
            children: [
              { id: uid('nd'), name: 'Heading', kind: 'heading', tag: 'h3', text: cleanName, style: { margin: '0' } },
              { id: uid('nd'), name: 'Description', kind: 'text', tag: 'p', text: 'Design this reusable Lit component visually, then drop it onto any screen.', classes: ['ui-muted'], style: { margin: '0' } },
            ],
          },
        }];
      });
      this._enterComponentWorkbench(compId);
    }
  }

  _insertPreset(preset) {
    const node = { id: uid('nd'), ...preset.make() };
    this._mutate(d => {
      if (this._editingComponentId) {
        const comp = findComponent(d, this._editingComponentId);
        if (!comp?.template) return;
        const hit = this._selectedNodeId ? findNodeInComponent(comp, this._selectedNodeId) : null;
        if (hit && !hit.isRoot && hit.list && !['container', 'stack', 'row', 'grid', 'card', 'hero', 'topbar', 'tabbar', 'metric', 'lit-component'].includes(hit.node.kind)) {
          hit.list.splice(hit.index + 1, 0, node);
          return;
        }
        const target = (hit && canAcceptChildren(hit.node)) ? hit.node : comp.template;
        target.children = [...(target.children || []), node];
        return;
      }
      if (this._selectedNodeId) {
        const hit = findNode(d, this._selectedNodeId);
        if (hit) {
          if (canAcceptChildren(hit.node) && ['container', 'stack', 'row', 'grid', 'card', 'hero', 'topbar', 'tabbar'].includes(hit.node.kind)) {
            hit.node.children = [...(hit.node.children || []), node];
            return;
          }
          hit.list.splice(hit.index + 1, 0, node);
          return;
        }
      }
      const fHit = findFrame(d, this._selectedFrameId) || { frame: findPage(d, this._pageId)?.frames?.[0] };
      if (!fHit?.frame) return;
      fHit.frame.children = [...(fHit.frame.children || []), node];
    });
    this._selectedNodeId = node.id;
    this._syncContext();
  }

  _deleteNode(nodeId) {
    let deletedName = '';
    if (this._editingBlockId) {
      const blk = findBlock(this._blockLibrary, this._editingBlockId);
      const hit = findNodeInBlock(blk, nodeId);
      if (!hit || hit.isRoot || !hit.list) return;
      deletedName = hit.node?.name || hit.node?.kind || 'Element';
    } else if (this._editingComponentId) {
      const comp = findComponent(this._doc, this._editingComponentId);
      const hit = findNodeInComponent(comp, nodeId);
      if (!hit || hit.isRoot || !hit.list) return;
      deletedName = hit.node?.name || hit.node?.kind || 'Element';
    } else {
      const hit = findNode(this._doc, nodeId);
      if (!hit || !hit.list) return;
      deletedName = hit.node?.name || hit.node?.kind || 'Element';
    }
    this._mutateActiveNode(nodeId, hit => {
      if (hit.isRoot || !hit.list) return;
      hit.list.splice(hit.index, 1);
    });
    if (this._selectedNodeId === nodeId) this._selectedNodeId = '';
    this._showUndoBanner(`Deleted "${deletedName}"`);
    this._syncContext();
  }

  _notify(message, isError = false) {
    this.dispatchEvent(new CustomEvent('studio-toast', { detail: { message, error: isError }, bubbles: true, composed: true }));
  }

  async _postComment({ pageId, frameId, nodeId, x, y, body, channelId }) {
    if (!this._doc || !body) return;
    const pId = pageId || this._pageId;
    const fId = frameId || this._selectedFrameId;
    const nId = nodeId || this._selectedNodeId;
    const coords = (x !== undefined && y !== undefined)
      ? { x, y }
      : computeSmartPinCoords(this._doc, pId, fId, nId);
    try {
      const res = await studioApi.addComment(this._doc.id, {
        page_id: pId,
        frame_id: fId,
        node_id: nId,
        x: coords.x,
        y: coords.y,
        body,
        channel_id: channelId || 0,
      });
      this._doc = res.document;
      this._selectedPinId = res.comment?.id || '';
      this._inspectorTab = 'collab';
      if (res.woken?.length) {
        this._notify(`Pin saved and woke ${res.woken.map(a => '@' + a).join(', ')}`);
      } else {
        this._notify('Pin saved');
      }
    } catch (err) {
      this._notify(err.message, true);
    }
  }

  _openSidebarTab(kind) {
    this._showLeft = true;
    this._mobilePane = 'layers';
    this.updateComplete.then(() => {
      const layers = this.renderRoot.querySelector('studio-layers');
      if (kind === 'blocks') layers?.openBlocksTab?.();
      else if (kind === 'components') layers?.openComponentsTab?.();
    });
  }

  _setMobilePane(pane) {
    this._mobilePane = pane;
    if (pane === 'canvas') {
      this.updateComplete.then(() => requestAnimationFrame(() => this._fitCanvas()));
    }
  }

  render() {
    const editingComp = this._editingComponentId ? findComponent(this._doc, this._editingComponentId) : null;
    const editingBlock = this._editingBlockId ? findBlock(this._blockLibrary, this._editingBlockId) : null;
    const activeDoc = editingComp
      ? buildComponentWorkbenchDoc(this._doc, editingComp.id, this._compTheme, this._compWidth)
      : editingBlock
        ? buildBlockWorkbenchDoc(this._doc, editingBlock, this._compTheme, this._compWidth)
        : this._doc;
    const activePageId = editingComp ? '__comp_page__' : editingBlock ? '__block_page__' : this._pageId;
    const compInstances = editingComp ? countComponentInstances(this._doc, editingComp) : 0;
    const canUndo = editingBlock ? this._blockUndoCount > 0 : this._undoCount > 0;
    const canRedo = editingBlock ? this._blockRedoCount > 0 : this._redoCount > 0;
    const mentionHint = this._mentionHint();
    const projectLabel = this.projectName || 'Factory';
    const activeInsertTool = INSERT_TOOLS.find(t => t.id === this._activeTool) || null;
    const statusText = this._liveBadge || this._status;
    const statusTone = this._liveBadge ? 'live' : (this._statusTone || 'saved');
    const statusTitle = this._liveBadge || this._statusTitle || this._status;

    return html`
      <div class="toolbar" @pointerdown=${e => e.stopPropagation()}>
        <div class="nav-left">
          <div class="menu-anchor">
            <button
              type="button"
              aria-expanded=${this._fileMenuOpen}
              aria-haspopup="menu"
              title="File and Studio menu"
              @click=${() => {
                this._fileMenuOpen = !this._fileMenuOpen;
                this._zoomMenuOpen = false;
                this._insertMenuOpen = false;
              }}
            >${icon('menu', 15)}<span>Menu</span>${icon('chevronDown', 13)}</button>
            ${this._fileMenuOpen ? html`
              <div class="dropdown" role="menu">
                <div class="menu-label">File</div>
                <button type="button" role="menuitem" @click=${() => {
                  this._fileMenuOpen = false;
                  this._openModal(() => { this._newDialogOpen = true; });
                }}>
                  <span class="item-lead">${icon('plus', 15)}New Design…</span>
                </button>
                ${this._doc ? html`
                  <button type="button" role="menuitem" @click=${() => {
                    this._fileMenuOpen = false;
                    this._openRenameDoc();
                  }}>
                    <span class="item-lead">${icon('edit', 15)}Rename Design…</span>
                  </button>
                  <hr>
                  <div class="menu-label">Frames</div>
                  <button type="button" role="menuitem" @click=${() => { this._fileMenuOpen = false; this._addFrame({ width: 420, height: 640, label: 'Blank Freeform', freeform: true }); }}>
                    <span class="item-lead">${icon('frame', 15)}Blank Freeform Panel</span>
                  </button>
                  <button type="button" role="menuitem" @click=${() => { this._fileMenuOpen = false; this._addFrame(FRAME_PRESETS[0]); }}>
                    <span class="item-lead">${icon('rect', 15)}Phone 390 Frame</span>
                  </button>
                  <button type="button" role="menuitem" @click=${() => { this._fileMenuOpen = false; this._addFrame(FRAME_PRESETS[4]); }}>
                    <span class="item-lead">${icon('rect', 15)}Desktop 1280 Frame</span>
                  </button>
                  <hr>
                  <div class="menu-label">Libraries</div>
                  <button type="button" role="menuitem" @click=${() => {
                    this._fileMenuOpen = false;
                    this._openModal(() => { this._compModal = { mode: 'new', nodeId: '', name: '', tag: '', description: '' }; });
                  }}>
                    <span class="item-lead">${icon('component', 15)}New Lit Component…</span>
                  </button>
                  <button type="button" role="menuitem" @click=${() => {
                    this._fileMenuOpen = false;
                    this._openModal(() => { this._blockModal = { mode: 'new', nodeId: '', name: '', group: 'Layout', description: '' }; });
                  }}>
                    <span class="item-lead">${icon('block', 15)}New Shared Block…</span>
                  </button>
                  <hr>
                  <div class="menu-label">View & Export</div>
                  <button type="button" role="menuitem" @click=${() => {
                    this._fileMenuOpen = false;
                    this._exitWorkbench();
                    const nextMode = this._mode === 'prototype' ? 'design' : 'prototype';
                    this._mode = nextMode;
                    if (nextMode === 'prototype') this._inspectorTab = 'prototype';
                    this._syncContext();
                  }}>
                    <span class="item-lead">${icon('link', 15)}${this._mode === 'prototype' ? 'Switch to Design Mode' : 'Switch to Prototype Mode'}</span>
                  </button>
                  <button type="button" role="menuitem" @click=${() => { this._fileMenuOpen = false; this._fitCanvas(); }}>
                    <span class="item-lead">${icon('frame', 15)}Fit to Screen</span>
                    <kbd class="tool-kbd">Ctrl+0</kbd>
                  </button>
                  <button type="button" role="menuitem" @click=${() => { this._fileMenuOpen = false; this._zoom = 1; this._panX = 28; this._panY = 24; }}>
                    <span class="item-lead">${icon('search', 15)}Zoom to 100%</span>
                  </button>
                  <button type="button" role="menuitem" @click=${() => { this._fileMenuOpen = false; this._inspectorTab = 'collab'; this._showRight = true; this._mobilePane = 'inspector'; }}>
                    <span class="item-lead">${icon('check', 15)}Run Design Audit</span>
                  </button>
                  <button type="button" role="menuitem" @click=${() => { this._fileMenuOpen = false; this._inspectorTab = 'code'; this._showRight = true; this._mobilePane = 'inspector'; }}>
                    <span class="item-lead">${icon('code', 15)}Export Lit / HTML+CSS</span>
                  </button>
                  <button type="button" role="menuitem" @click=${() => {
                    this._fileMenuOpen = false;
                    this._openModal(() => { this._helpOpen = true; });
                  }}>
                    <span class="item-lead">${icon('help', 15)}Keyboard Shortcuts</span>
                    <kbd class="tool-kbd">?</kbd>
                  </button>
                  <hr>
                  <button type="button" role="menuitem" class="danger" @click=${() => { this._fileMenuOpen = false; this._deleteCurrentDoc(); }}>
                    <span class="item-lead">${icon('trash', 15)}Delete Design</span>
                  </button>
                ` : ''}
              </div>
            ` : ''}
          </div>

          ${this._doc || editingBlock ? html`
            <button
              type="button"
              class="icon-btn desktop-only"
              aria-pressed=${this._showLeft}
              aria-label=${this._showLeft ? 'Hide layers sidebar' : 'Show layers sidebar'}
              title=${this._showLeft ? 'Hide layers sidebar' : 'Show layers sidebar'}
              @click=${() => { this._showLeft = !this._showLeft; }}
            >${icon('panelLeft', 15)}</button>
            <span class="nav-sep"></span>
            <div class="tool-strip" role="toolbar" aria-label="Drawing tools">
              ${PRIMARY_TOOLS.filter(t => t.id !== 'pin').map(t => html`
                <button
                  type="button"
                  aria-pressed=${this._activeTool === t.id}
                  aria-label=${`${t.label} (${t.key})`}
                  title=${t.hint}
                  @click=${() => { this._activeTool = t.id; this._insertMenuOpen = false; }}
                >${icon(t.iconName, 16)}</button>
              `)}
              <div class="menu-anchor">
                <button
                  type="button"
                  class="tool-trigger"
                  aria-haspopup="menu"
                  aria-expanded=${this._insertMenuOpen}
                  aria-pressed=${!!activeInsertTool}
                  aria-label=${activeInsertTool ? `Insert: ${activeInsertTool.label} (${activeInsertTool.key})` : 'Insert shapes or controls'}
                  title=${activeInsertTool ? `${activeInsertTool.hint} · Shapes & controls (R, O, L, B, I)` : 'Insert shapes & controls (R, O, L, B, I)'}
                  @click=${() => {
                    this._insertMenuOpen = !this._insertMenuOpen;
                    this._fileMenuOpen = false;
                    this._zoomMenuOpen = false;
                  }}
                >${icon(activeInsertTool ? activeInsertTool.iconName : 'rect', 16)}${icon('chevronDown', 12)}</button>
                ${this._insertMenuOpen ? html`
                  <div class="dropdown" role="menu" aria-label="Insert tools">
                    <div class="menu-label">Shapes & Controls</div>
                    ${INSERT_TOOLS.map(t => html`
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked=${this._activeTool === t.id}
                        @click=${() => { this._activeTool = t.id; this._insertMenuOpen = false; }}
                      >
                        <span class="item-lead">${icon(t.iconName, 15)}${t.label}</span>
                        <kbd class="tool-kbd">${t.key}</kbd>
                      </button>
                    `)}
                  </div>
                ` : ''}
              </div>
              ${(() => {
                const pinTool = getCanvasTool('pin');
                return html`
                  <button
                    type="button"
                    aria-pressed=${this._activeTool === 'pin'}
                    aria-label=${`${pinTool.label} (${pinTool.key})`}
                    title=${pinTool.hint}
                    @click=${() => { this._activeTool = 'pin'; this._insertMenuOpen = false; }}
                  >${icon(pinTool.iconName, 16)}</button>
                `;
              })()}
            </div>
          ` : ''}
        </div>

        <div class="nav-center">
          <select class="doc-select" aria-label="Design document" .value=${this._doc?.id || ''} @change=${e => e.target.value && this._openDoc(e.target.value)}>
            ${!this._docs.length ? html`<option value="">No designs yet</option>` : ''}
            ${this._docs.map(d => html`<option value=${d.id} ?selected=${this._doc?.id === d.id}>${d.name}</option>`)}
          </select>
          ${this._doc ? html`
            <button
              type="button"
              class="icon-btn"
              aria-label="New design"
              title="New design"
              @click=${() => this._openModal(() => { this._newDialogOpen = true; })}
            >${icon('plus', 15)}</button>
            <div class="seg phone-hide" role="group" aria-label="Studio mode">
              <button type="button" aria-pressed=${this._mode === 'design' && !editingComp && !editingBlock} @click=${() => { this._exitWorkbench(); this._mode = 'design'; this._syncContext(); }}>Design</button>
              <button type="button" aria-pressed=${this._mode === 'prototype' && !editingComp && !editingBlock} @click=${() => { this._exitWorkbench(); this._mode = 'prototype'; this._inspectorTab = 'prototype'; this._syncContext(); }}>Prototype</button>
            </div>
          ` : ''}
        </div>

        <div class="nav-right">
          ${this._doc || editingBlock ? html`
            <button type="button" class="icon-btn" aria-label="Undo" title="Undo (Ctrl+Z)" ?disabled=${!canUndo} @click=${this._doUndo}>${icon('undo', 15)}</button>
            <button type="button" class="icon-btn" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" ?disabled=${!canRedo} @click=${this._doRedo}>${icon('redo', 15)}</button>

            <div class="menu-anchor phone-hide">
              <button type="button" aria-expanded=${this._zoomMenuOpen} aria-haspopup="menu" aria-label="Zoom options" @click=${() => {
                this._zoomMenuOpen = !this._zoomMenuOpen;
                this._fileMenuOpen = false;
                this._insertMenuOpen = false;
              }}>${Math.round(this._zoom * 100)}%${icon('chevronDown', 13)}</button>
              ${this._zoomMenuOpen ? html`
                <div class="dropdown right" role="menu">
                  <button type="button" role="menuitem" @click=${() => { this._zoom = Math.min(2.5, +(this._zoom + 0.15).toFixed(2)); }}>Zoom in <kbd class="tool-kbd">=</kbd></button>
                  <button type="button" role="menuitem" @click=${() => { this._zoom = Math.max(0.25, +(this._zoom - 0.15).toFixed(2)); }}>Zoom out <kbd class="tool-kbd">−</kbd></button>
                  <button type="button" role="menuitem" @click=${() => { this._zoomMenuOpen = false; this._zoom = 1; this._panX = 28; this._panY = 24; }}>Zoom to 100%</button>
                  <button type="button" role="menuitem" @click=${() => { this._zoomMenuOpen = false; this._fitCanvas(); }}>Fit to screen <kbd class="tool-kbd">Ctrl+0</kbd></button>
                </div>
              ` : ''}
            </div>

            <button
              type="button"
              class="icon-btn phone-hide"
              aria-label="View and copy Lit, HTML, and CSS"
              title="View & copy Lit / HTML+CSS"
              aria-pressed=${this._inspectorTab === 'code'}
              @click=${() => {
                this._inspectorTab = this._inspectorTab === 'code' ? 'design' : 'code';
                this._showRight = true;
                this._mobilePane = 'inspector';
              }}
            >${icon('code', 15)}</button>
            <button
              type="button"
              class="icon-btn desktop-only"
              aria-pressed=${this._showRight}
              aria-label=${this._showRight ? 'Hide inspector sidebar' : 'Show inspector sidebar'}
              title=${this._showRight ? 'Hide inspector sidebar' : 'Show inspector sidebar'}
              @click=${() => { this._showRight = !this._showRight; }}
            >${icon('panelRight', 15)}</button>
            <button
              type="button"
              class="icon-btn phone-hide"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              aria-pressed=${this._helpOpen}
              @click=${() => this._openModal(() => { this._helpOpen = true; })}
            >${icon('help', 15)}</button>
            <button type="button" class="play-btn" @click=${() => { this._previewOpen = true; this._syncContext(); }}>${icon('play', 14)}<span>Present</span></button>
          ` : html`
            <button type="button" class="primary-btn" @click=${() => this._openModal(() => { this._newDialogOpen = true; })}>${icon('plus', 15)}New Design</button>
          `}
        </div>
      </div>

      ${this._conflict ? html`
        <div class="conflict-banner" role="alert">
          <span><strong>Design was updated on disk</strong> — your local edits are still here.</span>
          <div class="conflict-actions">
            <button type="button" class="conflict-secondary" @click=${this._resolveConflictReload}>Reload latest</button>
            <button type="button" class="conflict-primary" @click=${this._resolveConflictSaveMine}>Save my copy</button>
          </div>
        </div>
      ` : this._saveError && this._mobilePane !== 'canvas' ? html`
        <div class="save-error-bar" role="alert">
          <span>Save failed — ${this._saveError.message}</span>
          <button type="button" @click=${this._retrySave}>Retry</button>
        </div>
      ` : ''}

      ${this._doc ? html`
        <div class="mobile-switcher" role="tablist" aria-label="Studio workspace panes">
          <button type="button" role="tab" aria-selected=${this._mobilePane === 'canvas'} @click=${() => this._setMobilePane('canvas')}>${icon('frame', 15)}Canvas</button>
          <button type="button" role="tab" aria-selected=${this._mobilePane === 'layers'} @click=${() => this._setMobilePane('layers')}>${icon('layers', 15)}Layers</button>
          <button type="button" role="tab" aria-selected=${this._mobilePane === 'inspector'} @click=${() => this._setMobilePane('inspector')}>${icon('edit', 15)}Inspector</button>
        </div>
      ` : ''}

      ${!this._doc ? html`
        <div class="empty-state">
          <div class="empty-card">
            <h2>${projectLabel} Design Studio</h2>
            <p>Sketch responsive screens, wire interactive prototypes, export Lit 3 components or HTML/CSS, and collaborate live with agents over <code>factory design-mcp</code>.</p>
            <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
              <button type="button" class="primary-btn" @click=${() => this._createDoc(`${projectLabel} Starter`, true)}>Create Starter Flow</button>
              <button type="button" class="secondary-btn" @click=${() => this._openModal(() => { this._newDialogOpen = true; })}>New Blank Design…</button>
            </div>
          </div>
        </div>
      ` : html`
        <div
          class="workspace ${this._showLeft ? '' : 'hide-left'} ${this._showRight ? '' : 'hide-right'}"
          data-mobile-pane=${this._mobilePane}
          @open-blocks-tab=${() => this._openSidebarTab('blocks')}
          @open-components-tab=${() => this._openSidebarTab('components')}
          @select-page=${e => {
            this._pageId = e.detail.pageId;
            const p = findPage(this._doc, this._pageId);
            this._selectedFrameId = p?.frames?.[0]?.id || '';
            this._selectedNodeId = '';
            this._syncContext();
            this.updateComplete.then(() => requestAnimationFrame(() => this._fitCanvas()));
          }}
          @canvas-drop=${e => {
            const { dragNodeId, presetKey, componentId, blockId, targetFrameId, targetNodeId, position } = e.detail;
            if (this._editingComponentId || this._editingBlockId) return;
            if (dragNodeId) {
              this._mutate(d => {
                moveNodeRelative(d, dragNodeId, targetFrameId, targetNodeId, position);
              });
              this._selectedFrameId = targetFrameId;
              this._selectedNodeId = dragNodeId;
              this._syncContext();
            } else if (componentId) {
              const comp = findComponent(this._doc, componentId);
              if (!comp) return;
              const inst = instantiateComponent(comp);
              this._mutate(d => {
                insertNodeRelative(d, inst, targetFrameId, targetNodeId, position);
              });
              this._selectedFrameId = targetFrameId;
              this._selectedNodeId = inst.id;
              this._syncContext();
            } else if (blockId) {
              const blk = findBlock(this._blockLibrary, blockId);
              if (!blk) return;
              const inst = instantiateBlock(blk);
              this._mutate(d => {
                insertNodeRelative(d, inst, targetFrameId, targetNodeId, position);
              });
              this._selectedFrameId = targetFrameId;
              this._selectedNodeId = inst.id;
              this._syncContext();
            } else if (presetKey) {
              const preset = presetByKey(presetKey);
              if (!preset) return;
              const node = { id: uid('nd'), ...preset.make() };
              this._mutate(d => {
                insertNodeRelative(d, node, targetFrameId, targetNodeId, position);
              });
              this._selectedFrameId = targetFrameId;
              this._selectedNodeId = node.id;
              this._syncContext();
            }
          }}
          @open-new-component=${() => {
            this._openModal(() => {
              this._compModal = { mode: 'new', nodeId: '', name: '', tag: '', description: '' };
            });
          }}
          @open-make-component=${e => {
            const hit = findNode(this._doc, e.detail.nodeId);
            const name = hit?.node?.name || 'Custom Component';
            this._openModal(() => {
              this._compModal = { mode: 'from-node', nodeId: e.detail.nodeId, name, tag: slugifyTag(name), description: '' };
            }, { selectText: true });
          }}
          @edit-component=${e => this._enterComponentWorkbench(e.detail.componentId)}
          @exit-workbench=${() => this._exitWorkbench()}
          @open-new-block=${() => {
            this._openModal(() => {
              this._blockModal = { mode: 'new', nodeId: '', name: '', group: 'Layout', description: '' };
            });
          }}
          @open-make-block=${e => {
            const hit = findNode(this._doc, e.detail.nodeId);
            const name = hit?.node?.name || 'Custom Block';
            this._openModal(() => {
              this._blockModal = { mode: 'from-node', nodeId: e.detail.nodeId, name, group: 'Custom', description: '' };
            }, { selectText: true });
          }}
          @edit-block=${e => this._enterBlockWorkbench(e.detail.blockId)}
          @insert-block=${e => {
            const blk = findBlock(this._blockLibrary, e.detail.blockId);
            if (!blk) return;
            const inst = instantiateBlock(blk);
            this._mutate(d => {
              const targetFrame = this._selectedFrameId || findPage(d, this._pageId)?.frames?.[0]?.id;
              insertNodeRelative(d, inst, targetFrame, this._selectedNodeId, 'after');
            });
            this._selectedNodeId = inst.id;
            this._mobilePane = 'canvas';
            this._syncContext();
          }}
          @delete-block=${e => {
            const blk = findBlock(this._blockLibrary, e.detail.blockId);
            if (!blk) return;
            this._requestConfirm({
              title: 'Delete shared block?',
              message: `This removes "${blk.name}" from the shared workspace block library. Existing screen copies remain intact.`,
              confirmLabel: 'Delete block',
              onConfirm: () => {
                if (this._editingBlockId === blk.id) this._exitWorkbench();
                this._mutateBlocks(lib => {
                  lib.blocks = (lib.blocks || []).filter(b => b.id !== blk.id);
                });
              },
            });
          }}
          @patch-block=${e => this._mutateBlocks(lib => {
            const b = findBlock(lib, e.detail.blockId);
            if (!b) return;
            if (e.detail.patch.name !== undefined) b.name = e.detail.patch.name;
            if (e.detail.patch.group !== undefined) b.group = e.detail.patch.group;
            if (e.detail.patch.description !== undefined) b.description = e.detail.patch.description;
          })}
          @sync-component=${e => {
            let count = 0;
            this._mutate(d => { count = syncComponentInstances(d, e.detail.componentId); });
            this._notify(`Synced component design to ${count} screen instance${count === 1 ? '' : 's'}`);
          }}
          @insert-component=${e => {
            const comp = findComponent(this._doc, e.detail.componentId);
            if (!comp) return;
            const inst = instantiateComponent(comp);
            this._mutate(d => {
              const targetFrame = this._selectedFrameId || findPage(d, this._pageId)?.frames?.[0]?.id;
              insertNodeRelative(d, inst, targetFrame, this._selectedNodeId, 'after');
            });
            this._selectedNodeId = inst.id;
            this._mobilePane = 'canvas';
            this._syncContext();
          }}
          @delete-component=${e => {
            const comp = findComponent(this._doc, e.detail.componentId);
            if (!comp) return;
            this._requestConfirm({
              title: 'Delete Lit component?',
              message: `This removes project component "${comp.name}" (<${comp.tag}>) from this design.`,
              confirmLabel: 'Delete component',
              onConfirm: () => {
                if (this._editingComponentId === comp.id) this._exitWorkbench();
                this._mutate(d => {
                  d.components = (d.components || []).filter(c => c.id !== comp.id);
                });
              },
            });
          }}
          @patch-component=${e => this._mutate(d => {
            const c = findComponent(d, e.detail.componentId);
            if (!c) return;
            if (e.detail.patch.name !== undefined) c.name = e.detail.patch.name;
            if (e.detail.patch.tag !== undefined) c.tag = slugifyTag(e.detail.patch.tag);
            if (e.detail.patch.description !== undefined) c.description = e.detail.patch.description;
          })}
          @patch-component-prop=${e => this._mutate(d => {
            const c = findComponent(d, e.detail.componentId);
            if (!c) return;
            c.props = { ...(c.props || {}) };
            if (e.detail.value === null) delete c.props[e.detail.prop];
            else c.props[e.detail.prop] = e.detail.value;
          })}
          @wrap-node=${e => {
            if (this._editingComponentId) return;
            let wrapId = '';
            this._mutate(d => {
              wrapId = wrapNodeInContainer(d, e.detail.nodeId, e.detail.kind) || '';
            });
            if (wrapId) {
              this._selectedNodeId = wrapId;
              this._syncContext();
            }
          }}
          @add-page=${this._addPage}
          @rename-page=${e => this._openRenamePage(e.detail.pageId)}
          @delete-page=${e => this._deletePage(e.detail.pageId)}
          @retry-save=${this._retrySave}
          @add-frame=${e => this._addFrame(e.detail)}
          @select-frame=${e => {
            this._selectedFrameId = e.detail.frameId;
            this._selectedNodeId = '';
            this._syncContext();
          }}
          @select-node=${e => {
            this._selectedFrameId = e.detail.frameId;
            this._selectedNodeId = e.detail.nodeId;
            this._syncContext();
          }}
          @insert-preset=${e => this._insertPreset(e.detail.preset)}
          @move-frame=${e => this._mutate(d => {
            const f = findFrame(d, e.detail.frameId)?.frame;
            if (f) { f.x = e.detail.x; f.y = e.detail.y; }
          })}
          @resize-frame=${e => {
            if (this._editingComponentId || this._editingBlockId) { this._compWidth = e.detail.width; return; }
            this._mutate(d => {
              const f = findFrame(d, e.detail.frameId)?.frame;
              if (f) { f.width = e.detail.width; f.height = e.detail.height; }
            });
          }}
          @set-frame-theme=${e => {
            if (this._editingComponentId || this._editingBlockId) { this._compTheme = e.detail.theme; return; }
            this._mutate(d => {
              const f = findFrame(d, e.detail.frameId)?.frame;
              if (f) f.theme = e.detail.theme;
            });
          }}
          @patch-frame=${e => this._mutate(d => {
            const f = findFrame(d, e.detail.frameId)?.frame;
            if (f) Object.assign(f, e.detail.patch);
          }, true, e.detail.coalesceKey || '')}
          @patch-frame-style=${e => this._mutate(d => {
            const f = findFrame(d, e.detail.frameId)?.frame;
            if (!f) return;
            f.style = { ...(f.style || {}) };
            if (!e.detail.value) delete f.style[e.detail.prop];
            else f.style[e.detail.prop] = e.detail.value;
          })}
          @duplicate-frame=${e => this._duplicateFrame(e.detail.frameId)}
          @delete-frame=${e => this._deleteFrame(e.detail.frameId)}
          @patch-node=${e => this._mutateActiveNode(e.detail.nodeId, hit => {
            Object.assign(hit.node, e.detail.patch);
          }, e.detail.coalesceKey || '')}
          @update-node-text=${e => this._mutateActiveNode(e.detail.nodeId, hit => {
            hit.node.text = e.detail.text;
          })}
          @patch-node-style=${e => this._mutateActiveNode(e.detail.nodeId, hit => {
            hit.node.style = { ...(hit.node.style || {}) };
            if (!e.detail.value) delete hit.node.style[e.detail.prop];
            else hit.node.style[e.detail.prop] = e.detail.value;
          })}
          @batch-node-style=${e => this._mutateActiveNode(e.detail.nodeId, hit => {
            hit.node.style = { ...(hit.node.style || {}) };
            for (const [k, v] of Object.entries(e.detail.styles || {})) {
              if (!v) delete hit.node.style[k];
              else hit.node.style[k] = v;
            }
          })}
          @patch-node-attr=${e => this._mutateActiveNode(e.detail.nodeId, hit => {
            hit.node.attrs = { ...(hit.node.attrs || {}) };
            if (e.detail.value === null) delete hit.node.attrs[e.detail.attr];
            else hit.node.attrs[e.detail.attr] = e.detail.value;
          })}
          @reorder-node=${e => this._mutateActiveNode(e.detail.nodeId, hit => {
            if (!hit.list) return;
            const nextIdx = hit.index + e.detail.delta;
            if (nextIdx < 0 || nextIdx >= hit.list.length) return;
            const [item] = hit.list.splice(hit.index, 1);
            hit.list.splice(nextIdx, 0, item);
          })}
          @duplicate-node=${e => this._duplicateNode(e.detail.nodeId)}
          @delete-node=${e => this._deleteNode(e.detail.nodeId)}
          @set-interaction=${e => this._mutate(d => {
            const n = findNode(d, e.detail.nodeId)?.node;
            if (n) n.interaction = e.detail.interaction;
          })}
          @viewport-change=${e => {
            this._zoom = e.detail.zoom;
            this._panX = e.detail.panX;
            this._panY = e.detail.panY;
          }}
          @inspector-tab=${e => {
            this._inspectorTab = e.detail.tab;
            this._showRight = true;
          }}
          @open-preview=${() => { this._previewOpen = true; this._syncContext(); }}
          @set-tool=${e => { this._activeTool = e.detail.tool; }}
          @draw-frame=${e => {
            if (this._editingComponentId) return;
            const { x, y, width, height } = e.detail;
            this._addFrame({ x, y, width, height, label: `Panel ${width}×${height}`, freeform: true });
            this._activeTool = 'select';
          }}
          @draw-node=${e => {
            const { tool, frameId, rect } = e.detail;
            let newNodeId = '';
            let targetFrameId = frameId || this._selectedFrameId;
            if (this._editingBlockId) {
              const node = createDrawnNode(tool, rect, false);
              if (node) {
                this._mutateBlocks(lib => {
                  const block = findBlock(lib, this._editingBlockId);
                  if (!block?.template) return;
                  block.template.children = [...(block.template.children || []), node];
                  newNodeId = node.id;
                });
              }
              this._activeTool = 'select';
              if (newNodeId) this._selectedNodeId = newNodeId;
              return;
            }
            this._mutate(d => {
              if (this._editingComponentId) {
                const comp = findComponent(d, this._editingComponentId);
                if (!comp?.template) return;
                const node = createDrawnNode(tool, rect, false);
                if (!node) return;
                comp.template.children = [...(comp.template.children || []), node];
                newNodeId = node.id;
                return;
              }
              const page = findPage(d, this._pageId);
              if (!page) return;
              let frame = targetFrameId ? findFrame(d, targetFrameId)?.frame : null;
              if (!frame) {
                if (page.frames.length) {
                  frame = page.frames[0];
                } else {
                  const fid = uid('fr');
                  frame = {
                    id: fid, name: 'Blank Panel · Light', x: 40, y: 40, width: 420, height: 640,
                    theme: 'light', background: 'var(--ui-surface-ground)',
                    style: { display: 'block', position: 'relative' }, children: [],
                  };
                  page.frames.push(frame);
                }
                targetFrameId = frame.id;
              }
              const node = createDrawnNode(tool, rect, isFrameFreeform(frame));
              if (!node) return;
              frame.children = [...(frame.children || []), node];
              newNodeId = node.id;
            });
            this._activeTool = 'select';
            if (newNodeId) {
              this._selectedFrameId = targetFrameId;
              this._selectedNodeId = newNodeId;
              this._syncContext();
              if (tool === 'text') {
                this.updateComplete.then(() => {
                  this.renderRoot.querySelector('studio-canvas')?.focusTextNode?.(newNodeId);
                });
              }
            }
          }}
          @toggle-frame-layout=${e => this._mutate(d => {
            const f = findFrame(d, e.detail.frameId)?.frame;
            if (!f) return;
            f.style = e.detail.freeform
              ? { display: 'block', position: 'relative' }
              : { display: 'flex', 'flex-direction': 'column', gap: 'var(--ui-space-4)', padding: 'var(--ui-space-4)' };
          })}
          @drop-pin=${e => {
            this._activeTool = 'select';
            this._openModal(() => {
              this._pendingPin = e.detail;
              this._pendingPinBody = '';
              this._pendingPinChannel = this.channels?.[0]?.id || 0;
            });
          }}
          @select-pin=${e => {
            this._selectedPinId = e.detail.pinId;
            this._inspectorTab = 'collab';
            this._showRight = true;
            this._mobilePane = 'inspector';
          }}
          @submit-comment=${e => this._postComment({ body: e.detail.body, channelId: e.detail.channelId })}
          @reply-comment=${async e => {
            try {
              const { document: doc } = await studioApi.replyComment(this._doc.id, e.detail.commentId, e.detail.body);
              this._doc = doc;
            } catch (err) { this._notify(err.message, true); }
          }}
          @resolve-comment=${async e => {
            try {
              const { document: doc } = await studioApi.resolveComment(this._doc.id, e.detail.commentId, e.detail.resolved);
              this._doc = doc;
            } catch (err) { this._notify(err.message, true); }
          }}
          @focus-target=${e => {
            const id = e.detail.targetId;
            const nHit = findNode(this._doc, id);
            if (nHit) {
              this._pageId = nHit.page.id;
              this._selectedFrameId = nHit.frame.id;
              this._selectedNodeId = nHit.node.id;
              this._inspectorTab = 'design';
              this._mobilePane = 'canvas';
              return;
            }
            const fHit = findFrame(this._doc, id);
            if (fHit) {
              this._pageId = fHit.page.id;
              this._selectedFrameId = fHit.frame.id;
              this._selectedNodeId = '';
              this._inspectorTab = 'design';
              this._mobilePane = 'canvas';
            }
          }}
        >
          <studio-layers
            .doc=${activeDoc}
            .realDoc=${this._doc}
            .blockLibrary=${this._blockLibrary}
            .pageId=${activePageId}
            .selectedFrameId=${this._selectedFrameId}
            .selectedNodeId=${this._selectedNodeId}
            .editingComponentId=${this._editingComponentId}
            .editingBlockId=${this._editingBlockId}
          ></studio-layers>

          <studio-canvas
            .doc=${activeDoc}
            .pageId=${activePageId}
            .selectedFrameId=${this._selectedFrameId}
            .selectedNodeId=${this._selectedNodeId}
            .mode=${this._mode}
            .activeTool=${this._activeTool}
            .zoom=${this._zoom}
            .panX=${this._panX}
            .panY=${this._panY}
            .editingComponent=${editingComp}
            .editingBlock=${editingBlock}
            .componentInstanceCount=${compInstances}
            .statusText=${statusText}
            .statusTitle=${statusTitle}
            .statusTone=${statusTone}
            .canRetrySave=${!!this._saveError}
          ></studio-canvas>

          <studio-inspector
            .doc=${activeDoc}
            .realDoc=${this._doc}
            .editingComponent=${editingComp}
            .editingBlock=${editingBlock}
            .selectedFrameId=${this._selectedFrameId}
            .selectedNodeId=${this._selectedNodeId}
            .selectedPinId=${this._selectedPinId}
            .channels=${this.channels}
            .mentionHint=${mentionHint}
            .activeTab=${this._inspectorTab}
          ></studio-inspector>
        </div>
      `}

      ${this._undoBanner ? html`
        <div class="undo-banner" role="status" aria-live="polite">
          <span>${this._undoBanner.message}</span>
          <button type="button" class="undo-action" @click=${this._doUndo}>${icon('undo', 14)}Undo</button>
          <button type="button" class="undo-dismiss" aria-label="Dismiss" @click=${this._dismissUndoBanner}>${icon('close', 14)}</button>
        </div>
      ` : ''}

      ${this._previewOpen && this._doc ? html`
        <studio-preview
          .doc=${this._doc}
          .startFrameId=${this._selectedFrameId}
          @close-preview=${() => { this._previewOpen = false; this._syncContext(); }}
        ></studio-preview>
      ` : ''}

      ${this._helpOpen ? html`
        <div class="modal-backdrop" @click=${e => { if (e.target === e.currentTarget) this._closeModal(() => { this._helpOpen = false; }); }}>
          <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
            <h3 id="shortcuts-title">${icon('help', 18)}Keyboard Shortcuts</h3>
            <div class="shortcut-list">
              ${CANVAS_TOOLS.map(t => html`
                <div class="shortcut-row">
                  <span>${t.label} tool</span>
                  <kbd class="shortcut-key">${t.key}</kbd>
                </div>
              `)}
              <div class="shortcut-row"><span>Undo</span><kbd class="shortcut-key">Ctrl / ⌘ + Z</kbd></div>
              <div class="shortcut-row"><span>Redo</span><kbd class="shortcut-key">Ctrl / ⌘ + Shift + Z</kbd></div>
              <div class="shortcut-row"><span>Duplicate selected</span><kbd class="shortcut-key">Ctrl / ⌘ + D</kbd></div>
              <div class="shortcut-row"><span>Fit to screen</span><kbd class="shortcut-key">Ctrl / ⌘ + 0</kbd></div>
              <div class="shortcut-row"><span>Zoom in / out</span><kbd class="shortcut-key">= / −</kbd></div>
              <div class="shortcut-row"><span>Nudge freeform element (4px / 16px)</span><kbd class="shortcut-key">Arrows / Shift + Arrows</kbd></div>
              <div class="shortcut-row"><span>Delete selected</span><kbd class="shortcut-key">Delete / Backspace</kbd></div>
              <div class="shortcut-row"><span>Edit text inline</span><kbd class="shortcut-key">Double-click</kbd></div>
              <div class="shortcut-row"><span>Bypass snap grid</span><kbd class="shortcut-key">Alt + Drag</kbd></div>
              <div class="shortcut-row"><span>Return to Select / close dialog</span><kbd class="shortcut-key">Esc</kbd></div>
              <div class="shortcut-row"><span>Toggle this guide</span><kbd class="shortcut-key">?</kbd></div>
            </div>
            <div class="modal-foot">
              <button type="button" class="primary-btn" @click=${() => this._closeModal(() => { this._helpOpen = false; })}>Done</button>
            </div>
          </div>
        </div>
      ` : ''}

      ${this._confirmModal ? html`
        <div class="modal-backdrop" @click=${e => { if (e.target === e.currentTarget) this._closeModal(() => { this._confirmModal = null; }); }}>
          <div class="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h3 id="confirm-title">${icon('trash', 18)}${this._confirmModal.title}</h3>
            <p>${this._confirmModal.message}</p>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${() => this._closeModal(() => { this._confirmModal = null; })}>Cancel</button>
              <button type="button" class="danger-btn" @click=${() => {
                const fn = this._confirmModal?.onConfirm;
                this._closeModal(() => { this._confirmModal = null; });
                fn?.();
              }}>${this._confirmModal.confirmLabel}</button>
            </div>
          </div>
        </div>
      ` : ''}

      ${this._newDialogOpen ? html`
        <div class="modal-backdrop" @click=${e => { if (e.target === e.currentTarget) this._closeModal(() => { this._newDialogOpen = false; }); }}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="new-doc-title" @submit=${e => { e.preventDefault(); this._createDoc(this._newDocName, this._newDocStarter); }}>
            <h3 id="new-doc-title">${icon('plus', 18)}New Lit Design Document</h3>
            <input type="text" required placeholder="e.g. Onboarding Flow" .value=${this._newDocName} @input=${e => { this._newDocName = e.target.value; }}>
            <label style="display:flex; align-items:center; gap:8px; font-size:0.84rem;">
              <input type="checkbox" .checked=${this._newDocStarter} @change=${e => { this._newDocStarter = e.target.checked; }}>
              Include 2-frame prototype starter flow
            </label>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${() => this._closeModal(() => { this._newDialogOpen = false; })}>Cancel</button>
              <button type="submit" class="primary-btn">Create</button>
            </div>
          </form>
        </div>
      ` : ''}

      ${this._renameDocModal ? html`
        <div class="modal-backdrop" @click=${e => { if (e.target === e.currentTarget) this._closeModal(() => { this._renameDocModal = null; }); }}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="rename-doc-title" @submit=${e => { e.preventDefault(); this._submitRenameDoc(); }}>
            <h3 id="rename-doc-title">${icon('edit', 18)}Rename Design</h3>
            <input type="text" required aria-label="Design name" placeholder="Design name" .value=${this._renameDocModal.name} @input=${e => { this._renameDocModal = { ...this._renameDocModal, name: e.target.value }; }}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${() => this._closeModal(() => { this._renameDocModal = null; })}>Cancel</button>
              <button type="submit" class="primary-btn">Save Name</button>
            </div>
          </form>
        </div>
      ` : ''}

      ${this._renamePageModal ? html`
        <div class="modal-backdrop" @click=${e => { if (e.target === e.currentTarget) this._closeModal(() => { this._renamePageModal = null; }); }}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="rename-page-title" @submit=${e => { e.preventDefault(); this._submitRenamePage(); }}>
            <h3 id="rename-page-title">${icon('edit', 18)}Rename Page</h3>
            <input type="text" required aria-label="Page name" placeholder="Page name" .value=${this._renamePageModal.name} @input=${e => { this._renamePageModal = { ...this._renamePageModal, name: e.target.value }; }}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${() => this._closeModal(() => { this._renamePageModal = null; })}>Cancel</button>
              <button type="submit" class="primary-btn">Save Name</button>
            </div>
          </form>
        </div>
      ` : ''}

      ${this._pendingPin ? html`
        <div class="modal-backdrop" @click=${e => { if (e.target === e.currentTarget) this._closeModal(() => { this._pendingPin = null; }); }}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="pin-title" @submit=${e => {
            e.preventDefault();
            const p = this._pendingPin;
            const body = this._pendingPinBody.trim();
            const ch = this._pendingPinChannel;
            this._closeModal(() => { this._pendingPin = null; });
            this._postComment({ frameId: p.frameId, nodeId: p.nodeId, x: p.x, y: p.y, body, channelId: ch });
          }}>
            <h3 id="pin-title">${icon('pin', 18)}Add Canvas Pin</h3>
            <textarea rows="3" required placeholder="${mentionHint} adjust spacing on this hero card…" .value=${this._pendingPinBody} @input=${e => { this._pendingPinBody = e.target.value; }}></textarea>
            <select aria-label="Also post to channel" .value=${String(this._pendingPinChannel)} @change=${e => { this._pendingPinChannel = Number(e.target.value); }}>
              <option value="0">Save pin only</option>
              ${(this.channels || []).map(c => html`<option value=${c.id}>Also post to #${c.name}</option>`)}
            </select>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${() => this._closeModal(() => { this._pendingPin = null; })}>Cancel</button>
              <button type="submit" class="primary-btn">Post Pin</button>
            </div>
          </form>
        </div>
      ` : ''}

      ${this._compModal ? html`
        <div class="modal-backdrop" @click=${e => { if (e.target === e.currentTarget) this._closeModal(() => { this._compModal = null; }); }}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="comp-title" @submit=${e => { e.preventDefault(); this._submitCompModal(); }}>
            <h3 id="comp-title">${icon('component', 18)}${this._compModal.mode === 'from-node' ? 'Create Lit Component from Selection' : 'New Project Lit Component'}</h3>
            <input type="text" required placeholder="Component name (e.g. Status Summary Card)" .value=${this._compModal.name} @input=${e => {
              const name = e.target.value;
              this._compModal = { ...this._compModal, name, tag: slugifyTag(name) };
            }}>
            <input type="text" required placeholder="Custom tag (e.g. ui-status-summary-card)" .value=${this._compModal.tag} @input=${e => {
              this._compModal = { ...this._compModal, tag: e.target.value };
            }}>
            <input type="text" placeholder="Short description (optional)" .value=${this._compModal.description} @input=${e => {
              this._compModal = { ...this._compModal, description: e.target.value };
            }}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${() => this._closeModal(() => { this._compModal = null; })}>Cancel</button>
              <button type="submit" class="primary-btn">${this._compModal.mode === 'from-node' ? 'Create Component' : 'Create & Design'}</button>
            </div>
          </form>
        </div>
      ` : ''}

      ${this._blockModal ? html`
        <div class="modal-backdrop" @click=${e => { if (e.target === e.currentTarget) this._closeModal(() => { this._blockModal = null; }); }}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="block-title" @submit=${e => { e.preventDefault(); this._submitBlockModal(); }}>
            <h3 id="block-title">${icon('block', 18)}${this._blockModal.mode === 'from-node' ? 'Save Selection as Shared Block' : 'New Shared Workspace Block'}</h3>
            <input type="text" required placeholder="Block name (e.g. Alert Banner)" .value=${this._blockModal.name} @input=${e => {
              this._blockModal = { ...this._blockModal, name: e.target.value };
            }}>
            <input type="text" required placeholder="Category (Layout, Content, Controls, Custom…)" .value=${this._blockModal.group} @input=${e => {
              this._blockModal = { ...this._blockModal, group: e.target.value };
            }}>
            <input type="text" placeholder="Short description (optional)" .value=${this._blockModal.description} @input=${e => {
              this._blockModal = { ...this._blockModal, description: e.target.value };
            }}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${() => this._closeModal(() => { this._blockModal = null; })}>Cancel</button>
              <button type="submit" class="primary-btn">${this._blockModal.mode === 'from-node' ? 'Save Block' : 'Create & Edit'}</button>
            </div>
          </form>
        </div>
      ` : ''}
    `;
  }
}

customElements.define('factory-design-studio', FactoryDesignStudio);
