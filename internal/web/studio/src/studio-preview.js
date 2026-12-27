import { LitElement, html, css } from 'lit';
import { findFrame } from './model.js';
import { buildNodeDOM } from './artboard-node.js';
import { icon } from './icons.js';

export class StudioPreview extends LitElement {
  static properties = {
    doc: { type: Object },
    startFrameId: { type: String },
    _currentFrameId: { state: true },
    _history: { state: true },
    _themeOverride: { state: true },
    _flash: { state: true },
    _transition: { state: true },
  };

  static styles = css`
    :host {
      --_bg: var(--panel, #ffffff);
      --_sunken: var(--sunken, #eeede7);
      --_ink: var(--ink, #18181b);
      --_muted: var(--muted, #5c5c66);
      --_rule: var(--rule, #e4e2db);
      --_rule-strong: var(--rule-strong, #cfccc2);
      --_accent: var(--accent, #d9480f);
      --_on-accent: var(--on-accent, #ffffff);
      --_scrim: var(--scrim, rgb(24 24 27 / 0.55));
      --_radius: var(--radius, 8px);
      position: fixed;
      inset: 0;
      z-index: 60;
      display: flex;
      flex-direction: column;
      background: var(--_scrim);
      color: var(--_ink);
    }
    button { font: inherit; color: inherit; }
    button:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      background: var(--_bg);
      color: var(--_ink);
      border-bottom: 1px solid var(--_ink);
      font-size: 0.875rem;
    }
    .bar .frame-label {
      color: var(--_muted);
      font-size: 0.8125rem;
    }
    .bar .spacer { flex: 1; }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      padding: 4px 12px;
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn:hover:not(:disabled) { background: var(--_sunken); }
    .btn:disabled {
      background: var(--_sunken);
      color: var(--_muted);
      cursor: not-allowed;
    }
    .btn[aria-pressed="true"] {
      background: var(--_ink);
      color: var(--_bg);
      border-color: var(--_ink);
    }
    .stage {
      flex: 1;
      overflow: auto;
      display: grid;
      place-items: center;
      padding: 20px;
    }
    .device {
      box-sizing: border-box;
      border-radius: 12px;
      overflow: auto;
      border: 1px solid var(--_rule-strong);
      background: var(--ui-surface-ground, #f1f0ec);
      color: var(--ui-ink, #14161a);
      font-family: var(--ui-font-sans, system-ui, sans-serif);
      transition: opacity 180ms ease, transform 200ms ease;
    }
    .device[data-theme="light"] { color-scheme: light; }
    .device[data-theme="dark"] { color-scheme: dark; }
    .device[data-theme="hc"] { color-scheme: light; }
    .device[data-anim="fade"] { opacity: 0.35; }
    .device[data-anim="slide-left"] { transform: translateX(24px); opacity: 0.35; }
    .device [data-hotspot-flash="true"] {
      outline: 3px solid var(--_accent) !important;
      outline-offset: 2px;
    }
    @media (max-width: 63.99em) {
      .btn { min-height: 44px; }
      .stage { padding: 12px; }
    }
  `;

  constructor() {
    super();
    this._history = [];
    this._themeOverride = '';
    this._flash = false;
    this._transition = '';
    this._previousFocus = null;
    this._onKeyDown = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this._close();
      }
    };
  }

  _deepActiveElement() {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) {
      el = el.shadowRoot.activeElement;
    }
    return el;
  }

  connectedCallback() {
    super.connectedCallback();
    this._previousFocus = this._deepActiveElement();
    window.addEventListener('keydown', this._onKeyDown, true);
    this._currentFrameId = this.startFrameId || this.doc?.pages?.[0]?.frames?.[0]?.id || '';
  }

  firstUpdated() {
    this.renderRoot.querySelector('.preview-close-btn')?.focus();
  }

  disconnectedCallback() {
    window.removeEventListener('keydown', this._onKeyDown, true);
    clearTimeout(this._flashTimer);
    const prev = this._previousFocus;
    this._previousFocus = null;
    if (prev && prev.isConnected && typeof prev.focus === 'function') {
      queueMicrotask(() => prev.focus());
    }
    super.disconnectedCallback();
  }

  updated() {
    const hit = findFrame(this.doc, this._currentFrameId);
    const frame = hit?.frame;
    const device = this.renderRoot.querySelector('.device');
    if (!frame || !device) return;

    device.replaceChildren();
    device.style.cssText = '';
    device.style.width = `min(100%, ${frame.width}px)`;
    device.style.minHeight = `${frame.height}px`;
    if (frame.background) device.style.background = frame.background;
    for (const [k, v] of Object.entries(frame.style || {})) {
      device.style.setProperty(k, v);
    }

    for (const child of frame.children || []) {
      device.append(buildNodeDOM(child, {
        preview: true,
        flashHotspots: this._flash,
        onNavigate: interaction => this._handleNavigate(interaction),
      }));
    }
  }

  _handleNavigate(interaction) {
    if (interaction.action === 'back') {
      this._goBack();
      return;
    }
    if (!interaction.target_frame_id || !findFrame(this.doc, interaction.target_frame_id)) return;
    this._history = [...this._history, this._currentFrameId];
    if (interaction.transition && interaction.transition !== 'instant') {
      this._transition = interaction.transition;
      setTimeout(() => { this._transition = ''; }, 190);
    }
    this._currentFrameId = interaction.target_frame_id;
  }

  _goBack() {
    if (!this._history.length) return;
    const prev = this._history[this._history.length - 1];
    this._history = this._history.slice(0, -1);
    this._currentFrameId = prev;
  }

  _restart() {
    this._history = [];
    this._currentFrameId = this.startFrameId || this.doc?.pages?.[0]?.frames?.[0]?.id || '';
  }

  _flashHotspots() {
    this._flash = true;
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => { this._flash = false; }, 650);
  }

  _close() {
    this.dispatchEvent(new CustomEvent('close-preview', { bubbles: true, composed: true }));
  }

  render() {
    const frame = findFrame(this.doc, this._currentFrameId)?.frame;
    const theme = this._themeOverride || frame?.theme || 'light';
    return html`
      <link rel="stylesheet" href="/static/studio-kit.css">

      <div class="bar" role="toolbar" aria-label="Prototype preview controls">
        <strong>Prototype Preview</strong>
        <span class="frame-label">${frame ? `${frame.name} (${Math.round(frame.width)}×${Math.round(frame.height)})` : 'No frame'}</span>
        <span class="spacer"></span>
        <button type="button" class="btn" ?disabled=${!this._history.length} @click=${this._goBack}>${icon('back', 16)} Back</button>
        <button type="button" class="btn" @click=${this._restart}>${icon('refresh', 16)} Restart</button>
        ${['', 'light', 'dark', 'hc'].map(t => html`
          <button
            type="button"
            class="btn"
            aria-pressed=${this._themeOverride === t}
            @click=${() => { this._themeOverride = t; }}
          >${t === '' ? 'Auto' : t === 'hc' ? 'HC' : t[0].toUpperCase() + t.slice(1)}</button>
        `)}
        <button type="button" class="btn preview-close-btn" @click=${this._close}>${icon('close', 16)} Close (Esc)</button>
      </div>
      <div class="stage" @click=${e => { if (e.target === e.currentTarget) this._flashHotspots(); }}>
        <div
          class="device"
          data-theme=${theme}
          data-anim=${this._transition}
          @click=${e => {
            if (!e.composedPath().some(el => el?.dataset?.interactive === 'true' || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(el?.tagName))) {
              this._flashHotspots();
            }
          }}
        ></div>
      </div>
    `;
  }
}

customElements.define('studio-preview', StudioPreview);
