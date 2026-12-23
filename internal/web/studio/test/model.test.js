import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANVAS_TOOLS,
  PALETTE_GROUPS,
  buildComponentWorkbenchDoc,
  cloneNodeWithFreshIds,
  countComponentInstances,
  createDrawnNode,
  findFrame,
  findNode,
  findNodePath,
  insertNodeRelative,
  instantiateComponent,
  isFrameFreeform,
  makeComponentFromNode,
  moveNodeRelative,
  nextFramePosition,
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
