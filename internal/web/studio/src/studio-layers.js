import { LitElement, html, css } from 'lit';
import { countComponentInstances } from './model.js';
import { MIME_BLOCK, MIME_COMPONENT, MIME_NODE } from './artboard-node.js';
import { icon } from './icons.js';

const SIDEBAR_TABS = [
  { id: 'layers', label: 'Layers' },
  { id: 'components', label: 'Components' },
  { id: 'blocks', label: 'Blocks' },
];

export class StudioLayers extends LitElement {
  static properties = {
    doc: { type: Object },
    realDoc: { type: Object },
    blockLibrary: { type: Object },
    pageId: { type: String },
    selectedFrameId: { type: String },
    selectedNodeId: { type: String },
    editingComponentId: { type: String },
    editingBlockId: { type: String },
    _subtab: { state: true }, // 'layers' | 'components' | 'blocks'
    _filter: { state: true },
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
      border-right: 1px solid var(--_rule);
      color: var(--_ink);
      font-family: var(--_sans);
      font-size: 0.8125rem;
    }
    button, input { font: inherit; color: inherit; }
    button:focus-visible, input:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .subtabs {
      display: flex;
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: none;
      border-bottom: 1px solid var(--_rule);
      background: var(--_sunken);
      padding: 4px;
      gap: 3px;
    }
    .subtabs::-webkit-scrollbar { display: none; }
    .subtabs button {
      flex: 1 0 auto;
      border: 0;
      background: transparent;
      min-height: 32px;
      padding: 4px 8px;
      border-radius: var(--_radius-sm);
      cursor: pointer;
      font-weight: 600;
      font-size: 0.78rem;
      color: var(--_muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      white-space: nowrap;
    }
    .subtabs button:hover {
      color: var(--_ink);
    }
    .subtabs button[aria-selected="true"] {
      background: var(--_bg);
      color: var(--_ink);
      box-shadow: var(--_shadow-xs);
    }
    .search-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border-bottom: 1px solid var(--_rule);
      color: var(--_muted);
    }
    .search-wrap input {
      flex: 1;
      min-width: 0;
      min-height: 36px;
      padding: 4px 8px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: var(--_ground);
      color: var(--_ink);
      font-size: 0.8125rem;
    }
    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 10px 10px 4px;
      font-family: var(--_sans);
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--_muted);
    }
    .mini-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 34px;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      padding: 4px 10px;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: none;
      letter-spacing: 0;
      cursor: pointer;
    }
    .mini-btn:hover:not(:disabled) { background: var(--_sunken); }
    .mini-btn:disabled {
      background: var(--_sunken);
      color: var(--_muted);
      cursor: not-allowed;
    }
    .mini-btn--primary {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: transparent;
    }
    .mini-btn--primary:hover:not(:disabled) {
      background: var(--_ink);
      color: var(--_ground);
    }
    .mini-btn--tint {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-color: color-mix(in oklch, var(--_accent) 36%, transparent);
    }
    .mini-btn--tint:hover:not(:disabled) {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: transparent;
    }
    .tab-helper {
      margin: 0;
      padding: 6px 10px 8px;
      font-size: 0.75rem;
      line-height: 1.4;
      color: var(--_muted);
      border-bottom: 1px solid var(--_rule);
      background: var(--_ground);
    }
    .pages {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 4px 10px 8px;
      border-bottom: 1px solid var(--_rule);
    }
    .page-chip {
      display: inline-flex;
      align-items: center;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      overflow: hidden;
    }
    .page-chip[data-active="true"] {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-color: color-mix(in oklch, var(--_accent) 40%, transparent);
    }
    .page-pill {
      display: inline-flex;
      align-items: center;
      min-height: 30px;
      border: 0;
      background: transparent;
      color: inherit;
      padding: 4px 10px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }
    .page-chip[data-active="false"] .page-pill:hover { background: var(--_sunken); }
    .page-act {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 26px;
      min-height: 30px;
      border: 0;
      border-left: 1px solid color-mix(in oklch, var(--_accent) 22%, transparent);
      background: transparent;
      color: var(--_accent-text);
      padding: 0 5px;
      cursor: pointer;
    }
    .page-act:hover { background: color-mix(in oklch, var(--_accent) 16%, transparent); }
    .page-act.danger:hover { background: var(--_bad-tint); color: var(--_bad); }
    .scroll {
      flex: 1;
      min-height: 0;
      overflow: auto;
      padding: 6px 6px 28px;
    }
    .tree-item {
      display: flex;
      align-items: center;
      gap: 2px;
    }
    .tree-row {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1;
      min-width: 0;
      min-height: 34px;
      box-sizing: border-box;
      border: 0;
      background: transparent;
      border-radius: var(--_radius);
      padding: 4px 8px;
      text-align: left;
      cursor: pointer;
      color: var(--_ink);
    }
    .tree-row:hover { background: var(--_sunken); }
    .tree-row[data-selected="true"] {
      background: var(--_info-tint);
      font-weight: 600;
    }
    .kind-badge {
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.625rem;
      font-family: var(--_mono);
      padding: 1px 4px;
      border-radius: var(--_radius);
      background: var(--_sunken);
      color: var(--_muted);
    }
    .kind-badge.lit {
      background: var(--_info-tint);
      color: var(--_info);
      font-weight: 700;
    }
    .label {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 0.8125rem;
    }
    .link-pill {
      display: inline-flex;
      align-items: center;
      color: var(--_accent);
    }
    .row-actions {
      display: none;
      gap: 1px;
      flex: none;
    }
    .tree-item:hover .row-actions,
    .tree-item:focus-within .row-actions,
    .tree-item[data-selected="true"] .row-actions {
      display: flex;
    }
    .icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 26px;
      min-height: 26px;
      border: 0;
      background: transparent;
      cursor: pointer;
      border-radius: var(--_radius);
      padding: 3px;
      color: var(--_muted);
    }
    .icon-btn:hover {
      background: var(--_sunken);
      color: var(--_ink);
    }
    .icon-btn.danger:hover {
      background: var(--_bad-tint);
      color: var(--_bad);
    }
    .comp-list { display: flex; flex-direction: column; gap: 8px; padding: 4px; }
    .comp-card {
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      padding: 10px;
      background: var(--_ground);
      display: flex;
      flex-direction: column;
      gap: 6px;
      cursor: grab;
    }
    .comp-card[data-editing="true"] {
      border-color: var(--_accent);
      background: var(--_info-tint);
    }
    .comp-card:active { cursor: grabbing; }
    .comp-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .comp-title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.8125rem;
      font-weight: 700;
      min-width: 0;
    }
    .comp-title span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .comp-tag {
      font-family: var(--_mono);
      font-size: 0.75rem;
      color: var(--_info);
    }
    .comp-desc { font-size: 0.75rem; color: var(--_muted); margin: 0; line-height: 1.4; }
    .comp-meta { display: flex; gap: 6px; font-size: 0.75rem; color: var(--_muted); }
    .comp-actions { display: flex; gap: 6px; }
    .comp-actions button { flex: 1; }
    .palette-group { margin-bottom: 12px; }
    .empty { padding: 12px; color: var(--_muted); font-size: 0.8125rem; line-height: 1.45; }
    .empty p { margin: 0 0 8px; }
    @media (max-width: 63.99em) {
      .subtabs button, .search-wrap input, .mini-btn, .page-pill, .page-act, .tree-row, .icon-btn {
        min-height: 44px;
      }
      .icon-btn, .page-act { min-width: 44px; }
      .row-actions { display: flex; }
    }
  `;

  constructor() {
    super();
    this._subtab = 'layers';
    this._filter = '';
  }

  openComponentsTab() {
    this._subtab = 'components';
  }

  openBlocksTab() {
    this._subtab = 'blocks';
  }

  openLayersTab() {
    this._subtab = 'layers';
  }

  _emit(name, detail = {}) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  _currentPage() {
    return this.doc?.pages?.find(p => p.id === this.pageId) || this.doc?.pages?.[0] || null;
  }

  _matchesFilter(...values) {
    const q = this._filter.trim().toLowerCase();
    if (!q) return true;
    return values.some(v => String(v || '').toLowerCase().includes(q));
  }

  _nodeMatches(node) {
    if (!this._filter.trim()) return true;
    if (this._matchesFilter(node.name, node.tag, node.kind, node.text)) return true;
    return (node.children || []).some(c => this._nodeMatches(c));
  }

  _onTabKeydown(e) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const idx = SIDEBAR_TABS.findIndex(t => t.id === this._subtab);
    const next = SIDEBAR_TABS[(idx + step + SIDEBAR_TABS.length) % SIDEBAR_TABS.length];
    this._subtab = next.id;
    this.updateComplete.then(() => {
      this.renderRoot.querySelector(`#sidebar-tab-${next.id}`)?.focus();
    });
  }

  _renderNode(node, frameId, depth) {
    if (!this._nodeMatches(node)) return '';
    const selected = this.selectedNodeId === node.id;
    const actionTabIndex = selected ? '0' : '-1';
    const isComp = node.kind === 'lit-component' || !!node.attrs?.['data-component-id'];
    return html`
      <div class="tree-item" data-selected=${selected ? 'true' : 'false'} style="padding-left:${depth * 10}px">
        <button
          type="button"
          class="tree-row"
          draggable="true"
          data-selected=${selected ? 'true' : 'false'}
          @click=${() => this._emit('select-node', { frameId, nodeId: node.id })}
          @dragstart=${e => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData(MIME_NODE, node.id);
          }}
          @dragover=${e => {
            if (!e.dataTransfer?.types?.includes(MIME_NODE)) return;
            e.preventDefault();
          }}
          @drop=${e => {
            const dragNodeId = e.dataTransfer?.getData(MIME_NODE);
            if (!dragNodeId || dragNodeId === node.id) return;
            e.preventDefault();
            this._emit('canvas-drop', { dragNodeId, targetFrameId: frameId, targetNodeId: node.id, position: 'before' });
          }}
        >
          <span class="kind-badge ${isComp ? 'lit' : ''}" aria-hidden="true">${isComp ? icon('component', 14) : (node.tag || node.kind)}</span>
          <span class="label">${node.name || node.text || node.kind}</span>
          ${node.interaction ? html`<span class="link-pill" title="Prototype link" aria-label="Prototype link">${icon('arrowRight', 14)}</span>` : ''}
        </button>
        <div class="row-actions">
          <button type="button" class="icon-btn" tabindex=${actionTabIndex} title="Move up" aria-label="Move ${node.name || node.kind} up" @click=${() => this._emit('reorder-node', { nodeId: node.id, delta: -1 })}>${icon('up', 14)}</button>
          <button type="button" class="icon-btn" tabindex=${actionTabIndex} title="Move down" aria-label="Move ${node.name || node.kind} down" @click=${() => this._emit('reorder-node', { nodeId: node.id, delta: 1 })}>${icon('down', 14)}</button>
          <button type="button" class="icon-btn" tabindex=${actionTabIndex} title="Duplicate" aria-label="Duplicate ${node.name || node.kind}" @click=${() => this._emit('duplicate-node', { nodeId: node.id })}>${icon('duplicate', 14)}</button>
          <button type="button" class="icon-btn danger" tabindex=${actionTabIndex} title="Delete" aria-label="Delete ${node.name || node.kind}" @click=${() => this._emit('delete-node', { nodeId: node.id })}>${icon('close', 14)}</button>
        </div>
      </div>
      ${(node.children || []).map(c => this._renderNode(c, frameId, depth + 1))}
    `;
  }

  _renderComponentsTab() {
    const srcDoc = this.realDoc || this.doc;
    const comps = (srcDoc?.components || []).filter(c => this._matchesFilter(c.name, c.tag, c.description));
    return html`
      <p class="tab-helper">Synced Lit components: editing updates all instances in this design.</p>
      <div class="section-head">
        <span>Project Components (${comps.length})</span>
        <button type="button" class="mini-btn mini-btn--tint" @click=${() => this._emit('open-new-component')}>${icon('plus', 14)} New</button>
      </div>
      <div class="scroll" role="tabpanel" aria-labelledby="sidebar-tab-components">
        ${!comps.length ? html`
          <div class="empty">
            <p><strong>${this._filter ? 'No matching components.' : 'No project components yet.'}</strong></p>
            <p>${this._filter ? 'Try a different filter term.' : 'Click New above to design a reusable Lit component, or select any element and click Make Component.'}</p>
          </div>
        ` : html`
          <div class="comp-list">
            ${comps.map(c => {
              const propCount = Object.keys(c.props || {}).length;
              const instCount = countComponentInstances(srcDoc, c);
              const isEditing = this.editingComponentId === c.id;
              return html`
                <div
                  class="comp-card"
                  draggable="true"
                  data-editing=${isEditing ? 'true' : 'false'}
                  title="Drag onto any frame to place an instance, or click Edit"
                  @dragstart=${e => {
                    e.dataTransfer.effectAllowed = 'copy';
                    e.dataTransfer.setData(MIME_COMPONENT, c.id);
                  }}
                >
                  <div class="comp-head">
                    <span class="comp-title">${icon('component', 16)}<span>${c.name}</span></span>
                    <button type="button" class="icon-btn danger" title="Delete component" aria-label="Delete component ${c.name}" @click=${() => this._emit('delete-component', { componentId: c.id })}>${icon('close', 16)}</button>
                  </div>
                  <div class="comp-tag">&lt;${c.tag}&gt;</div>
                  ${c.description ? html`<p class="comp-desc">${c.description}</p>` : ''}
                  <div class="comp-meta">
                    <span>${propCount} props</span>
                    <span>·</span>
                    <span>${instCount} on screens</span>
                  </div>
                  <div class="comp-actions">
                    <button type="button" class="mini-btn mini-btn--tint" ?disabled=${!!this.editingComponentId} @click=${() => this._emit('insert-component', { componentId: c.id })}>+ Use</button>
                    <button type="button" class="mini-btn" @click=${() => this._emit('edit-component', { componentId: c.id })}>
                      ${isEditing ? 'Editing…' : 'Edit'}
                    </button>
                  </div>
                </div>
              `;
            })}
          </div>
        `}
      </div>
    `;
  }

  _renderBlocksTab() {
    const blocks = (this.blockLibrary?.blocks || []).filter(b => this._matchesFilter(b.name, b.group, b.description));
    const groups = new Map();
    for (const b of blocks) {
      const g = b.group || 'Custom';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(b);
    }
    const inWorkbench = !!this.editingComponentId || !!this.editingBlockId;
    return html`
      <p class="tab-helper">Reusable starter blocks: drag or insert a copy onto any frame.</p>
      <div class="section-head">
        <span>Shared Blocks (${blocks.length})</span>
        <button type="button" class="mini-btn mini-btn--tint" @click=${() => this._emit('open-new-block')}>${icon('plus', 14)} New</button>
      </div>
      <div class="scroll" role="tabpanel" aria-labelledby="sidebar-tab-blocks">
        ${!blocks.length ? html`
          <div class="empty">${this._filter ? 'No matching blocks. Try a different filter.' : 'No blocks yet. Click New to design a reusable workspace block.'}</div>
        ` : [...groups.entries()].map(([groupName, items]) => html`
          <div class="palette-group">
            <div class="section-head"><span>${groupName}</span></div>
            <div class="comp-list">
              ${items.map(b => {
                const isEditing = this.editingBlockId === b.id;
                return html`
                  <div
                    class="comp-card"
                    draggable="true"
                    data-editing=${isEditing ? 'true' : 'false'}
                    title="Drag onto any frame to insert a copy, or click Edit to customize this shared block"
                    @dragstart=${e => {
                      e.dataTransfer.effectAllowed = 'copy';
                      e.dataTransfer.setData(MIME_BLOCK, b.id);
                    }}
                  >
                    <div class="comp-head">
                      <span class="comp-title">${icon('block', 16)}<span>${b.name}</span></span>
                      <button type="button" class="icon-btn danger" title="Delete block" aria-label="Delete block ${b.name}" @click=${() => this._emit('delete-block', { blockId: b.id })}>${icon('close', 16)}</button>
                    </div>
                    ${b.description ? html`<p class="comp-desc">${b.description}</p>` : ''}
                    <div class="comp-actions">
                      <button type="button" class="mini-btn mini-btn--tint" ?disabled=${inWorkbench} @click=${() => this._emit('insert-block', { blockId: b.id })}>+ Use</button>
                      <button type="button" class="mini-btn" @click=${() => this._emit('edit-block', { blockId: b.id })}>
                        ${isEditing ? 'Editing…' : 'Edit'}
                      </button>
                    </div>
                  </div>
                `;
              })}
            </div>
          </div>
        `)}
      </div>
    `;
  }

  render() {
    const page = this._currentPage();
    const compsCount = (this.realDoc || this.doc)?.components?.length || 0;
    const blocksCount = this.blockLibrary?.blocks?.length || 0;
    const inWorkbench = !!this.editingComponentId || !!this.editingBlockId;
    const visibleFrames = (page?.frames || []).filter(f =>
      !this._filter.trim() || this._matchesFilter(f.name, f.theme) || (f.children || []).some(n => this._nodeMatches(n))
    );

    return html`
      <div class="subtabs" role="tablist" aria-label="Studio sidebar" @keydown=${this._onTabKeydown}>
        ${SIDEBAR_TABS.map(tab => {
          const count = tab.id === 'components' ? compsCount : tab.id === 'blocks' ? blocksCount : 0;
          const active = this._subtab === tab.id;
          return html`
            <button
              id="sidebar-tab-${tab.id}"
              type="button"
              role="tab"
              aria-selected=${active ? 'true' : 'false'}
              tabindex=${active ? '0' : '-1'}
              @click=${() => { this._subtab = tab.id; }}
            >${tab.label}${count ? ` (${count})` : ''}</button>
          `;
        })}
      </div>

      <div class="search-wrap">
        ${icon('search', 16)}
        <input
          type="search"
          aria-label="Filter ${this._subtab}"
          placeholder="Filter ${this._subtab}…"
          .value=${this._filter}
          @input=${e => { this._filter = e.target.value; }}
        >
        ${this._filter ? html`
          <button type="button" class="icon-btn" aria-label="Clear filter" @click=${() => { this._filter = ''; }}>${icon('close', 14)}</button>
        ` : ''}
      </div>

      ${this._subtab === 'components' ? this._renderComponentsTab() : ''}
      ${this._subtab === 'blocks' ? this._renderBlocksTab() : ''}

      ${this._subtab === 'layers' ? html`
        ${!inWorkbench ? html`
          <div class="section-head">
            <span>Pages</span>
            <button type="button" class="mini-btn" @click=${() => this._emit('add-page')}>${icon('plus', 14)} Page</button>
          </div>
          <div class="pages">
            ${(this.doc?.pages || []).map(p => {
              const active = page?.id === p.id;
              const pageCount = (this.doc?.pages || []).length;
              return html`
                <div class="page-chip" data-active=${active ? 'true' : 'false'}>
                  <button
                    type="button"
                    class="page-pill"
                    aria-current=${active ? 'page' : 'false'}
                    @click=${() => this._emit('select-page', { pageId: p.id })}
                  >${p.name}</button>
                  ${active ? html`
                    <button
                      type="button"
                      class="page-act"
                      title="Rename page"
                      aria-label="Rename page ${p.name}"
                      @click=${() => this._emit('rename-page', { pageId: p.id })}
                    >${icon('edit', 13)}</button>
                    ${pageCount > 1 ? html`
                      <button
                        type="button"
                        class="page-act danger"
                        title="Delete page"
                        aria-label="Delete page ${p.name}"
                        @click=${() => this._emit('delete-page', { pageId: p.id })}
                      >${icon('close', 13)}</button>
                    ` : ''}
                  ` : ''}
                </div>
              `;
            })}
          </div>
        ` : html`
          <div class="section-head">
            <span>${this.editingBlockId ? 'Block Layers' : 'Component Tree'}</span>
            <button type="button" class="mini-btn" @click=${() => this._emit('exit-workbench')}>${icon('back', 14)} Pages</button>
          </div>
        `}
        <div class="section-head">
          <span>${inWorkbench ? 'Template Layers' : 'Frames & Layers'}</span>
          ${!inWorkbench ? html`<button type="button" class="mini-btn" @click=${() => this._emit('add-frame', { width: 390, height: 844, label: 'Phone' })}>${icon('plus', 14)} Frame</button>` : ''}
        </div>
        <div class="scroll" role="tabpanel" aria-labelledby="sidebar-tab-layers">
          ${!visibleFrames.length ? html`<p class="empty">${this._filter ? 'No matching frames or layers.' : 'No frames on this page yet. Press F or click Frame.'}</p>` : ''}
          ${visibleFrames.map(f => {
            const frameSelected = this.selectedFrameId === f.id && !this.selectedNodeId;
            const frameActionTabIndex = frameSelected ? '0' : '-1';
            return html`
              <div class="tree-item" data-selected=${frameSelected ? 'true' : 'false'}>
                <button
                  type="button"
                  class="tree-row"
                  data-selected=${frameSelected ? 'true' : 'false'}
                  title=${`${f.name} (${Math.round(f.width)}px · ${f.theme})`}
                  @click=${() => this._emit('select-frame', { frameId: f.id })}
                >
                  <span class="kind-badge">${Math.round(f.width)}</span>
                  <span class="label">${f.name}</span>
                </button>
                ${!inWorkbench ? html`
                  <div class="row-actions">
                    <button type="button" class="icon-btn" tabindex=${frameActionTabIndex} title="Duplicate frame" aria-label="Duplicate frame ${f.name}" @click=${() => this._emit('duplicate-frame', { frameId: f.id })}>${icon('duplicate', 14)}</button>
                    <button type="button" class="icon-btn danger" tabindex=${frameActionTabIndex} title="Delete frame" aria-label="Delete frame ${f.name}" @click=${() => this._emit('delete-frame', { frameId: f.id })}>${icon('close', 14)}</button>
                  </div>
                ` : ''}
              </div>
              ${(f.children || []).map(n => this._renderNode(n, f.id, 1))}
            `;
          })}
        </div>
      ` : ''}
    `;
  }
}

customElements.define('studio-layers', StudioLayers);
