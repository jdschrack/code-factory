// Pure data helpers, component presets, and frame viewport presets for the Lit Design Studio.

export const FRAME_PRESETS = [
  { label: 'Phone 390', width: 390, height: 844 },
  { label: 'Android 412', width: 412, height: 915 },
  { label: 'Tablet 768', width: 768, height: 1024 },
  { label: 'Small 1024', width: 1024, height: 768 },
  { label: 'Desktop 1280', width: 1280, height: 800 },
  { label: 'Wide 1440', width: 1440, height: 900 },
];

export const UI_CLASSES = [
  'ui-card', 'ui-card--hero', 'ui-card--tint', 'ui-card--bold',
  'ui-btn', 'ui-btn--utility', 'ui-btn--danger', 'ui-btn--sm',
  'ui-tag', 'ui-chip', 'ui-input', 'ui-banner',
  'ui-stack', 'ui-row', 'ui-spread', 'ui-muted', 'ui-num',
];

export const UI_COLOR_GROUPS = {
  Surfaces: [
    { label: 'Ground', token: 'var(--ui-surface-ground)' },
    { label: 'Card', token: 'var(--ui-surface-card)' },
    { label: 'Sunken', token: 'var(--ui-surface-sunken)' },
    { label: 'Hero', token: 'var(--ui-surface-hero)' },
  ],
  'Text & Accent': [
    { label: 'Ink', token: 'var(--ui-ink)' },
    { label: 'Muted', token: 'var(--ui-ink-muted)' },
    { label: 'On Hero', token: 'var(--ui-on-hero)' },
    { label: 'Accent', token: 'var(--ui-accent)' },
    { label: 'Accent Soft', token: 'var(--ui-accent-soft)' },
  ],
  Semantic: [
    { label: 'Info', token: 'var(--ui-info-tint)' },
    { label: 'Success', token: 'var(--ui-ok-tint)' },
    { label: 'Warning', token: 'var(--ui-warn-tint)' },
    { label: 'Danger', token: 'var(--ui-bad-tint)' },
    { label: 'Border', token: 'var(--ui-border)' },
    { label: 'Strong Rule', token: 'var(--ui-border-strong)' },
  ],
};

export const UI_COLOR_SWATCHES = Object.values(UI_COLOR_GROUPS).flat();

export const PALETTE_GROUPS = [
  {
    group: 'Layout',
    items: [
      {
        label: 'Hero panel',
        kind: 'hero',
        make: () => ({
          name: 'Hero panel', kind: 'hero', tag: 'section',
          classes: ['ui-card', 'ui-card--hero', 'ui-stack'],
          children: [
            { id: uid('nd'), name: 'Title', kind: 'heading', tag: 'h2', text: 'Key highlight', style: { margin: '0' } },
            { id: uid('nd'), name: 'Subtitle', kind: 'text', tag: 'p', text: 'Lead the screen with one clear summary.', style: { margin: '0', opacity: '0.9' } },
          ],
        }),
      },
      {
        label: 'Card',
        kind: 'card',
        make: () => ({
          name: 'Card', kind: 'card', tag: 'section',
          classes: ['ui-card', 'ui-stack'],
          children: [
            { id: uid('nd'), name: 'Card title', kind: 'heading', tag: 'h3', text: 'Section title', style: { margin: '0' } },
            { id: uid('nd'), name: 'Card body', kind: 'text', tag: 'p', text: 'Supporting detail goes here.', classes: ['ui-muted'], style: { margin: '0' } },
          ],
        }),
      },
      {
        label: 'Stack',
        kind: 'stack',
        make: () => ({
          name: 'Vertical stack', kind: 'stack', tag: 'div',
          classes: ['ui-stack'],
          style: { display: 'flex', 'flex-direction': 'column', gap: 'var(--ui-space-3)' },
          children: [],
        }),
      },
      {
        label: 'Row',
        kind: 'row',
        make: () => ({
          name: 'Horizontal row', kind: 'row', tag: 'div',
          classes: ['ui-row'],
          style: { display: 'flex', 'flex-direction': 'row', gap: 'var(--ui-space-3)', 'align-items': 'center' },
          children: [],
        }),
      },
      {
        label: '2-Col Grid',
        kind: 'grid',
        make: () => ({
          name: '2-Column grid', kind: 'grid', tag: 'div',
          style: { display: 'grid', 'grid-template-columns': '1fr 1fr', gap: 'var(--ui-space-3)' },
          children: [],
        }),
      },
      {
        label: 'Topbar',
        kind: 'topbar',
        make: () => ({
          name: 'Top bar', kind: 'topbar', tag: 'header',
          classes: ['ui-spread'],
          children: [
            { id: uid('nd'), name: 'Title', kind: 'heading', tag: 'h1', text: 'Workspace', classes: ['ui-wordmark'] },
            { id: uid('nd'), name: 'Action', kind: 'button', tag: 'button', text: 'Menu', classes: ['ui-btn', 'ui-btn--utility', 'ui-btn--sm'], attrs: { type: 'button' }, style: { 'min-height': '44px' } },
          ],
        }),
      },
      {
        label: 'Divider',
        kind: 'divider',
        make: () => ({ name: 'Divider', kind: 'divider', tag: 'hr', style: { border: '0', 'border-top': '1px solid var(--ui-border)', width: '100%', margin: '0' } }),
      },
    ],
  },
  {
    group: 'Content',
    items: [
      {
        label: 'Heading',
        kind: 'heading',
        make: () => ({ name: 'Heading', kind: 'heading', tag: 'h2', text: 'Section heading', style: { margin: '0' } }),
      },
      {
        label: 'Body text',
        kind: 'text',
        make: () => ({ name: 'Body text', kind: 'text', tag: 'p', text: 'Clear, concise body copy.', style: { margin: '0' } }),
      },
      {
        label: 'Metric tile',
        kind: 'metric',
        make: () => ({
          name: 'Metric tile', kind: 'metric', tag: 'section',
          classes: ['ui-card', 'ui-stack'],
          attrs: { 'data-tone': 'info' },
          children: [
            { id: uid('nd'), name: 'Label', kind: 'text', tag: 'span', text: 'Active users', classes: ['ui-metric-label'] },
            { id: uid('nd'), name: 'Value', kind: 'heading', tag: 'strong', text: '1,284', classes: ['ui-metric-value', 'ui-num'] },
          ],
        }),
      },
      {
        label: 'Tag / Badge',
        kind: 'badge',
        make: () => ({ name: 'Status tag', kind: 'badge', tag: 'span', text: 'Ready', classes: ['ui-tag'], attrs: { 'data-tone': 'ok' } }),
      },
      {
        label: 'Banner',
        kind: 'card',
        make: () => ({ name: 'Notice banner', kind: 'card', tag: 'div', text: 'Status synced 2 minutes ago.', classes: ['ui-banner'] }),
      },
    ],
  },
  {
    group: 'Controls',
    items: [
      {
        label: 'Primary button',
        kind: 'button',
        make: () => ({ name: 'Primary button', kind: 'button', tag: 'button', text: 'Continue', classes: ['ui-btn'], attrs: { type: 'button' }, style: { 'min-height': '44px' } }),
      },
      {
        label: 'Utility button',
        kind: 'button',
        make: () => ({ name: 'Utility button', kind: 'button', tag: 'button', text: 'Cancel', classes: ['ui-btn', 'ui-btn--utility'], attrs: { type: 'button' }, style: { 'min-height': '44px' } }),
      },
      {
        label: 'Text input',
        kind: 'input',
        make: () => ({ name: 'Text input', kind: 'input', tag: 'input', classes: ['ui-input'], attrs: { type: 'text', placeholder: 'Type here…' }, style: { 'min-height': '44px' } }),
      },
      {
        label: 'Textarea',
        kind: 'textarea',
        make: () => ({ name: 'Note field', kind: 'textarea', tag: 'textarea', classes: ['ui-input'], attrs: { rows: '3', placeholder: 'Add a note…' } }),
      },
      {
        label: 'Link',
        kind: 'link',
        make: () => ({ name: 'Link', kind: 'link', tag: 'a', text: 'View details', classes: ['ui-link'], attrs: { href: '#' }, style: { 'min-height': '44px', display: 'inline-flex', 'align-items': 'center' } }),
      },
    ],
  },
  {
    group: 'Lit Element',
    items: [
      {
        label: 'Custom <ui-*>',
        kind: 'lit-component',
        make: () => ({
          name: 'Custom Lit component',
          kind: 'lit-component',
          tag: 'ui-widget-card',
          text: '<ui-widget-card>',
          classes: ['ui-card'],
          attrs: { 'data-tone': 'info', range: '24h' },
          style: { border: '1px dashed var(--ui-accent)', padding: 'var(--ui-space-4)' },
          children: [],
        }),
      },
    ],
  },
];

export function uid(prefix = 'id') {
  const bytes = new Uint8Array(4);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return `${prefix}_${Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')}`;
}

export function cloneDoc(doc) {
  return structuredClone(doc);
}

export function findPage(doc, pageId) {
  return doc?.pages?.find(p => p.id === pageId) || doc?.pages?.[0] || null;
}

export function allFrames(doc) {
  const out = [];
  for (const p of doc?.pages || []) {
    for (const f of p.frames || []) out.push({ page: p, frame: f });
  }
  return out;
}

export function findFrame(doc, frameId) {
  for (const p of doc?.pages || []) {
    const f = (p.frames || []).find(fr => fr.id === frameId);
    if (f) return { page: p, frame: f };
  }
  return null;
}

export function findNode(doc, nodeId) {
  for (const p of doc?.pages || []) {
    for (const f of p.frames || []) {
      const hit = findInList(null, f.children || [], nodeId);
      if (hit) return { page: p, frame: f, ...hit };
    }
  }
  return null;
}

function findInList(parent, list, nodeId) {
  for (let i = 0; i < list.length; i++) {
    const node = list[i];
    if (node.id === nodeId) return { parent, list, node, index: i };
    if (node.children?.length) {
      const hit = findInList(node, node.children, nodeId);
      if (hit) return hit;
    }
  }
  return null;
}

export function canAcceptChildren(node) {
  const voidTags = new Set(['input', 'hr', 'img', 'br']);
  return !voidTags.has(node.tag);
}

export function cloneNodeWithFreshIds(node) {
  const copy = structuredClone(node);
  const reid = n => {
    n.id = uid('nd');
    if (n.children) n.children.forEach(reid);
  };
  reid(copy);
  return copy;
}

export function nextFramePosition(page) {
  let x = 40;
  for (const f of page?.frames || []) {
    x = Math.max(x, (f.x || 0) + (f.width || 390) + 64);
  }
  return { x, y: 40 };
}

export const CANVAS_TOOLS = [
  { id: 'select', label: 'Select', key: 'V', iconName: 'select', group: 'primary', hint: 'Select, move & resize (V)', actionHint: 'Click to select, drag to move' },
  { id: 'hand', label: 'Pan', key: 'H', iconName: 'hand', group: 'primary', hint: 'Pan / drag canvas (H)', actionHint: 'drag anywhere to move the canvas' },
  { id: 'frame', label: 'Frame', key: 'F', iconName: 'frame', group: 'primary', hint: 'Drag to draw a new blank frame (F)', actionHint: 'drag on canvas to draw a new frame' },
  { id: 'text', label: 'Text', key: 'T', iconName: 'text', group: 'primary', hint: 'Click anywhere to type text (T)', actionHint: 'click on a frame to place text' },
  { id: 'pin', label: 'Pin', key: 'P', iconName: 'pin', group: 'primary', hint: 'Drop a comment pin for agents (P)', actionHint: 'click anywhere to drop a comment pin' },
  { id: 'rect', label: 'Rect', key: 'R', iconName: 'rect', group: 'insert', hint: 'Drag to draw a box/panel (R)', actionHint: 'drag on a frame to draw a panel' },
  { id: 'ellipse', label: 'Circle', key: 'O', iconName: 'ellipse', group: 'insert', hint: 'Drag to draw an ellipse/circle (O)', actionHint: 'drag on a frame to draw a circle' },
  { id: 'line', label: 'Line', key: 'L', iconName: 'line', group: 'insert', hint: 'Drag to draw a divider/line (L)', actionHint: 'drag on a frame to draw a line' },
  { id: 'button', label: 'Button', key: 'B', iconName: 'button', group: 'insert', hint: 'Click or drag to draw a button (B)', actionHint: 'drag on a frame to place a button' },
  { id: 'input', label: 'Input', key: 'I', iconName: 'input', group: 'insert', hint: 'Click or drag to draw an input (I)', actionHint: 'drag on a frame to place an input' },
];

export const PRIMARY_TOOLS = CANVAS_TOOLS.filter(t => t.group === 'primary');
export const INSERT_TOOLS = CANVAS_TOOLS.filter(t => t.group === 'insert');

export function getCanvasTool(toolId) {
  return CANVAS_TOOLS.find(t => t.id === toolId) || CANVAS_TOOLS[0];
}

export const AUDIT_RULE_LABELS = {
  'touch-target': 'Touch target too small',
  'a11y-label': 'Missing accessible label',
  'design-tokens': 'Hardcoded color',
  'prototype-link': 'Broken prototype link',
  'open-comment': 'Open comment pin',
};

export function formatAuditRule(rule) {
  if (!rule) return 'Design check';
  if (AUDIT_RULE_LABELS[rule]) return AUDIT_RULE_LABELS[rule];
  return String(rule).replace(/[-_]+/g, ' ').replace(/^\w/, c => c.toUpperCase());
}

export function computeSmartPinCoords(doc, pageId, selectedFrameId, selectedNodeId) {
  const page = findPage(doc, pageId);
  const frameHit = selectedFrameId ? findFrame(doc, selectedFrameId) : null;
  const frame = frameHit?.frame || page?.frames?.[0] || null;
  if (!frame) return { x: 60, y: 60 };

  const fx = Number(frame.x) || 0;
  const fy = Number(frame.y) || 0;
  const fw = Number(frame.width) || 390;
  const existingOnFrame = (doc?.comments || []).filter(c => c.frame_id === frame.id).length;
  const stagger = (existingOnFrame % 6) * 28;

  if (selectedNodeId) {
    const nodeHit = findNode(doc, selectedNodeId);
    if (nodeHit && nodeHit.frame.id === frame.id) {
      const left = Number.parseFloat(nodeHit.node.style?.left);
      const top = Number.parseFloat(nodeHit.node.style?.top);
      if (Number.isFinite(left) && Number.isFinite(top)) {
        return {
          x: Math.round(fx + left + 24 + stagger),
          y: Math.round(fy + top + 24 + stagger),
        };
      }
    }
  }

  return {
    x: Math.round(fx + Math.min(48, fw / 4) + stagger),
    y: Math.round(fy + 48 + stagger),
  };
}

export function nudgeNodeStyle(node, dx, dy) {
  const curLeft = Number.parseFloat(node?.style?.left);
  const curTop = Number.parseFloat(node?.style?.top);
  const nextLeft = Math.round((Number.isFinite(curLeft) ? curLeft : 0) + dx);
  const nextTop = Math.round((Number.isFinite(curTop) ? curTop : 0) + dy);
  return {
    position: 'absolute',
    left: `${nextLeft}px`,
    top: `${nextTop}px`,
  };
}

export function createDrawnNode(tool, rect, isFreeform) {
  const x = Math.round(rect.x);
  const y = Math.round(rect.y);
  const w = Math.max(24, Math.round(rect.width));
  const h = Math.max(tool === 'line' ? 2 : 24, Math.round(rect.height));
  const posStyle = isFreeform
    ? { position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, 'box-sizing': 'border-box' }
    : { width: `${w}px`, 'min-height': `${h}px`, 'box-sizing': 'border-box' };

  switch (tool) {
    case 'rect':
      return {
        id: uid('nd'),
        name: 'Panel',
        kind: 'container',
        tag: 'div',
        classes: ['ui-card'],
        style: {
          ...posStyle,
          background: 'var(--ui-surface-card)',
          border: '1px solid var(--ui-border)',
          'border-radius': 'var(--ui-radius-md)',
          padding: 'var(--ui-space-4)',
        },
        children: [],
      };
    case 'ellipse':
      return {
        id: uid('nd'),
        name: 'Circle',
        kind: 'ellipse',
        tag: 'div',
        style: {
          ...posStyle,
          background: 'var(--ui-accent-soft)',
          border: '1px solid var(--ui-accent)',
          'border-radius': '999px',
        },
        children: [],
      };
    case 'line':
      return {
        id: uid('nd'),
        name: 'Line',
        kind: 'divider',
        tag: 'hr',
        style: isFreeform
          ? { position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${Math.max(40, w)}px`, height: '2px', border: '0', background: 'var(--ui-border-strong)', margin: '0' }
          : { width: '100%', height: '2px', border: '0', background: 'var(--ui-border-strong)', margin: '0' },
      };
    case 'text': {
      const textPos = isFreeform
        ? { position: 'absolute', left: `${x}px`, top: `${y}px`, 'min-width': `${Math.max(80, w)}px`, margin: '0', 'font-size': '1rem' }
        : { margin: '0', 'font-size': '1rem' };
      return {
        id: uid('nd'),
        name: 'Text',
        kind: 'text',
        tag: 'p',
        text: 'Double-click to edit',
        style: textPos,
      };
    }
    case 'button': {
      const bh = Math.max(44, h);
      const btnPos = isFreeform
        ? { position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${Math.max(96, w)}px`, 'min-height': `${bh}px` }
        : { 'min-height': `${bh}px` };
      return {
        id: uid('nd'),
        name: 'Button',
        kind: 'button',
        tag: 'button',
        text: 'Button',
        classes: ['ui-btn'],
        attrs: { type: 'button' },
        style: btnPos,
      };
    }
    case 'input': {
      const ih = Math.max(44, h);
      const inpPos = isFreeform
        ? { position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${Math.max(160, w)}px`, 'min-height': `${ih}px` }
        : { 'min-height': `${ih}px` };
      return {
        id: uid('nd'),
        name: 'Text input',
        kind: 'input',
        tag: 'input',
        classes: ['ui-input'],
        attrs: { type: 'text', placeholder: 'Enter text…', 'aria-label': 'Text input' },
        style: inpPos,
      };
    }
    default:
      return null;
  }
}

export function isFrameFreeform(frame) {
  if (!frame) return false;
  const disp = frame.style?.display;
  return !disp || disp === 'block';
}

export function presetByKey(key) {
  for (const g of PALETTE_GROUPS) {
    const hit = g.items.find(i => i.kind === key || i.label.toLowerCase() === String(key || '').toLowerCase());
    if (hit) return hit;
  }
  return null;
}

export function findNodePath(doc, nodeId) {
  for (const p of doc?.pages || []) {
    for (const f of p.frames || []) {
      const trail = walkPath(f.children || [], nodeId);
      if (trail) return { page: p, frame: f, trail };
    }
  }
  return null;
}

function walkPath(list, nodeId) {
  for (const n of list) {
    if (n.id === nodeId) return [n];
    if (n.children?.length) {
      const sub = walkPath(n.children, nodeId);
      if (sub) return [n, ...sub];
    }
  }
  return null;
}

export function isDescendant(node, candidateId) {
  if (!node?.children?.length) return false;
  for (const c of node.children) {
    if (c.id === candidateId || isDescendant(c, candidateId)) return true;
  }
  return false;
}

export function moveNodeRelative(doc, dragNodeId, targetFrameId, targetNodeId, position = 'after') {
  if (!dragNodeId || dragNodeId === targetNodeId) return false;
  const src = findNode(doc, dragNodeId);
  if (!src) return false;
  if (targetNodeId && isDescendant(src.node, targetNodeId)) return false;

  const [moving] = src.list.splice(src.index, 1);

  if (!targetNodeId) {
    const f = findFrame(doc, targetFrameId)?.frame;
    if (!f) {
      src.list.splice(src.index, 0, moving);
      return false;
    }
    f.children = [...(f.children || []), moving];
    return true;
  }

  const dst = findNode(doc, targetNodeId);
  if (!dst) {
    src.list.splice(src.index, 0, moving);
    return false;
  }
  if (position === 'inside' && canAcceptChildren(dst.node)) {
    dst.node.children = [...(dst.node.children || []), moving];
    return true;
  }
  const idx = position === 'before' ? dst.index : dst.index + 1;
  dst.list.splice(idx, 0, moving);
  return true;
}

export function insertNodeRelative(doc, newNode, targetFrameId, targetNodeId, position = 'after') {
  if (!targetNodeId) {
    const f = findFrame(doc, targetFrameId)?.frame;
    if (!f) return false;
    f.children = [...(f.children || []), newNode];
    return true;
  }
  const dst = findNode(doc, targetNodeId);
  if (!dst) return false;
  if (position === 'inside' && canAcceptChildren(dst.node)) {
    dst.node.children = [...(dst.node.children || []), newNode];
    return true;
  }
  const idx = position === 'before' ? dst.index : dst.index + 1;
  dst.list.splice(idx, 0, newNode);
  return true;
}

export function wrapNodeInContainer(doc, nodeId, kind) {
  const hit = findNode(doc, nodeId);
  if (!hit) return null;
  const wrappers = {
    card: { name: 'Card', kind: 'card', tag: 'section', classes: ['ui-card', 'ui-stack'], style: { display: 'flex', 'flex-direction': 'column', gap: 'var(--ui-space-3)' } },
    row: { name: 'Row', kind: 'row', tag: 'div', classes: ['ui-row'], style: { display: 'flex', 'flex-direction': 'row', gap: 'var(--ui-space-3)', 'align-items': 'center' } },
    stack: { name: 'Stack', kind: 'stack', tag: 'div', classes: ['ui-stack'], style: { display: 'flex', 'flex-direction': 'column', gap: 'var(--ui-space-3)' } },
  };
  const base = wrappers[kind] || wrappers.stack;
  const wrapper = { id: uid('nd'), ...base, children: [hit.node] };
  hit.list.splice(hit.index, 1, wrapper);
  return wrapper.id;
}

export function slugifyTag(name) {
  const stem = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!stem) return 'ui-component';
  return stem.includes('-') ? stem : `ui-${stem}`;
}

export function findComponent(doc, compId) {
  return (doc?.components || []).find(c => c.id === compId) || null;
}

export function countComponentInstances(doc, comp) {
  if (!doc || !comp) return 0;
  let n = 0;
  const walk = list => {
    for (const node of list || []) {
      if (node.attrs?.['data-component-id'] === comp.id || (comp.tag && node.tag === comp.tag)) n++;
      if (node.children?.length) walk(node.children);
    }
  };
  for (const p of doc.pages || []) {
    for (const f of p.frames || []) walk(f.children);
  }
  return n;
}

export function findNodeInComponent(comp, nodeId) {
  if (!comp?.template) return null;
  if (comp.template.id === nodeId) return { parent: null, list: null, node: comp.template, index: 0, isRoot: true };
  return findInCompList(comp.template, comp.template.children || [], nodeId);
}

function findInCompList(parent, list, nodeId) {
  for (let i = 0; i < list.length; i++) {
    const node = list[i];
    if (node.id === nodeId) return { parent, list, node, index: i, isRoot: false };
    if (node.children?.length) {
      const hit = findInCompList(node, node.children, nodeId);
      if (hit) return hit;
    }
  }
  return null;
}

export function instantiateComponent(comp) {
  const node = cloneNodeWithFreshIds(comp.template);
  node.name = comp.name;
  node.kind = 'lit-component';
  node.tag = comp.tag;
  node.attrs = { ...(node.attrs || {}), ...(comp.props || {}), 'data-component-id': comp.id };
  return node;
}

export function makeComponentFromNode(doc, nodeId, name, tag, description = '') {
  const hit = findNode(doc, nodeId);
  if (!hit) return null;
  const cleanName = (name || hit.node.name || 'Custom Component').trim();
  const cleanTag = slugifyTag(tag || cleanName);
  const template = cloneNodeWithFreshIds(hit.node);
  template.name = cleanName;
  if (template.attrs) delete template.attrs['data-component-id'];
  const comp = {
    id: uid('cmp'),
    name: cleanName,
    tag: cleanTag,
    description: description.trim(),
    props: {},
    template,
  };
  doc.components = [...(doc.components || []), comp];
  hit.node.kind = 'lit-component';
  hit.node.tag = cleanTag;
  hit.node.attrs = { ...(hit.node.attrs || {}), 'data-component-id': comp.id };
  return comp;
}

export function syncComponentInstances(doc, compId) {
  const comp = findComponent(doc, compId);
  if (!comp) return 0;
  let updated = 0;
  const walk = list => {
    for (let i = 0; i < (list || []).length; i++) {
      const cur = list[i];
      if (cur.attrs?.['data-component-id'] === comp.id || (comp.tag && cur.tag === comp.tag)) {
        const fresh = instantiateComponent(comp);
        fresh.id = cur.id;
        if (cur.interaction) fresh.interaction = cur.interaction;
        list[i] = fresh;
        updated++;
      } else if (cur.children?.length) {
        walk(cur.children);
      }
    }
  };
  for (const p of doc.pages || []) {
    for (const f of p.frames || []) walk(f.children);
  }
  return updated;
}

export function buildComponentWorkbenchDoc(doc, compId, theme = 'light', width = 440) {
  const comp = findComponent(doc, compId);
  if (!comp) return null;
  return {
    ...doc,
    pages: [{
      id: '__comp_page__',
      name: comp.name,
      frames: [{
        id: '__comp_frame__',
        name: `❖ ${comp.name} (<${comp.tag}>)`,
        x: 40,
        y: 40,
        width,
        height: 360,
        theme,
        background: 'var(--ui-surface-ground)',
        style: {
          display: 'flex',
          'flex-direction': 'column',
          gap: 'var(--ui-space-4)',
          padding: 'var(--ui-space-6)',
        },
        children: [comp.template],
      }],
    }],
    comments: [],
  };
}

export function findBlock(lib, blockId) {
  return (lib?.blocks || []).find(b => b.id === blockId) || null;
}

export function findNodeInBlock(block, nodeId) {
  if (!block?.template) return null;
  if (block.template.id === nodeId) return { parent: null, list: null, node: block.template, index: 0, isRoot: true };
  return findInCompList(block.template, block.template.children || [], nodeId);
}

export function instantiateBlock(block) {
  return cloneNodeWithFreshIds(block.template);
}

export function makeBlockFromNode(node, name, group = 'Custom', description = '') {
  const cleanName = (name || node?.name || 'Custom Block').trim();
  const template = cloneNodeWithFreshIds(node);
  template.name = cleanName;
  if (template.attrs) delete template.attrs['data-component-id'];
  return {
    id: uid('blk'),
    group: (group || 'Custom').trim() || 'Custom',
    name: cleanName,
    description: (description || '').trim(),
    template,
  };
}

export function buildBlockWorkbenchDoc(doc, block, theme = 'light', width = 440) {
  if (!block) return null;
  return {
    ...(doc || { id: 'blocks', version: 1 }),
    pages: [{
      id: '__block_page__',
      name: block.name,
      frames: [{
        id: '__block_frame__',
        name: `▦ ${block.name} (${block.group})`,
        x: 40,
        y: 40,
        width,
        height: 360,
        theme,
        background: 'var(--ui-surface-ground)',
        style: {
          display: 'flex',
          'flex-direction': 'column',
          gap: 'var(--ui-space-4)',
          padding: 'var(--ui-space-6)',
        },
        children: [block.template],
      }],
    }],
    comments: [],
  };
}
