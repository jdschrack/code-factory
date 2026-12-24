import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { VTEmulator, keyToSequence } = require('../../static/terminal.js');

test('VTEmulator handles delayed auto-wrap, cursor movement, erase, and split escape sequences', () => {
  const replies = [];
  let title = '';
  const vt = new VTEmulator(10, 4, {
    onReply: r => replies.push(r),
    onTitle: t => { title = t; },
  });

  // Delayed wrap at col 10: writing 10 chars must NOT scroll or advance row until 11th printable char.
  vt.feed('0123456789');
  assert.equal(vt.row, 0);
  assert.equal(vt.col, 9);
  assert.equal(vt.pendingWrap, true);
  assert.equal(vt.lineText(0), '0123456789');

  // Split CSI sequence across two feed() chunks + DSR cursor report + OSC title.
  vt.feed('\r\nhello\x1b[2;');
  vt.feed('4HXY\x1b[6n\x1b]0;host:~/factory\x07');
  assert.equal(vt.lineText(1), 'helXY');
  assert.deepEqual(replies, ['\x1b[2;6R']);
  assert.equal(title, 'host:~/factory');
});

test('VTEmulator isolates alternate screen buffer, scrollback, DEC box-drawing, and SGR colors', () => {
  const vt = new VTEmulator(12, 3);
  vt.feed('line-1\r\nline-2\r\nline-3\r\nline-4');
  assert.equal(vt.scrollback.length, 1);
  assert.equal(vt.scrollback[0].map(c => c.ch).join('').trim(), 'line-1');
  assert.equal(vt.lineText(2), 'line-4');

  // Enter alternate screen (?1049h), draw box + truecolor + 256-color, then exit (?1049l).
  vt.feed('\x1b[?1049h\x1b(0lqqk\x1b(B\r\n\x1b[1;38;5;196;48;2;10;20;30mTUI\x1b[0m');
  assert.equal(vt.altActive, true);
  assert.equal(vt.lineText(0), '┌──┐');
  assert.equal(vt.lineText(1), 'TUI');
  assert.equal(vt.grid[1][0].fg, 'rgb(255,0,0)');
  assert.equal(vt.grid[1][0].bg, 'rgb(10,20,30)');
  assert.equal(vt.scrollback.length, 1); // alternate screen never pollutes scrollback

  vt.feed('\x1b[?1049l');
  assert.equal(vt.altActive, false);
  assert.equal(vt.lineText(0), 'line-2');
  assert.equal(vt.lineText(2), 'line-4');
});

test('VTEmulator supports scroll regions, insert/delete lines, and resize reflow', () => {
  const vt = new VTEmulator(8, 4);
  vt.feed('HEAD\r\nr1\r\nr2\r\nFOOT');
  // Set scroll region to rows 2..3 (1-based) and scroll inside it.
  vt.feed('\x1b[2;3r\x1b[3;1H\nnew');
  assert.equal(vt.lineText(0), 'HEAD');
  assert.equal(vt.lineText(1), 'r2');
  assert.equal(vt.lineText(2), 'new');
  assert.equal(vt.lineText(3), 'FOOT');

  vt.resize(16, 6);
  assert.equal(vt.cols, 16);
  assert.equal(vt.rows, 6);
  assert.equal(vt.lineText(0), 'HEAD');
});

test('keyToSequence encodes control keys, application cursor mode, and preserves Alt+1..9', () => {
  const ev = (key, extra = {}) => ({ key, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...extra });
  assert.equal(keyToSequence(ev('c', { ctrlKey: true })), '\x03');
  assert.equal(keyToSequence(ev('d', { ctrlKey: true })), '\x04');
  assert.equal(keyToSequence(ev('ArrowUp'), false), '\x1b[A');
  assert.equal(keyToSequence(ev('ArrowUp'), true), '\x1bOA');
  assert.equal(keyToSequence(ev('ArrowRight', { ctrlKey: true }), false), '\x1b[1;5C');
  assert.equal(keyToSequence(ev('Tab', { shiftKey: true })), '\x1b[Z');
  assert.equal(keyToSequence(ev('9', { altKey: true })), null);
  assert.equal(keyToSequence(ev('b', { altKey: true })), '\x1bb');
});
