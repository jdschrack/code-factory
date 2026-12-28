import { LitElement, html, css } from 'lit';
import { FRAME_PRESETS, UI_CLASSES, UI_COLOR_GROUPS, allFrames, findFrame, findNode, formatAuditRule } from './model.js';
import { studioApi } from './api.js';
import { icon } from './icons.js';

const SPACE_STEPS = [
  { label: '0', val: '0' },
  { label: '4', val: 'var(--ui-space-1)' },
  { label: '8', val: 'var(--ui-space-2)' },
  { label: '12', val: 'var(--ui-space-3)' },
  { label: '16', val: 'var(--ui-space-4)' },
  { label: '24', val: 'var(--ui-space-6)' },
];

const RADIUS_STEPS = [
  { label: '0', val: '0' },
  { label: 'Sm', val: 'var(--ui-radius-sm)' },
  { label: 'Md', val: 'var(--ui-radius-md)' },
  { label: 'Lg', val: 'var(--ui-radius-lg)' },
  { label: 'Pill', val: '999px' },
];

const FONT_SIZES = [
  { label: 'XS', val: '0.75rem' },
  { label: 'SM', val: '0.875rem' },
  { label: 'Base', val: '1rem' },
  { label: 'LG', val: '1.125rem' },
  { label: 'XL', val: '1.375rem' },
  { label: '2XL', val: '1.75rem' },
];

const TONES = [
  { id: '', label: 'Neutral', dot: 'var(--rule-strong, #8f8e88)' },
  { id: 'accent', label: 'Accent', dot: 'var(--accent, #f0500f)' },
  { id: 'info', label: 'Info', dot: 'var(--info, #2456c9)' },
  { id: 'ok', label: 'Success', dot: 'var(--ok, #17693f)' },
  { id: 'warn', label: 'Warning', dot: 'var(--warn, #8a5a00)' },
  { id: 'bad', label: 'Danger', dot: 'var(--bad, #b3261e)' },
];

const INSPECTOR_TABS = [
  { id: 'design', label: 'Design' },
  { id: 'prototype', label: 'Prototype' },
  { id: 'code', label: 'Lit / CSS' },
  { id: 'collab', label: 'Collab' },
];

const TEXT_CAPABLE_KINDS = new Set(['heading', 'text', 'badge', 'button', 'link', 'input', 'textarea', 'metric']);
const SWATCH_GROUP_NAMES = Object.keys(UI_COLOR_GROUPS);

export class StudioInspector extends LitElement {
  static properties = {
    doc: { type: Object },
    realDoc: { type: Object },
    editingComponent: { type: Object },
    editingBlock: { type: Object },
    selectedFrameId: { type: String },
    selectedNodeId: { type: String },
    selectedPinId: { type: String },
    channels: { type: Array },
    mentionHint: { type: String },
    activeTab: { type: String }, // 'design' | 'prototype' | 'code' | 'collab'
    _codeSubtab: { state: true },
    _colorChannel: { state: true }, // 'background' | 'color' | 'border-color'
    _swatchGroup: { state: true },
    _exportData: { state: true },
    _exportErr: { state: true },
    _exportLoading: { state: true },
    _copied: { state: true },
    _audit: { state: true },
    _auditLoading: { state: true },
    _auditErr: { state: true },
    _newCssKey: { state: true },
    _newCssVal: { state: true },
    _newAttrKey: { state: true },
    _newAttrVal: { state: true },
    _newPropKey: { state: true },
    _newPropVal: { state: true },
    _pinBody: { state: true },
    _pinChannelId: { state: true },
    _replyDrafts: { state: true },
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
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      background: var(--_bg);
      border-left: 1px solid var(--_rule);
      color: var(--_ink);
      font-family: var(--_sans);
      font-size: 0.8125rem;
    }
    button, input, select, textarea { font: inherit; color: inherit; }
    button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, summary:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .tabs {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 3px;
      padding: 4px;
      background: var(--_sunken);
      border-bottom: 1px solid var(--_rule);
    }
    .tabs button {
      border: 0;
      background: transparent;
      min-height: 32px;
      padding: 4px;
      border-radius: var(--_radius-sm);
      cursor: pointer;
      font-weight: 600;
      font-size: 0.78rem;
      color: var(--_muted);
      white-space: nowrap;
    }
    .tabs button:hover {
      color: var(--_ink);
    }
    .tabs button[aria-selected="true"] {
      background: var(--_bg);
      color: var(--_ink);
      box-shadow: var(--_shadow-xs);
    }
    .scroll {
      flex: 1;
      min-height: 0;
      overflow: auto;
      padding: 12px 12px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--_rule);
    }
    .group:last-child { border-bottom: 0; }
    .blueprint {
      background: var(--_info-tint);
      border: 1px solid var(--_info);
      border-radius: var(--_radius);
      padding: 10px;
    }
    .group-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-family: var(--_sans);
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--_ink);
    }
    .group-sub {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--_muted);
      display: flex;
      justify-content: space-between;
    }
    .id-badge {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 500;
      color: var(--_muted);
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      border-radius: var(--_radius-sm);
      padding: 1px 6px;
      max-width: 150px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .finding-target {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--_ink);
    }
    label.field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--_muted);
    }
    input[type="text"], input[type="number"], select, textarea {
      box-sizing: border-box;
      width: 100%;
      min-height: 34px;
      padding: 6px 8px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: var(--_ground);
      color: var(--_ink);
      font-size: 0.8125rem;
    }
    .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .seg {
      display: flex;
      background: var(--_sunken);
      padding: 2px;
      border-radius: var(--_radius);
      gap: 2px;
    }
    .seg button {
      flex: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 32px;
      border: 0;
      background: transparent;
      padding: 4px 6px;
      border-radius: var(--_radius);
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      color: var(--_muted);
      white-space: nowrap;
    }
    .seg button:hover { color: var(--_ink); }
    .seg button[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_ink);
      border: 1px solid var(--_rule-strong);
    }
    .chips { display: flex; flex-wrap: wrap; gap: 5px; }
    .chip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      min-width: 34px;
      min-height: 32px;
      box-sizing: border-box;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      padding: 4px 9px;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: none;
      letter-spacing: 0;
      cursor: pointer;
    }
    .chip:hover { background: var(--_sunken); }
    .chip[aria-pressed="true"] {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-color: color-mix(in oklch, var(--_accent) 45%, transparent);
    }
    .chip i.dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      border: 1px solid var(--_rule-strong);
      display: inline-block;
    }
    .swatches { display: grid; grid-template-columns: repeat(2, 1fr); gap: 5px; }
    .swatch {
      display: flex;
      align-items: center;
      gap: 6px;
      min-height: 34px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      padding: 4px 8px;
      font-size: 0.75rem;
      background: var(--_bg);
      color: var(--_ink);
      cursor: pointer;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .swatch:hover { border-color: var(--_accent); }
    .swatch[aria-pressed="true"] {
      border-color: var(--_accent);
      background: var(--_info-tint);
      font-weight: 700;
    }
    .swatch i {
      flex: none;
      width: 14px;
      height: 14px;
      border-radius: var(--_radius);
      border: 1px solid var(--_rule-strong);
      display: inline-block;
    }
    .color-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .color-row input[type="color"] {
      flex: none;
      width: 40px;
      min-height: 34px;
      padding: 2px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: transparent;
      cursor: pointer;
    }
    details.advanced {
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      padding: 8px 10px;
    }
    details.advanced summary {
      cursor: pointer;
      min-height: 32px;
      display: flex;
      align-items: center;
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--_muted);
    }
    .adv-body {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 8px;
    }
    .kv-row {
      display: grid;
      grid-template-columns: 1fr 1fr auto;
      gap: 4px;
      align-items: center;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 34px;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      padding: 6px 12px;
      cursor: pointer;
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .btn:hover:not(:disabled) { background: var(--_sunken); }
    .btn--primary {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: var(--_ink);
    }
    .btn--primary:hover:not(:disabled) { background: var(--_ink); color: var(--_ground); }
    .btn--danger {
      color: var(--_bad);
      border-color: var(--_bad);
    }
    .btn--danger:hover:not(:disabled) { background: var(--_bad-tint); }
    .code-box {
      position: relative;
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      background: var(--_sunken);
      overflow: hidden;
    }
    .code-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 8px;
      border-bottom: 1px solid var(--_rule);
      font-size: 0.75rem;
      font-weight: 700;
    }
    pre.code {
      margin: 0;
      padding: 10px;
      max-height: 360px;
      overflow: auto;
      font-family: var(--_mono);
      font-size: 0.75rem;
      line-height: 1.5;
      white-space: pre;
    }
    .error-card {
      border: 1px solid var(--_bad);
      background: var(--_bad-tint);
      color: var(--_bad);
      border-radius: var(--_radius);
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 0.8125rem;
    }
    .pin-card {
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .pin-card[data-active="true"] {
      border-color: var(--_accent);
      background: var(--_info-tint);
    }
    .pin-meta {
      font-size: 0.75rem;
      color: var(--_muted);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .reply {
      padding: 6px 8px;
      border-radius: var(--_radius);
      background: var(--_sunken);
      font-size: 0.75rem;
    }
    .finding {
      width: 100%;
      text-align: left;
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      padding: 8px 10px;
      background: var(--_bg);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .finding:hover { background: var(--_sunken); }
    .finding-head {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.75rem;
    }
    .sev-badge {
      padding: 2px 6px;
      border-radius: var(--_radius);
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 700;
      background: var(--_info-tint);
      color: var(--_info);
    }
    .sev-badge[data-sev="error"] {
      background: var(--_bad-tint);
      color: var(--_bad);
    }
    .sev-badge[data-sev="warning"] {
      background: var(--_warn-tint);
      color: var(--_warn);
    }
    .empty-box {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 4px 0;
    }
    .muted { color: var(--_muted); font-size: 0.75rem; margin: 0; line-height: 1.45; }
    @media (max-width: 63.99em) {
      .tabs button, input[type="text"], input[type="number"], select, textarea, .seg button, .chip, .swatch, .btn, details.advanced summary, .color-row input[type="color"] {
        min-height: 44px;
      }
      .chip { min-width: 44px; }
      .color-row input[type="color"] { width: 44px; }
    }
  `;

  constructor() {
    super();
    this.activeTab = 'design';
    this.mentionHint = '@agent';
    this._codeSubtab = 'lit';
    this._colorChannel = 'background';
    this._swatchGroup = SWATCH_GROUP_NAMES[0];
    this._exportData = null;
    this._exportErr = '';
    this._exportLoading = false;
    this._copied = '';
    this._audit = null;
    this._auditLoading = false;
    this._auditErr = '';
    this._newCssKey = '';
    this._newCssVal = '';
    this._newAttrKey = '';
    this._newAttrVal = '';
    this._newPropKey = '';
    this._newPropVal = '';
    this._pinBody = '';
    this._pinChannelId = 0;
    this._replyDrafts = {};
    this._lastExportKey = '';
  }

  _emit(name, detail = {}) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  _onTabKeydown(e) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const idx = INSPECTOR_TABS.findIndex(t => t.id === this.activeTab);
    const next = INSPECTOR_TABS[(idx + step + INSPECTOR_TABS.length) % INSPECTOR_TABS.length];
    this._emit('inspector-tab', { tab: next.id });
    this.updateComplete.then(() => {
      this.renderRoot.querySelector(`#inspector-tab-${next.id}`)?.focus();
    });
  }

  updated(changed) {
    if (this.activeTab === 'code' && (changed.has('activeTab') || changed.has('doc') || changed.has('editingComponent') || changed.has('selectedFrameId') || changed.has('selectedNodeId'))) {
      this._loadExport();
    }
    if (changed.has('channels') && !this._pinChannelId && this.channels?.length) {
      this._pinChannelId = this.channels[0].id;
    }
  }

  async _loadExport(force = false) {
    if (!this.doc?.id) return;
    const target = this.editingComponent
      ? this.editingComponent.id
      : (this.selectedNodeId || this.selectedFrameId || '');
    const key = `${this.doc.id}:${this.doc.version}:${target}`;
    if (!force && key === this._lastExportKey && this._exportData) return;
    this._lastExportKey = key;
    this._exportLoading = true;
    this._exportErr = '';
    try {
      this._exportData = await studioApi.exportCode(this.doc.id, target);
    } catch (err) {
      this._exportErr = `Could not generate code: ${err.message}. Verify the server is running and try again.`;
      this._exportData = null;
    } finally {
      this._exportLoading = false;
    }
  }

  async _runAudit() {
    if (!this.doc?.id) return;
    this._auditLoading = true;
    this._auditErr = '';
    try {
      this._audit = await studioApi.auditDoc(this.doc.id, '');
    } catch (err) {
      this._auditErr = `Audit failed: ${err.message}. Check your connection and retry.`;
    } finally {
      this._auditLoading = false;
    }
  }

  async _copy(label, text) {
    try {
      await navigator.clipboard.writeText(text || '');
      this._copied = label;
      setTimeout(() => { if (this._copied === label) this._copied = ''; }, 1600);
    } catch {
      this._emit('studio-toast', { message: 'Could not copy to clipboard. Check browser clipboard permissions.', error: true });
    }
  }

  _applyStyles(nodeId, map) {
    for (const [prop, value] of Object.entries(map)) {
      this._emit('patch-node-style', { nodeId, prop, value });
    }
  }

  _submitReply(commentId) {
    const txt = (this._replyDrafts[commentId] || '').trim();
    if (!txt) return;
    this._emit('reply-comment', { commentId, body: txt });
    this._replyDrafts = { ...this._replyDrafts, [commentId]: '' };
  }

  _setVariant(node, kind, variant) {
    const cur = new Set(node.classes || []);
    if (kind === 'button') {
      for (const c of ['ui-btn', 'ui-btn--utility', 'ui-btn--danger', 'ui-btn--sm']) cur.delete(c);
      cur.add('ui-btn');
      if (variant === 'utility') cur.add('ui-btn--utility');
      if (variant === 'danger') cur.add('ui-btn--danger');
      if (variant === 'small') cur.add('ui-btn--sm');
    } else if (kind === 'surface') {
      for (const c of ['ui-card', 'ui-card--hero', 'ui-card--tint', 'ui-banner']) cur.delete(c);
      if (variant === 'card') cur.add('ui-card');
      if (variant === 'hero') { cur.add('ui-card'); cur.add('ui-card--hero'); }
      if (variant === 'tint') { cur.add('ui-card'); cur.add('ui-card--tint'); }
      if (variant === 'banner') cur.add('ui-banner');
    }
    this._emit('patch-node', { nodeId: node.id, patch: { classes: [...cur] } });
  }

  _renderComponentBlueprintSection() {
    const c = this.editingComponent;
    if (!c) return '';
    const propEntries = Object.entries(c.props || {});
    return html`
      <div class="group blueprint">
        <div class="group-title">
          <span>${icon('component', 15)} Lit Component Blueprint</span>
        </div>
        <div class="row2">
          <label class="field">Name
            <input type="text" .value=${c.name || ''} @change=${e => this._emit('patch-component', { componentId: c.id, patch: { name: e.target.value } })}>
          </label>
          <label class="field">Custom Tag
            <input type="text" .value=${c.tag || ''} placeholder="ui-my-widget" @change=${e => this._emit('patch-component', { componentId: c.id, patch: { tag: e.target.value } })}>
          </label>
        </div>
        <label class="field">Description
          <input type="text" .value=${c.description || ''} placeholder="What this Lit component does…" @change=${e => this._emit('patch-component', { componentId: c.id, patch: { description: e.target.value } })}>
        </label>
        <div class="group-sub"><span>Reactive Props (static properties)</span></div>
        ${propEntries.map(([k, v]) => html`
          <div class="kv-row">
            <input type="text" aria-label="Property name" .value=${k} readonly>
            <input type="text" aria-label="Default value for ${k}" .value=${v} @change=${e => this._emit('patch-component-prop', { componentId: c.id, prop: k, value: e.target.value })}>
            <button type="button" class="btn" aria-label="Remove prop ${k}" @click=${() => this._emit('patch-component-prop', { componentId: c.id, prop: k, value: null })}>${icon('close', 14)}</button>
          </div>
        `)}
        <div class="kv-row">
          <input type="text" aria-label="New property name" placeholder="propName" .value=${this._newPropKey} @input=${e => { this._newPropKey = e.target.value; }}>
          <input type="text" aria-label="New property default" placeholder="default" .value=${this._newPropVal} @input=${e => { this._newPropVal = e.target.value; }}>
          <button type="button" class="btn" aria-label="Add property" @click=${() => {
            if (!this._newPropKey.trim()) return;
            this._emit('patch-component-prop', { componentId: c.id, prop: this._newPropKey.trim(), value: this._newPropVal });
            this._newPropKey = '';
            this._newPropVal = '';
          }}>${icon('plus', 14)}</button>
        </div>
      </div>
    `;
  }

  _renderBlockBlueprintSection() {
    const b = this.editingBlock;
    if (!b) return '';
    return html`
      <div class="group blueprint">
        <div class="group-title">
          <span>${icon('block', 15)} Shared Workspace Block</span>
        </div>
        <div class="row2">
          <label class="field">Block Name
            <input type="text" .value=${b.name || ''} @change=${e => this._emit('patch-block', { blockId: b.id, patch: { name: e.target.value } })}>
          </label>
          <label class="field">Category Group
            <input type="text" .value=${b.group || ''} placeholder="Layout / Content / Controls" @change=${e => this._emit('patch-block', { blockId: b.id, patch: { group: e.target.value } })}>
          </label>
        </div>
        <label class="field">Description
          <input type="text" .value=${b.description || ''} placeholder="Short description…" @change=${e => this._emit('patch-block', { blockId: b.id, patch: { description: e.target.value } })}>
        </label>
      </div>
    `;
  }

  _renderDesignTab() {
    const nodeHit = this.selectedNodeId ? findNode(this.doc, this.selectedNodeId) : null;
    const frameHit = this.selectedFrameId ? findFrame(this.doc, this.selectedFrameId) : null;
    const blueprintHeader = this.editingComponent
      ? this._renderComponentBlueprintSection()
      : this._renderBlockBlueprintSection();

    if (nodeHit) {
      const n = nodeHit.node;
      const st = n.style || {};
      const classes = new Set(n.classes || []);
      const styleEntries = Object.entries(st);
      const attrEntries = Object.entries(n.attrs || {});
      const tone = n.attrs?.['data-tone'] || '';
      const linkedComp = (this.realDoc || this.doc)?.components?.find(c => c.id === n.attrs?.['data-component-id'] || (n.kind === 'lit-component' && c.tag === n.tag));
      const isButton = n.tag === 'button' || n.kind === 'button';
      const isContainer = ['container', 'stack', 'row', 'grid', 'card', 'hero', 'topbar', 'tabbar', 'metric', 'lit-component'].includes(n.kind) || (n.children?.length > 0);
      const showTypography = TEXT_CAPABLE_KINDS.has(n.kind) || (!n.children?.length && !['divider', 'ellipse'].includes(n.kind));
      const layoutMode = st.display === 'grid' ? 'grid'
        : st.display === 'flex' && st['flex-direction'] === 'row' ? 'row'
        : st.display === 'flex' ? 'stack' : 'auto';
      const curColorVal = st[this._colorChannel] || '';
      const activeSwatches = UI_COLOR_GROUPS[this._swatchGroup] || UI_COLOR_GROUPS.Surfaces;

      return html`
        ${blueprintHeader}
        <div class="group">
          <div class="group-title">
            <span>${n.name}</span>
            ${!this.editingComponent && !this.editingBlock ? (linkedComp ? html`
              <button type="button" class="chip" @click=${() => this._emit('edit-component', { componentId: linkedComp.id })}>${icon('component', 14)} Edit Component</button>
            ` : html`
              <button type="button" class="chip" @click=${() => this._emit('open-make-component', { nodeId: n.id })}>${icon('component', 14)} Make Component</button>
            `) : ''}
          </div>
          <label class="field">Name
            <input type="text" .value=${n.name || ''} @input=${e => this._emit('patch-node', { nodeId: n.id, patch: { name: e.target.value }, coalesceKey: `node-name:${n.id}` })}>
          </label>
          ${!n.children?.length && !['divider', 'ellipse', 'input'].includes(n.kind) ? html`
            <label class="field">Text
              <textarea rows="2" placeholder="Double-click on canvas or edit here…" .value=${n.text || ''} @input=${e => this._emit('patch-node', { nodeId: n.id, patch: { text: e.target.value }, coalesceKey: `node-text:${n.id}` })}></textarea>
            </label>
          ` : ''}
        </div>

        ${isButton ? html`
          <div class="group">
            <div class="group-title">Button Style</div>
            <div class="seg">
              <button type="button" aria-pressed=${classes.has('ui-btn') && !classes.has('ui-btn--utility') && !classes.has('ui-btn--danger')} @click=${() => this._setVariant(n, 'button', 'primary')}>Primary</button>
              <button type="button" aria-pressed=${classes.has('ui-btn--utility')} @click=${() => this._setVariant(n, 'button', 'utility')}>Utility</button>
              <button type="button" aria-pressed=${classes.has('ui-btn--danger')} @click=${() => this._setVariant(n, 'button', 'danger')}>Danger</button>
            </div>
          </div>
        ` : isContainer ? html`
          <div class="group">
            <div class="group-title">Surface Style</div>
            <div class="seg">
              <button type="button" aria-pressed=${!classes.has('ui-card') && !classes.has('ui-banner')} @click=${() => this._setVariant(n, 'surface', 'plain')}>Plain</button>
              <button type="button" aria-pressed=${classes.has('ui-card') && !classes.has('ui-card--hero') && !classes.has('ui-card--tint')} @click=${() => this._setVariant(n, 'surface', 'card')}>Card</button>
              <button type="button" aria-pressed=${classes.has('ui-card--hero')} @click=${() => this._setVariant(n, 'surface', 'hero')}>Hero</button>
              <button type="button" aria-pressed=${classes.has('ui-card--tint')} @click=${() => this._setVariant(n, 'surface', 'tint')}>Tint</button>
            </div>
          </div>
        ` : ''}

        <div class="group">
          <div class="group-title">Semantic Tone</div>
          <div class="chips">
            ${TONES.map(t => html`
              <button
                type="button"
                class="chip"
                aria-pressed=${tone === t.id}
                @click=${() => this._emit('patch-node-attr', { nodeId: n.id, attr: 'data-tone', value: t.id || null })}
              ><i class="dot" style="background:${t.dot}"></i>${t.label}</button>
            `)}
          </div>
        </div>

        ${isContainer ? html`
          <div class="group">
            <div class="group-title">Layout & Spacing</div>
            <div class="seg" aria-label="Layout direction">
              <button type="button" aria-pressed=${layoutMode === 'stack'} @click=${() => this._applyStyles(n.id, { display: 'flex', 'flex-direction': 'column', 'grid-template-columns': '' })}>${icon('stack', 14)} Stack</button>
              <button type="button" aria-pressed=${layoutMode === 'row'} @click=${() => this._applyStyles(n.id, { display: 'flex', 'flex-direction': 'row', 'align-items': 'center', 'grid-template-columns': '' })}>${icon('row', 14)} Row</button>
              <button type="button" aria-pressed=${layoutMode === 'grid'} @click=${() => this._applyStyles(n.id, { display: 'grid', 'grid-template-columns': '1fr 1fr', 'flex-direction': '' })}>${icon('grid', 14)} Grid</button>
            </div>
            <div class="seg" aria-label="Alignment">
              <button type="button" aria-pressed=${st['justify-content'] === 'flex-start'} @click=${() => this._applyStyles(n.id, { 'justify-content': 'flex-start' })}>Start</button>
              <button type="button" aria-pressed=${st['justify-content'] === 'center'} @click=${() => this._applyStyles(n.id, { 'justify-content': 'center' })}>Center</button>
              <button type="button" aria-pressed=${st['justify-content'] === 'flex-end'} @click=${() => this._applyStyles(n.id, { 'justify-content': 'flex-end' })}>End</button>
              <button type="button" aria-pressed=${st['justify-content'] === 'space-between'} @click=${() => this._applyStyles(n.id, { 'justify-content': 'space-between' })}>Space</button>
            </div>
            <div class="group-sub"><span>Gap</span><span>${st.gap || 'auto'}</span></div>
            <div class="chips">
              ${SPACE_STEPS.map(s => html`
                <button type="button" class="chip" aria-pressed=${st.gap === s.val} @click=${() => this._applyStyles(n.id, { gap: s.val })}>${s.label}</button>
              `)}
            </div>
            <div class="group-sub"><span>Padding</span><span>${st.padding || 'auto'}</span></div>
            <div class="chips">
              ${SPACE_STEPS.map(s => html`
                <button type="button" class="chip" aria-pressed=${st.padding === s.val} @click=${() => this._applyStyles(n.id, { padding: s.val })}>${s.label}</button>
              `)}
            </div>
          </div>
        ` : ''}

        <div class="group">
          <div class="group-title">Size & Corners</div>
          <div class="chips">
            <button type="button" class="chip" aria-pressed=${!st.width && !st.flex} @click=${() => this._applyStyles(n.id, { width: '', flex: '' })}>Fit content</button>
            <button type="button" class="chip" aria-pressed=${st.width === '100%'} @click=${() => this._applyStyles(n.id, { width: '100%', flex: '' })}>Full width</button>
            <button type="button" class="chip" aria-pressed=${st.flex === '1'} @click=${() => this._applyStyles(n.id, { flex: '1', width: '' })}>Grow</button>
            <button type="button" class="chip" aria-pressed=${st['min-height'] === '44px'} @click=${() => this._applyStyles(n.id, { 'min-height': '44px' })}>44px Touch</button>
          </div>
          <div class="row2">
            <label class="field">Width
              <input type="text" placeholder="auto" .value=${st.width || ''} @change=${e => this._applyStyles(n.id, { width: e.target.value.trim() })}>
            </label>
            <label class="field">Min height
              <input type="text" placeholder="auto" .value=${st['min-height'] || ''} @change=${e => this._applyStyles(n.id, { 'min-height': e.target.value.trim() })}>
            </label>
          </div>
          <div class="chips">
            ${RADIUS_STEPS.map(r => html`
              <button type="button" class="chip" aria-pressed=${st['border-radius'] === r.val} @click=${() => this._applyStyles(n.id, { 'border-radius': r.val })}>Corner: ${r.label}</button>
            `)}
          </div>
        </div>

        ${showTypography ? html`
          <div class="group">
            <div class="group-title">Typography</div>
            <div class="chips">
              ${FONT_SIZES.map(fs => html`
                <button type="button" class="chip" aria-pressed=${st['font-size'] === fs.val} @click=${() => this._applyStyles(n.id, { 'font-size': fs.val })}>${fs.label}</button>
              `)}
            </div>
            <div class="seg" aria-label="Font weight">
              <button type="button" aria-pressed=${st['font-weight'] === '400'} @click=${() => this._applyStyles(n.id, { 'font-weight': '400' })}>Regular</button>
              <button type="button" aria-pressed=${st['font-weight'] === '600'} @click=${() => this._applyStyles(n.id, { 'font-weight': '600' })}>Semi</button>
              <button type="button" aria-pressed=${st['font-weight'] === '700'} @click=${() => this._applyStyles(n.id, { 'font-weight': '700' })}>Bold</button>
            </div>
            <div class="seg" aria-label="Text align">
              <button type="button" aria-pressed=${st['text-align'] === 'left'} @click=${() => this._applyStyles(n.id, { 'text-align': 'left' })}>Left</button>
              <button type="button" aria-pressed=${st['text-align'] === 'center'} @click=${() => this._applyStyles(n.id, { 'text-align': 'center' })}>Center</button>
              <button type="button" aria-pressed=${st['text-align'] === 'right'} @click=${() => this._applyStyles(n.id, { 'text-align': 'right' })}>Right</button>
            </div>
          </div>
        ` : ''}

        <div class="group">
          <div class="group-title">
            <span>Colors (Design Tokens)</span>
            ${curColorVal ? html`<button type="button" class="chip" @click=${() => this._applyStyles(n.id, { [this._colorChannel]: '' })}>Reset</button>` : ''}
          </div>
          <div class="seg" aria-label="Color property">
            <button type="button" aria-pressed=${this._colorChannel === 'background'} @click=${() => { this._colorChannel = 'background'; }}>Fill</button>
            <button type="button" aria-pressed=${this._colorChannel === 'color'} @click=${() => { this._colorChannel = 'color'; }}>Text</button>
            <button type="button" aria-pressed=${this._colorChannel === 'border-color'} @click=${() => { this._colorChannel = 'border-color'; }}>Border</button>
          </div>
          <div class="seg" aria-label="Token group">
            ${SWATCH_GROUP_NAMES.map(g => html`
              <button type="button" aria-pressed=${this._swatchGroup === g} @click=${() => { this._swatchGroup = g; }}>${g}</button>
            `)}
          </div>
          <div class="swatches">
            ${activeSwatches.map(sw => html`
              <button
                type="button"
                class="swatch"
                aria-pressed=${curColorVal === sw.token}
                title=${sw.token}
                @click=${() => {
                  const patch = { [this._colorChannel]: sw.token };
                  if (this._colorChannel === 'border-color' && !st.border) patch.border = `1px solid ${sw.token}`;
                  this._applyStyles(n.id, patch);
                }}
              ><i style="background:${sw.token}"></i>${sw.label}</button>
            `)}
          </div>
        </div>

        <details class="advanced">
          <summary>Advanced: Custom Color, Lit Tag, Classes & CSS</summary>
          <div class="adv-body">
            <p class="muted">Prefer design tokens above so light, dark, and high-contrast themes switch cleanly.</p>
            <div class="color-row">
              <input type="color" aria-label="Custom color picker" .value=${curColorVal.startsWith('#') ? curColorVal : '#2456c9'} @change=${e => {
                const patch = { [this._colorChannel]: e.target.value };
                if (this._colorChannel === 'border-color' && !st.border) patch.border = `1px solid ${e.target.value}`;
                this._applyStyles(n.id, patch);
              }}>
              <input type="text" aria-label="Raw color token or hex" placeholder="var(--ui-...)" .value=${curColorVal} @change=${e => this._applyStyles(n.id, { [this._colorChannel]: e.target.value.trim() })}>
            </div>
            <div class="row2">
              <label class="field">Element type
                <input type="text" .value=${n.kind || ''} @change=${e => this._emit('patch-node', { nodeId: n.id, patch: { kind: e.target.value } })}>
              </label>
              <label class="field">HTML / Lit Tag
                <input type="text" .value=${n.tag || ''} placeholder="div or ui-card" @change=${e => this._emit('patch-node', { nodeId: n.id, patch: { tag: e.target.value } })}>
              </label>
            </div>
            <div class="chips">
              ${UI_CLASSES.map(cls => html`
                <button
                  type="button"
                  class="chip"
                  aria-pressed=${classes.has(cls)}
                  @click=${() => {
                    const next = new Set(classes);
                    if (next.has(cls)) next.delete(cls); else next.add(cls);
                    this._emit('patch-node', { nodeId: n.id, patch: { classes: [...next] } });
                  }}
                >.${cls}</button>
              `)}
            </div>
            <div class="group-sub">Raw CSS</div>
            ${styleEntries.map(([k, v]) => html`
              <div class="kv-row">
                <input type="text" aria-label="CSS property" .value=${k} readonly>
                <input type="text" aria-label="Value for ${k}" .value=${v} @change=${e => this._emit('patch-node-style', { nodeId: n.id, prop: k, value: e.target.value })}>
                <button type="button" class="btn" aria-label="Remove ${k}" @click=${() => this._emit('patch-node-style', { nodeId: n.id, prop: k, value: '' })}>${icon('close', 14)}</button>
              </div>
            `)}
            <div class="kv-row">
              <input type="text" aria-label="New CSS property" placeholder="property" .value=${this._newCssKey} @input=${e => { this._newCssKey = e.target.value; }}>
              <input type="text" aria-label="New CSS value" placeholder="value" .value=${this._newCssVal} @input=${e => { this._newCssVal = e.target.value; }}>
              <button type="button" class="btn" aria-label="Add CSS property" @click=${() => {
                if (!this._newCssKey.trim()) return;
                this._emit('patch-node-style', { nodeId: n.id, prop: this._newCssKey.trim(), value: this._newCssVal.trim() });
                this._newCssKey = '';
                this._newCssVal = '';
              }}>${icon('plus', 14)}</button>
            </div>
            <div class="group-sub">Attributes & Lit Props</div>
            ${attrEntries.map(([k, v]) => html`
              <div class="kv-row">
                <input type="text" aria-label="Attribute name" .value=${k} readonly>
                <input type="text" aria-label="Value for ${k}" .value=${v} @change=${e => this._emit('patch-node-attr', { nodeId: n.id, attr: k, value: e.target.value })}>
                <button type="button" class="btn" aria-label="Remove ${k}" @click=${() => this._emit('patch-node-attr', { nodeId: n.id, attr: k, value: null })}>${icon('close', 14)}</button>
              </div>
            `)}
            <div class="kv-row">
              <input type="text" aria-label="New attribute name" placeholder="attr" .value=${this._newAttrKey} @input=${e => { this._newAttrKey = e.target.value; }}>
              <input type="text" aria-label="New attribute value" placeholder="value" .value=${this._newAttrVal} @input=${e => { this._newAttrVal = e.target.value; }}>
              <button type="button" class="btn" aria-label="Add attribute" @click=${() => {
                if (!this._newAttrKey.trim()) return;
                this._emit('patch-node-attr', { nodeId: n.id, attr: this._newAttrKey.trim(), value: this._newAttrVal });
                this._newAttrKey = '';
                this._newAttrVal = '';
              }}>${icon('plus', 14)}</button>
            </div>
          </div>
        </details>

        <div class="row2">
          <button type="button" class="btn" @click=${() => this._emit('duplicate-node', { nodeId: n.id })}>${icon('duplicate', 15)} Duplicate</button>
          <button type="button" class="btn btn--danger" @click=${() => this._emit('delete-node', { nodeId: n.id })}>${icon('trash', 15)} Delete</button>
        </div>
      `;
    }

    if (frameHit) {
      const f = frameHit.frame;
      return html`
        ${blueprintHeader}
        <div class="group">
          <div class="group-title">
            <span>Frame</span>
            <span class="id-badge" title="Frame ID: ${f.id}">${f.id}</span>
          </div>
          <label class="field">Frame name
            <input type="text" .value=${f.name || ''} @input=${e => this._emit('patch-frame', { frameId: f.id, patch: { name: e.target.value }, coalesceKey: `frame-name:${f.id}` })}>
          </label>
          <div class="row2">
            <label class="field">Width (px)
              <input type="number" min="200" .value=${String(Math.round(f.width))} @change=${e => this._emit('patch-frame', { frameId: f.id, patch: { width: Number(e.target.value) || 390 } })}>
            </label>
            <label class="field">Height (px)
              <input type="number" min="200" .value=${String(Math.round(f.height))} @change=${e => this._emit('patch-frame', { frameId: f.id, patch: { height: Number(e.target.value) || 780 } })}>
            </label>
          </div>
          <div class="chips">
            ${FRAME_PRESETS.map(p => html`
              <button type="button" class="chip" aria-pressed=${Math.round(f.width) === p.width} @click=${() => this._emit('patch-frame', { frameId: f.id, patch: { width: p.width, height: p.height } })}>${p.width}px</button>
            `)}
          </div>
        </div>

        <div class="group">
          <div class="group-title">Theme & Surface</div>
          <div class="seg">
            ${['light', 'dark', 'hc'].map(t => html`
              <button type="button" aria-pressed=${f.theme === t} @click=${() => this._emit('set-frame-theme', { frameId: f.id, theme: t })}>
                ${t === 'hc' ? 'High contrast' : t[0].toUpperCase() + t.slice(1)}
              </button>
            `)}
          </div>
          <div class="group-sub"><span>Gap</span></div>
          <div class="chips">
            ${SPACE_STEPS.map(s => html`
              <button type="button" class="chip" aria-pressed=${f.style?.gap === s.val} @click=${() => this._emit('patch-frame-style', { frameId: f.id, prop: 'gap', value: s.val })}>${s.label}</button>
            `)}
          </div>
          <div class="group-sub"><span>Padding</span></div>
          <div class="chips">
            ${SPACE_STEPS.map(s => html`
              <button type="button" class="chip" aria-pressed=${f.style?.padding === s.val} @click=${() => this._emit('patch-frame-style', { frameId: f.id, prop: 'padding', value: s.val })}>${s.label}</button>
            `)}
          </div>
        </div>

        <div class="row2">
          <button type="button" class="btn" @click=${() => this._emit('duplicate-frame', { frameId: f.id })}>${icon('duplicate', 15)} Duplicate</button>
          <button type="button" class="btn btn--danger" @click=${() => this._emit('delete-frame', { frameId: f.id })}>${icon('trash', 15)} Delete</button>
        </div>
      `;
    }

    return html`
      <div class="empty-box">
        <p class="muted">Click any element on a frame to edit it, double-click text to type inline, or drag items from the <strong>Blocks</strong> and <strong>Components</strong> tabs on the left.</p>
        <div class="row2">
          <button type="button" class="btn" @click=${() => this._emit('open-blocks-tab')}>${icon('block', 15)} Open Blocks</button>
          <button type="button" class="btn" @click=${() => this._emit('open-components-tab')}>${icon('component', 15)} Components</button>
        </div>
      </div>
    `;
  }

  _renderPrototypeTab() {
    const frames = allFrames(this.doc);
    const nodeHit = this.selectedNodeId ? findNode(this.doc, this.selectedNodeId) : null;
    const inter = nodeHit?.node?.interaction || null;

    return html`
      <div class="group">
        <div class="group-title">Interactive Preview</div>
        <button type="button" class="btn btn--primary" @click=${() => this._emit('open-preview')}>${icon('play', 16)} Launch Prototype Preview</button>
      </div>

      ${!nodeHit ? html`<p class="muted">Click any button, card, or link on the canvas to wire a click transition to another frame.</p>` : html`
        <div class="group">
          <div class="group-title">On Click · ${nodeHit.node.name}</div>
          <label class="field">Action
            <select .value=${inter?.action || ''} @change=${e => {
              const action = e.target.value;
              if (!action) {
                this._emit('set-interaction', { nodeId: nodeHit.node.id, interaction: null });
              } else {
                const defaultTarget = frames.find(x => x.frame.id !== nodeHit.frame.id)?.frame.id || frames[0]?.frame.id || '';
                this._emit('set-interaction', {
                  nodeId: nodeHit.node.id,
                  interaction: {
                    trigger: 'click',
                    action,
                    target_frame_id: action === 'back' ? '' : (inter?.target_frame_id || defaultTarget),
                    transition: inter?.transition || 'fade',
                  },
                });
              }
            }}>
              <option value="">None</option>
              <option value="navigate">Navigate to frame</option>
              <option value="overlay">Open overlay frame</option>
              <option value="back">Navigate back</option>
            </select>
          </label>

          ${inter && inter.action !== 'back' ? html`
            <label class="field">Destination frame
              <select .value=${inter.target_frame_id || ''} @change=${e => {
                this._emit('set-interaction', {
                  nodeId: nodeHit.node.id,
                  interaction: { ...inter, target_frame_id: e.target.value },
                });
              }}>
                <option value="">Choose frame…</option>
                ${frames.map(({ page, frame }) => html`
                  <option value=${frame.id} ?selected=${inter.target_frame_id === frame.id}>${page.name} · ${frame.name}</option>
                `)}
              </select>
            </label>
            <label class="field">Transition
              <select .value=${inter.transition || 'fade'} @change=${e => {
                this._emit('set-interaction', {
                  nodeId: nodeHit.node.id,
                  interaction: { ...inter, transition: e.target.value },
                });
              }}>
                <option value="instant">Instant</option>
                <option value="fade">Fade</option>
                <option value="slide-left">Slide left</option>
              </select>
            </label>
          ` : ''}
        </div>
      `}
    `;
  }

  _renderCodeTab() {
    const exp = this._exportData;
    return html`
      <div class="chips">
        <button type="button" class="chip" aria-pressed=${this._codeSubtab === 'lit'} @click=${() => { this._codeSubtab = 'lit'; }}>Lit Component</button>
        <button type="button" class="chip" aria-pressed=${this._codeSubtab === 'html'} @click=${() => { this._codeSubtab = 'html'; }}>HTML + CSS</button>
        <button type="button" class="chip" @click=${() => this._loadExport(true)}>${icon('refresh', 14)} Refresh</button>
      </div>
      ${this._exportLoading ? html`<p class="muted" role="status">Generating Lit & CSS…</p>` : ''}
      ${this._exportErr ? html`
        <div class="error-card" role="alert">
          <span>${this._exportErr}</span>
          <button type="button" class="btn" @click=${() => this._loadExport(true)}>${icon('refresh', 14)} Retry</button>
        </div>
      ` : ''}
      ${!this._exportLoading && !this._exportErr && !exp ? html`<p class="muted">Select a frame or element to generate Lit and HTML/CSS code.</p>` : ''}
      ${!this._exportLoading && exp ? (this._codeSubtab === 'lit' ? html`
        <div class="code-box">
          <div class="code-head">
            <span>&lt;${exp.tag_name}&gt; (Lit 3)</span>
            <button type="button" class="btn" @click=${() => this._copy('lit', exp.lit)}>${this._copied === 'lit' ? 'Copied!' : 'Copy Lit'}</button>
          </div>
          <pre class="code">${exp.lit}</pre>
        </div>
      ` : html`
        <div class="code-box">
          <div class="code-head">
            <span>HTML</span>
            <button type="button" class="btn" @click=${() => this._copy('html', exp.html)}>${this._copied === 'html' ? 'Copied!' : 'Copy HTML'}</button>
          </div>
          <pre class="code">${exp.html}</pre>
        </div>
        <div class="code-box">
          <div class="code-head">
            <span>CSS</span>
            <button type="button" class="btn" @click=${() => this._copy('css', exp.css)}>${this._copied === 'css' ? 'Copied!' : 'Copy CSS'}</button>
          </div>
          <pre class="code">${exp.css}</pre>
        </div>
      `) : ''}
    `;
  }

  _renderCollabTab() {
    const comments = this.doc?.comments || [];
    const hint = this.mentionHint || '@agent';
    return html`
      <div class="group">
        <div class="group-title">Collaborate with Agents</div>
        <label class="field">New pin note (mention ${hint} to wake an agent)
          <textarea rows="2" placeholder="${hint} adjust spacing and contrast on this card..." .value=${this._pinBody} @input=${e => { this._pinBody = e.target.value; }}></textarea>
        </label>
        <div class="row2">
          <select aria-label="Target chat channel" .value=${String(this._pinChannelId || 0)} @change=${e => { this._pinChannelId = Number(e.target.value); }}>
            <option value="0">Pin only (no chat)</option>
            ${(this.channels || []).map(c => html`<option value=${c.id}>Post to #${c.name}</option>`)}
          </select>
          <button type="button" class="btn btn--primary" @click=${() => {
            if (!this._pinBody.trim()) return;
            this._emit('submit-comment', { body: this._pinBody.trim(), channelId: this._pinChannelId });
            this._pinBody = '';
          }}>Post Pin</button>
        </div>
      </div>

      <div class="group">
        <div class="group-title">Canvas Pins (${comments.filter(c => !c.resolved).length} open)</div>
        ${!comments.length ? html`<p class="muted">No pins yet. Select the Pin tool (P) in the toolbar or post one above.</p>` : ''}
        ${comments.map((c, i) => html`
          <div class="pin-card" data-active=${this.selectedPinId === c.id ? 'true' : 'false'}>
            <div class="pin-meta">
              <strong>#${i + 1} · ${c.author}</strong>
              <button type="button" class="chip" @click=${() => this._emit('resolve-comment', { commentId: c.id, resolved: !c.resolved })}>
                ${c.resolved ? 'Reopen' : 'Resolve'}
              </button>
            </div>
            <div>${c.body}</div>
            ${(c.replies || []).map(r => html`
              <div class="reply"><strong>${r.author}:</strong> ${r.body}</div>
            `)}
            <div class="kv-row" style="grid-template-columns: 1fr auto;">
              <input
                type="text"
                aria-label="Reply to pin ${i + 1}"
                placeholder="Reply…"
                .value=${this._replyDrafts[c.id] || ''}
                @input=${e => { this._replyDrafts = { ...this._replyDrafts, [c.id]: e.target.value }; }}
                @keydown=${e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this._submitReply(c.id);
                  }
                }}
              >
              <button type="button" class="btn" @click=${() => this._submitReply(c.id)}>Reply</button>
            </div>
          </div>
        `)}
      </div>

      <div class="group">
        <div class="group-title">Design Audit</div>
        <button type="button" class="btn" ?disabled=${this._auditLoading} @click=${this._runAudit}>
          ${this._auditLoading ? 'Running audit…' : 'Run Audit (Touch · A11y · Tokens)'}
        </button>
        ${this._auditErr ? html`
          <div class="error-card" role="alert">
            <span>${this._auditErr}</span>
            <button type="button" class="btn" @click=${this._runAudit}>${icon('refresh', 14)} Retry</button>
          </div>
        ` : ''}
        ${this._audit ? html`
          <p class="muted">${this._audit.errors} errors · ${this._audit.warnings} warnings · ${this._audit.infos} info</p>
          ${this._audit.findings.map(f => html`
            <button type="button" class="finding" @click=${() => this._emit('focus-target', { targetId: f.target_id })}>
              <span class="finding-head">
                <span class="sev-badge" data-sev=${f.severity}>${f.severity}</span>
                <strong>${formatAuditRule(f.rule)}</strong>
              </span>
              ${f.target_name ? html`<span class="finding-target">${f.target_name}</span>` : ''}
              <span class="muted">${f.message}</span>
            </button>
          `)}
        ` : ''}
      </div>
    `;
  }

  render() {
    return html`
      <div class="tabs" role="tablist" aria-label="Inspector tabs" @keydown=${this._onTabKeydown}>
        ${INSPECTOR_TABS.map(tab => {
          const active = this.activeTab === tab.id;
          return html`
            <button
              id="inspector-tab-${tab.id}"
              type="button"
              role="tab"
              aria-selected=${active ? 'true' : 'false'}
              tabindex=${active ? '0' : '-1'}
              @click=${() => this._emit('inspector-tab', { tab: tab.id })}
            >${tab.label}</button>
          `;
        })}
      </div>
      <div class="scroll" role="tabpanel" aria-labelledby="inspector-tab-${this.activeTab}">
        ${this.activeTab === 'design' ? this._renderDesignTab() : ''}
        ${this.activeTab === 'prototype' ? this._renderPrototypeTab() : ''}
        ${this.activeTab === 'code' ? this._renderCodeTab() : ''}
        ${this.activeTab === 'collab' ? this._renderCollabTab() : ''}
      </div>
    `;
  }
}

customElements.define('studio-inspector', StudioInspector);
