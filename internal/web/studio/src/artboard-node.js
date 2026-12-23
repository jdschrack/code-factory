// Safe live DOM renderer for design nodes inside artboards and Prototype Preview.
// Constructs semantic HTML/Lit elements directly without innerHTML so untrusted text can never inject markup.

const ALLOWED_HTML_TAGS = new Set([
  'div', 'section', 'article', 'main', 'header', 'footer', 'nav', 'aside',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span', 'strong', 'em', 'small',
  'label', 'a', 'button', 'input', 'textarea', 'select', 'option', 'ul', 'ol',
  'li', 'dl', 'dt', 'dd', 'hr', 'img', 'figure', 'figcaption', 'table',
  'thead', 'tbody', 'tr', 'th', 'td', 'form', 'fieldset', 'legend',
  'progress', 'time', 'code', 'pre', 'blockquote',
]);
const CUSTOM_TAG_RE = /^[a-z][a-z0-9]*-[a-z0-9-]+$/;
const VOID_TAGS = new Set(['hr', 'img', 'input', 'br']);
const ATTR_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_:-]{0,63}$/;
const CONTAINER_KINDS = new Set(['container', 'stack', 'row', 'grid', 'card', 'hero', 'topbar', 'tabbar', 'metric', 'lit-component']);

export const MIME_NODE = 'application/x-studio-node';
export const MIME_PRESET = 'application/x-studio-preset';
export const MIME_COMPONENT = 'application/x-studio-component';
export const MIME_BLOCK = 'application/x-studio-block';

export function safeTagName(node) {
  const t = String(node.tag || '').toLowerCase().trim();
  if (ALLOWED_HTML_TAGS.has(t) || CUSTOM_TAG_RE.test(t)) return t;
  return 'div';
}

function applySafeStyle(el, styleMap) {
  if (!styleMap || typeof styleMap !== 'object') return;
  for (const [prop, val] of Object.entries(styleMap)) {
    if (!val || typeof val !== 'string') continue;
    const lv = val.toLowerCase();
    if (/[;{}<>]/.test(val) || lv.includes('url(') || lv.includes('expression(') || lv.includes('javascript:')) continue;
    el.style.setProperty(prop, val);
  }
}

function applySafeAttrs(el, attrs, preview) {
  if (!attrs || typeof attrs !== 'object') return;
  for (const [k, v] of Object.entries(attrs)) {
    const name = k.toLowerCase().trim();
    if (!ATTR_NAME_RE.test(name)) continue;
    if (name.startsWith('on') || name === 'srcdoc' || name === 'style' || name === 'class') continue;
    const sv = String(v ?? '');
    const lv = sv.trim().toLowerCase();
    if ((name === 'href' || name === 'src' || name === 'action') &&
        (lv.startsWith('javascript:') || lv.startsWith('vbscript:') || lv.startsWith('data:text/html'))) {
      continue;
    }
    if (!preview && name === 'href') {
      el.setAttribute('data-href', sv);
      continue;
    }
    el.setAttribute(name, sv);
  }
}

/**
 * Renders a Frame's children into a real semantic DOM fragment.
 * In editor mode: clicks select, double-click edits text inline, drag-and-drop reorders/reparents,
 * and right-click opens the contextual canvas menu.
 */
export function buildNodeDOM(node, opts) {
  const {
    preview = false,
    selectedId = '',
    mode = 'design',
    activeTool = 'select',
    frameId = '',
    isFreeform = false,
    onSelect,
    onInlineEdit,
    onNavigate,
    onContextMenu,
    onDropOnNode,
    onFreeformDragStart,
    flashHotspots = false,
  } = opts;

  const tag = safeTagName(node);
  const el = document.createElement(tag);
  el.dataset.nodeId = node.id;
  el.dataset.frameId = frameId;
  if (node.kind) el.dataset.nodeKind = node.kind;
  if (Array.isArray(node.classes) && node.classes.length) {
    el.className = node.classes.join(' ');
  }
  applySafeAttrs(el, node.attrs, preview);
  applySafeStyle(el, node.style);

  if (node.kind === 'lit-component') {
    el.dataset.litTag = tag;
  }

  if (!VOID_TAGS.has(tag)) {
    if (node.text) {
      el.append(document.createTextNode(node.text));
    }
    for (const child of node.children || []) {
      el.append(buildNodeDOM(child, opts));
    }
  } else if (tag === 'input' && node.text) {
    el.value = node.text;
  }

  if (preview) {
    if (node.interaction) {
      el.dataset.interactive = 'true';
      el.style.cursor = 'pointer';
      if (flashHotspots) el.dataset.hotspotFlash = 'true';
      el.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        onNavigate?.(node.interaction, node);
      });
    } else if (tag === 'a') {
      el.addEventListener('click', e => e.preventDefault());
    }
  } else {
    if (node.id === selectedId) {
      el.dataset.studioSelected = 'true';
    }
    if (node.interaction) {
      el.dataset.hasLink = 'true';
    }
    if (mode === 'design' || mode === 'prototype') {
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        el.setAttribute('tabindex', '-1');
      }
      const isDrawingTool = activeTool && activeTool !== 'select' && activeTool !== 'hand';
      const isAbs = isFreeform || node.style?.position === 'absolute';

      el.addEventListener('click', e => {
        if (isDrawingTool) return;
        e.preventDefault();
        e.stopPropagation();
        onSelect?.(node.id);
      });
      el.addEventListener('contextmenu', e => {
        e.preventDefault();
        e.stopPropagation();
        onSelect?.(node.id);
        onContextMenu?.(e, frameId, node);
      });
      if (!VOID_TAGS.has(tag) && (!node.children || node.children.length === 0)) {
        el.addEventListener('dblclick', e => {
          if (isDrawingTool) return;
          e.preventDefault();
          e.stopPropagation();
          startInlineEdit(el, node, onInlineEdit);
        });
      }

      if (activeTool === 'select' && isAbs) {
        el.draggable = false;
        el.addEventListener('pointerdown', e => {
          if (e.button !== 0 || el.isContentEditable) return;
          e.stopPropagation();
          onSelect?.(node.id);
          onFreeformDragStart?.(e, el, frameId, node);
        });
      } else if (activeTool === 'select') {
        el.draggable = true;
        el.addEventListener('dragstart', e => {
          if (el.isContentEditable) {
            e.preventDefault();
            return;
          }
          e.stopPropagation();
          el.dataset.dragging = 'true';
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData(MIME_NODE, node.id);
        });
        el.addEventListener('dragend', () => {
          delete el.dataset.dragging;
        });
      }
      el.addEventListener('dragover', e => {
        const types = e.dataTransfer?.types || [];
        if (!types.includes(MIME_NODE) && !types.includes(MIME_PRESET) && !types.includes(MIME_COMPONENT) && !types.includes(MIME_BLOCK)) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = el.getBoundingClientRect();
        const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
        const canInside = !VOID_TAGS.has(tag) && CONTAINER_KINDS.has(node.kind);
        let pos = 'after';
        if (canInside && relY > 0.25 && relY < 0.75) pos = 'inside';
        else if (relY <= 0.5) pos = 'before';
        el.dataset.dropPos = pos;
      });
      el.addEventListener('dragleave', e => {
        if (e.currentTarget === e.target || !el.contains(e.relatedTarget)) {
          delete el.dataset.dropPos;
        }
      });
      el.addEventListener('drop', e => {
        const dragNodeId = e.dataTransfer?.getData(MIME_NODE);
        const presetKey = e.dataTransfer?.getData(MIME_PRESET);
        const componentId = e.dataTransfer?.getData(MIME_COMPONENT);
        const blockId = e.dataTransfer?.getData(MIME_BLOCK);
        if (!dragNodeId && !presetKey && !componentId && !blockId) return;
        e.preventDefault();
        e.stopPropagation();
        const pos = el.dataset.dropPos || 'after';
        delete el.dataset.dropPos;
        onDropOnNode?.({ dragNodeId, presetKey, componentId, blockId, targetFrameId: frameId, targetNodeId: node.id, position: pos });
      });
    }
  }

  return el;
}

export function startInlineEdit(el, node, onInlineEdit) {
  if (!onInlineEdit || !el) return;
  const orig = node.text || '';
  el.contentEditable = 'true';
  el.draggable = false;
  el.dataset.inlineEditing = 'true';
  el.focus();
  const range = document.createRange();
  range.selectNodeContents(el);
  const sel = el.getRootNode().getSelection?.() || window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);

  const finish = commit => {
    el.contentEditable = 'false';
    el.draggable = true;
    delete el.dataset.inlineEditing;
    el.removeEventListener('blur', onBlur);
    el.removeEventListener('keydown', onKey);
    if (commit) {
      const next = el.textContent ?? '';
      if (next !== orig) onInlineEdit(node.id, next);
    } else {
      el.textContent = orig;
    }
  };
  const onBlur = () => finish(true);
  const onKey = e => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      finish(false);
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      finish(true);
    }
  };
  el.addEventListener('blur', onBlur);
  el.addEventListener('keydown', onKey);
}
