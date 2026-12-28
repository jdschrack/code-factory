import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANVAS_TOOLS,
  INSERT_TOOLS,
  PALETTE_GROUPS,
  PRIMARY_TOOLS,
  buildComponentWorkbenchDoc,
  cloneNodeWithFreshIds,
  computeSmartPinCoords,
  countComponentInstances,
  createDrawnNode,
  findFrame,
  findNode,
  findNodePath,
  formatAuditRule,
  getCanvasTool,
  insertNodeRelative,
  instantiateComponent,
  isFrameFreeform,
  makeComponentFromNode,
  moveNodeRelative,
  nextFramePosition,
  nudgeNodeStyle,
  syncComponentInstances,
  wrapNodeInContainer,
} from '../src/model.js';

test('model helpers locate frames, nested nodes, and re-id clones', () => {
  const doc = {
    pages: [{
      id: 'pg_1',
      name: 'Main',
      frames: [{
        id: 'fr_1',
        x: 40,
        y: 40,
        width: 390,
        height: 844,
        children: [{
          id: 'nd_a',
          name: 'Card',
          kind: 'card',
          tag: 'section',
          children: [{ id: 'nd_b', name: 'Btn', kind: 'button', tag: 'button', text: 'Go' }],
        }],
      }],
    }],
  };

  assert.equal(findFrame(doc, 'fr_1')?.frame.width, 390);
  const hit = findNode(doc, 'nd_b');
  assert.equal(hit?.parent?.id, 'nd_a');
  assert.equal(hit?.node?.text, 'Go');

  const pos = nextFramePosition(doc.pages[0]);
  assert.equal(pos.x, 40 + 390 + 64);

  const copy = cloneNodeWithFreshIds(doc.pages[0].frames[0].children[0]);
  assert.notEqual(copy.id, 'nd_a');
  assert.notEqual(copy.children[0].id, 'nd_b');
});

test('palette presets produce valid Lit/HTML nodes', () => {
  const items = PALETTE_GROUPS.flatMap(g => g.items);
  assert.ok(items.length >= 12);
  for (const item of items) {
    const node = item.make();
    assert.ok(node.name && node.kind && node.tag);
  }
});

test('drag-drop move, relative insert, breadcrumbs, and wrap helpers', () => {
  const doc = {
    pages: [{
      id: 'pg_1',
      name: 'Main',
      frames: [{
        id: 'fr_1',
        children: [
          { id: 'nd_1', name: 'First', kind: 'text', tag: 'p', text: 'A' },
          { id: 'nd_2', name: 'Card', kind: 'card', tag: 'section', children: [] },
        ],
      }],
    }],
  };

  assert.equal(moveNodeRelative(doc, 'nd_1', 'fr_1', 'nd_2', 'inside'), true);
  assert.equal(doc.pages[0].frames[0].children.length, 1);
  assert.equal(doc.pages[0].frames[0].children[0].children[0].id, 'nd_1');

  const trail = findNodePath(doc, 'nd_1');
  assert.deepEqual(trail.trail.map(n => n.id), ['nd_2', 'nd_1']);

  assert.equal(insertNodeRelative(doc, { id: 'nd_3', name: 'Btn', kind: 'button', tag: 'button' }, 'fr_1', 'nd_1', 'after'), true);
  assert.deepEqual(doc.pages[0].frames[0].children[0].children.map(n => n.id), ['nd_1', 'nd_3']);

  const wrapId = wrapNodeInContainer(doc, 'nd_3', 'row');
  assert.ok(wrapId);
  assert.equal(findNode(doc, 'nd_3')?.parent?.id, wrapId);
});

test('project component extraction, workbench view, instantiation, and instance sync', () => {
  const doc = {
    id: 'demo',
    pages: [{
      id: 'pg_1',
      name: 'Main',
      frames: [{
        id: 'fr_1',
        children: [{
          id: 'nd_card',
          name: 'Alert Card',
          kind: 'card',
          tag: 'section',
          classes: ['ui-card'],
          children: [{ id: 'nd_txt', name: 'Text', kind: 'text', tag: 'p', text: 'Original' }],
        }],
      }],
    }],
    components: [],
  };

  const comp = makeComponentFromNode(doc, 'nd_card', 'Alert Card', 'ui-alert-card', 'Reusable alert');
  assert.equal(comp.tag, 'ui-alert-card');
  assert.equal(countComponentInstances(doc, comp), 1);

  const wb = buildComponentWorkbenchDoc(doc, comp.id, 'dark', 420);
  assert.equal(wb.pages[0].frames[0].theme, 'dark');
  assert.equal(wb.pages[0].frames[0].children[0].id, comp.template.id);

  // Add a second instance and edit the component template, then sync.
  doc.pages[0].frames[0].children.push(instantiateComponent(comp));
  assert.equal(countComponentInstances(doc, comp), 2);
  comp.template.children[0].text = 'Updated';
  assert.equal(syncComponentInstances(doc, comp.id), 2);
  assert.equal(doc.pages[0].frames[0].children[0].children[0].text, 'Updated');
  assert.equal(doc.pages[0].frames[0].children[1].children[0].text, 'Updated');
});

test('freeform drawing tools create positioned nodes cleanly', () => {
  assert.ok(CANVAS_TOOLS.length >= 10);
  assert.equal(isFrameFreeform({ style: { display: 'block', position: 'relative' } }), true);
  assert.equal(isFrameFreeform({ style: { display: 'flex', 'flex-direction': 'column' } }), false);

  const rect = createDrawnNode('rect', { x: 20, y: 32, width: 240, height: 120 }, true);
  assert.equal(rect.style.position, 'absolute');
  assert.equal(rect.style.left, '20px');
  assert.equal(rect.style.width, '240px');

  const circle = createDrawnNode('ellipse', { x: 10, y: 10, width: 64, height: 64 }, true);
  assert.equal(circle.style['border-radius'], '999px');

  const btn = createDrawnNode('button', { x: 12, y: 12, width: 100, height: 30 }, true);
  assert.equal(btn.style['min-height'], '44px');
});

test('canvas tool grouping, audit rule labels, smart pin coordinates, and freeform nudging', () => {
  assert.deepEqual(PRIMARY_TOOLS.map(t => t.id), ['select', 'hand', 'frame', 'text', 'pin']);
  assert.deepEqual(INSERT_TOOLS.map(t => t.id), ['rect', 'ellipse', 'line', 'button', 'input']);
  assert.equal(getCanvasTool('button').label, 'Button');
  assert.ok(getCanvasTool('button').actionHint.length > 0);
  assert.equal(getCanvasTool('unknown').id, 'select');

  assert.equal(formatAuditRule('touch-target'), 'Touch target too small');
  assert.equal(formatAuditRule('a11y-label'), 'Missing accessible label');
  assert.equal(formatAuditRule('design-tokens'), 'Hardcoded color');
  assert.equal(formatAuditRule('prototype-link'), 'Broken prototype link');
  assert.equal(formatAuditRule('open-comment'), 'Open comment pin');
  assert.equal(formatAuditRule('custom-contrast-check'), 'Custom contrast check');

  const doc = {
    pages: [{
      id: 'pg_1',
      name: 'Main',
      frames: [
        { id: 'fr_1', x: 100, y: 80, width: 390, height: 844, children: [] },
        {
          id: 'fr_2',
          x: 600,
          y: 120,
          width: 400,
          height: 800,
          children: [{ id: 'nd_free', style: { position: 'absolute', left: '50px', top: '90px' } }],
        },
      ],
    }],
    comments: [{ id: 'c1', frame_id: 'fr_1', x: 148, y: 128 }],
  };

  // Frame with 1 existing pin staggers by 28px so new pins do not overlap.
  assert.deepEqual(computeSmartPinCoords(doc, 'pg_1', 'fr_1', ''), { x: 176, y: 156 });
  // Freeform node selected uses node coordinates relative to its frame.
  assert.deepEqual(computeSmartPinCoords(doc, 'pg_1', 'fr_2', 'nd_free'), { x: 674, y: 234 });
  // Empty doc falls back safely.
  assert.deepEqual(computeSmartPinCoords({ pages: [] }, '', '', ''), { x: 60, y: 60 });

  assert.deepEqual(
    nudgeNodeStyle({ style: { position: 'absolute', left: '20px', top: '40px' } }, 16, -4),
    { position: 'absolute', left: '36px', top: '36px' },
  );
  assert.deepEqual(
    nudgeNodeStyle({ style: {} }, -4, 4),
    { position: 'absolute', left: '-4px', top: '4px' },
  );
});
