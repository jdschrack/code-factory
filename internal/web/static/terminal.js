'use strict';

// Interactive host PTY terminal tab and self-contained VT100/xterm emulator.
(() => {
  const SCROLLBACK_MAX = 2000;

  // Attribute bitflags on each cell.
  const F_BOLD = 1;
  const F_DIM = 2;
  const F_ITALIC = 4;
  const F_UNDER = 8;
  const F_INVERSE = 16;
  const F_HIDDEN = 32;
  const F_STRIKE = 64;

  // DEC Special Graphics (ESC ( 0) box-drawing map for 0x60..0x7e.
  const DEC_GRAPHICS = {
    '`': '◆', a: '▒', b: '␉', c: '␌', d: '␍', e: '␊', f: '°', g: '±',
    h: '␤', i: '␋', j: '┘', k: '┐', l: '┌', m: '└', n: '┼', o: '⎺',
    p: '⎻', q: '─', r: '⎼', s: '⎽', t: '├', u: '┤', v: '┴', w: '┬',
    x: '│', y: '≤', z: '≥', '{': 'π', '|': '≠', '}': '£', '~': '·',
  };

  function charWidth(cp) {
    if (cp < 0x1100) return 1;
    if (
      (cp >= 0x1100 && cp <= 0x115f) ||
      cp === 0x2329 || cp === 0x232a ||
      (cp >= 0x2e80 && cp <= 0xa4cf && cp !== 0x303f) ||
      (cp >= 0xac00 && cp <= 0xd7a3) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe10 && cp <= 0xfe19) ||
      (cp >= 0xfe30 && cp <= 0xfe6f) ||
      (cp >= 0xff00 && cp <= 0xff60) ||
      (cp >= 0xffe0 && cp <= 0xffe6) ||
      (cp >= 0x1f300 && cp <= 0x1faff) ||
      (cp >= 0x20000 && cp <= 0x3fffd)
    ) {
      return 2;
    }
    return 1;
  }

  function xterm256Hex(n) {
    if (n < 16) return `var(--term-c${n})`;
    if (n >= 232) {
      const v = 8 + (n - 232) * 10;
      return `rgb(${v},${v},${v})`;
    }
    const idx = n - 16;
    const steps = [0, 95, 135, 175, 215, 255];
    const r = steps[Math.floor(idx / 36) % 6];
    const g = steps[Math.floor(idx / 6) % 6];
    const b = steps[idx % 6];
    return `rgb(${r},${g},${b})`;
  }

  function blankCell(fg = null, bg = null, flags = 0) {
    return { ch: ' ', fg, bg, flags, w: 1 };
  }

  function makeLine(cols, bg = null) {
    const line = new Array(cols);
    for (let i = 0; i < cols; i++) line[i] = blankCell(null, bg, 0);
    return line;
  }

  class VTEmulator {
    constructor(cols = 80, rows = 24, opts = {}) {
      this.cols = Math.max(2, cols);
      this.rows = Math.max(1, rows);
      this.onReply = opts.onReply || null;
      this.onTitle = opts.onTitle || null;
      this.onBell = opts.onBell || null;
      this.onClipboard = opts.onClipboard || null;
      this.reset();
    }

    reset() {
      this.normalGrid = Array.from({ length: this.rows }, () => makeLine(this.cols));
      this.altGrid = Array.from({ length: this.rows }, () => makeLine(this.cols));
      this.scrollback = [];
      this.viewOffset = 0;
      this.altActive = false;
      this.grid = this.normalGrid;

      this.row = 0;
      this.col = 0;
      this.pendingWrap = false;
      this.fg = null;
      this.bg = null;
      this.flags = 0;
      this.g0Graphics = false;
      this.g1Graphics = false;
      this.useG1 = false;

      this.scrollTop = 0;
      this.scrollBottom = this.rows - 1;

      this.autoWrap = true;
      this.originMode = false;
      this.cursorVisible = true;
      this.appCursor = false;
      this.bracketedPaste = false;
      this.mouseMode = 0; // 0, 1000, 1002, 1003
      this.mouseSGR = false;

      this.savedNormal = null;
      this.savedAlt = null;
      this.lastChar = ' ';
      this.title = '';

      this.state = 'ground';
      this.csiBuf = '';
      this.oscBuf = '';
      this.escInt = '';
      this.dirtyAll = true;
    }

    bceLine() {
      return makeLine(this.cols, this.bg);
    }

    bceCell() {
      return blankCell(null, this.bg, 0);
    }

    saveCursor() {
      const snap = {
        row: this.row, col: this.col, pendingWrap: this.pendingWrap,
        fg: this.fg, bg: this.bg, flags: this.flags,
        g0Graphics: this.g0Graphics, g1Graphics: this.g1Graphics, useG1: this.useG1,
        originMode: this.originMode,
      };
      if (this.altActive) this.savedAlt = snap;
      else this.savedNormal = snap;
    }

    restoreCursor() {
      const snap = this.altActive ? this.savedAlt : this.savedNormal;
      if (!snap) {
        this.row = 0;
        this.col = 0;
        this.pendingWrap = false;
        return;
      }
      this.row = Math.min(snap.row, this.rows - 1);
      this.col = Math.min(snap.col, this.cols - 1);
      this.pendingWrap = snap.pendingWrap;
      this.fg = snap.fg;
      this.bg = snap.bg;
      this.flags = snap.flags;
      this.g0Graphics = snap.g0Graphics;
      this.g1Graphics = snap.g1Graphics;
      this.useG1 = snap.useG1;
      this.originMode = snap.originMode;
    }

    resize(cols, rows) {
      cols = Math.max(2, cols);
      rows = Math.max(1, rows);
      if (cols === this.cols && rows === this.rows) return;

      const resizeGrid = (grid, isNormal) => {
        // Adjust column width on existing rows.
        for (let r = 0; r < grid.length; r++) {
          const line = grid[r];
          if (cols > line.length) {
            while (line.length < cols) line.push(blankCell());
          } else if (cols < line.length) {
            if (line[cols - 1]?.w === 2) line[cols - 1] = blankCell();
            line.length = cols;
          }
        }
        if (rows > grid.length) {
          while (grid.length < rows) {
            if (isNormal && this.scrollback.length > 0) {
              const restored = this.scrollback.pop();
              while (restored.length < cols) restored.push(blankCell());
              if (restored.length > cols) restored.length = cols;
              grid.unshift(restored);
              if (!this.altActive) this.row = Math.min(rows - 1, this.row + 1);
            } else {
              grid.push(makeLine(cols));
            }
          }
        } else if (rows < grid.length) {
          while (grid.length > rows) {
            // Trim trailing blank rows first before pushing top rows into scrollback.
            const last = grid[grid.length - 1];
            const lastBlank = last.every(c => c.ch === ' ' && !c.bg && !(c.flags & F_INVERSE));
            if (lastBlank && grid.length - 1 > this.row) {
              grid.pop();
            } else {
              const top = grid.shift();
              if (isNormal) {
                this.scrollback.push(top);
                if (this.scrollback.length > SCROLLBACK_MAX) this.scrollback.shift();
              }
              if ((isNormal && !this.altActive) || (!isNormal && this.altActive)) {
                this.row = Math.max(0, this.row - 1);
              }
            }
          }
        }
      };

      resizeGrid(this.normalGrid, true);
      resizeGrid(this.altGrid, false);
      this.cols = cols;
      this.rows = rows;
      this.grid = this.altActive ? this.altGrid : this.normalGrid;
      this.scrollTop = 0;
      this.scrollBottom = rows - 1;
      this.row = Math.min(Math.max(0, this.row), rows - 1);
      this.col = Math.min(Math.max(0, this.col), cols - 1);
      this.pendingWrap = false;
      this.viewOffset = Math.min(this.viewOffset, this.scrollback.length);
      this.dirtyAll = true;
    }

    scrollRegionUp(n = 1) {
      const top = this.scrollTop;
      const bot = this.scrollBottom;
      const count = Math.min(n, bot - top + 1);
      for (let i = 0; i < count; i++) {
        const removed = this.grid.splice(top, 1)[0];
        if (!this.altActive && top === 0) {
          this.scrollback.push(removed);
          if (this.scrollback.length > SCROLLBACK_MAX) this.scrollback.shift();
          else if (this.viewOffset > 0) this.viewOffset = Math.min(this.scrollback.length, this.viewOffset + 1);
        }
        this.grid.splice(bot, 0, this.bceLine());
      }
      this.dirtyAll = true;
    }

    scrollRegionDown(n = 1) {
      const top = this.scrollTop;
      const bot = this.scrollBottom;
      const count = Math.min(n, bot - top + 1);
      for (let i = 0; i < count; i++) {
        this.grid.splice(bot, 1);
        this.grid.splice(top, 0, this.bceLine());
      }
      this.dirtyAll = true;
    }

    lineFeed() {
      this.pendingWrap = false;
      if (this.row === this.scrollBottom) {
        this.scrollRegionUp(1);
      } else if (this.row < this.rows - 1) {
        this.row++;
      }
    }

    reverseIndex() {
      this.pendingWrap = false;
      if (this.row === this.scrollTop) {
        this.scrollRegionDown(1);
      } else if (this.row > 0) {
        this.row--;
      }
    }

    putChar(ch) {
      const graphics = this.useG1 ? this.g1Graphics : this.g0Graphics;
      if (graphics && DEC_GRAPHICS[ch]) ch = DEC_GRAPHICS[ch];
      const w = charWidth(ch.codePointAt(0));

      if (this.pendingWrap) {
        if (this.autoWrap) {
          this.col = 0;
          this.lineFeed();
        } else {
          this.pendingWrap = false;
        }
      }
      if (w === 2 && this.col === this.cols - 1) {
        this.grid[this.row][this.col] = this.bceCell();
        if (this.autoWrap) {
          this.col = 0;
          this.lineFeed();
        }
      }

      const line = this.grid[this.row];
      // Clear broken wide-character halves if overwriting part of a 2-col glyph.
      if (line[this.col]?.w === 0 && this.col > 0) {
        line[this.col - 1] = blankCell(line[this.col - 1].fg, line[this.col - 1].bg, line[this.col - 1].flags);
      }
      if (line[this.col]?.w === 2 && this.col + 1 < this.cols) {
        line[this.col + 1] = blankCell(line[this.col].fg, line[this.col].bg, line[this.col].flags);
      }

      line[this.col] = { ch, fg: this.fg, bg: this.bg, flags: this.flags, w };
      if (w === 2 && this.col + 1 < this.cols) {
        if (line[this.col + 1]?.w === 2 && this.col + 2 < this.cols) {
          line[this.col + 2] = blankCell();
        }
        line[this.col + 1] = { ch: '', fg: this.fg, bg: this.bg, flags: this.flags, w: 0 };
      }

      this.lastChar = ch;
      const advance = w === 2 ? 2 : 1;
      if (this.col + advance >= this.cols) {
        this.col = this.cols - 1;
        this.pendingWrap = this.autoWrap;
      } else {
        this.col += advance;
      }
      this.dirtyAll = true;
    }

    feed(data) {
      for (const ch of data) {
        const code = ch.codePointAt(0);
        if (this.state === 'osc') {
          if (code === 0x07) {
            this.handleOSC(this.oscBuf);
            this.state = 'ground';
          } else if (code === 0x1b) {
            this.state = 'osc_esc';
          } else if (code === 0x18 || code === 0x1a) {
            this.state = 'ground';
          } else if (this.oscBuf.length < 16384) {
            this.oscBuf += ch;
          }
          continue;
        }
        if (this.state === 'osc_esc') {
          if (ch === '\\') this.handleOSC(this.oscBuf);
          this.state = 'ground';
          continue;
        }
        if (this.state === 'dcs') {
          if (code === 0x07 || code === 0x18 || code === 0x1a) this.state = 'ground';
          else if (code === 0x1b) this.state = 'dcs_esc';
          continue;
        }
        if (this.state === 'dcs_esc') {
          this.state = ch === '\\' ? 'ground' : 'dcs';
          continue;
        }

        // C0 controls execute even in the middle of ESC/CSI sequences in real VT100 hardware.
        if (code < 0x20 || code === 0x7f) {
          this.handleC0(code);
          continue;
        }

        if (this.state === 'ground') {
          this.putChar(ch);
        } else if (this.state === 'esc') {
          this.handleEsc(ch);
        } else if (this.state === 'esc_int') {
          if (code >= 0x20 && code <= 0x2f) {
            this.escInt += ch;
          } else {
            this.handleEscIntermediate(this.escInt, ch);
            this.state = 'ground';
          }
        } else if (this.state === 'csi') {
          if (code >= 0x40 && code <= 0x7e) {
            this.handleCSI(this.csiBuf, ch);
            this.state = 'ground';
          } else if (this.csiBuf.length < 256) {
            this.csiBuf += ch;
          } else {
            this.state = 'ground';
          }
        }
      }
    }

    handleC0(code) {
      switch (code) {
        case 0x07: // BEL
          this.onBell?.();
          break;
        case 0x08: // BS
          this.pendingWrap = false;
          if (this.col > 0) this.col--;
          break;
        case 0x09: // HT
          this.pendingWrap = false;
          this.col = Math.min(this.cols - 1, (Math.floor(this.col / 8) + 1) * 8);
          break;
        case 0x0a: // LF
        case 0x0b: // VT
        case 0x0c: // FF
          this.lineFeed();
          break;
        case 0x0d: // CR
          this.pendingWrap = false;
          this.col = 0;
          break;
        case 0x0e: // SO (shift out -> G1)
          this.useG1 = true;
          break;
        case 0x0f: // SI (shift in -> G0)
          this.useG1 = false;
          break;
        case 0x18: // CAN
        case 0x1a: // SUB
          this.state = 'ground';
          break;
        case 0x1b: // ESC
          this.state = 'esc';
          this.escInt = '';
          break;
      }
    }

    handleEsc(ch) {
      const code = ch.charCodeAt(0);
      if (code >= 0x20 && code <= 0x2f) {
        this.escInt = ch;
        this.state = 'esc_int';
        return;
      }
      this.state = 'ground';
      switch (ch) {
        case '[':
          this.state = 'csi';
          this.csiBuf = '';
          break;
        case ']':
          this.state = 'osc';
          this.oscBuf = '';
          break;
        case 'P':
        case 'X':
        case '^':
        case '_':
          this.state = 'dcs';
          break;
        case '7':
          this.saveCursor();
          break;
        case '8':
          this.restoreCursor();
          break;
        case 'D':
          this.lineFeed();
          break;
        case 'E':
          this.col = 0;
          this.lineFeed();
          break;
        case 'M':
          this.reverseIndex();
          break;
        case 'c':
          this.reset();
          break;
      }
    }

    handleEscIntermediate(inter, finalCh) {
      if (inter === '(') this.g0Graphics = finalCh === '0';
      else if (inter === ')') this.g1Graphics = finalCh === '0';
      else if (inter === '#' && finalCh === '8') {
        // DECALN screen alignment test: fill screen with 'E'.
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) this.grid[r][c] = { ch: 'E', fg: null, bg: null, flags: 0, w: 1 };
        }
        this.dirtyAll = true;
      }
    }

    handleOSC(raw) {
      const semi = raw.indexOf(';');
      if (semi < 0) return;
      const cmd = raw.slice(0, semi);
      const arg = raw.slice(semi + 1);
      if (cmd === '0' || cmd === '1' || cmd === '2') {
        this.title = arg;
        this.onTitle?.(arg);
      } else if (cmd === '52') {
        const s2 = arg.indexOf(';');
        const b64 = s2 >= 0 ? arg.slice(s2 + 1) : arg;
        if (b64 && b64 !== '?') {
          try {
            const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
            const text = new TextDecoder().decode(bytes);
            this.onClipboard?.(text);
          } catch { /* malformed base64 */ }
        }
      }
    }

    handleCSI(raw, finalCh) {
      let prefix = '';
      let body = raw;
      if (body && '?><=!'.includes(body[0])) {
        prefix = body[0];
        body = body.slice(1);
      }
      // Strip trailing intermediate bytes (0x20..0x2f), e.g. `CSI 2 SP q` cursor style.
      let inter = '';
      while (body && body.charCodeAt(body.length - 1) >= 0x20 && body.charCodeAt(body.length - 1) <= 0x2f) {
        inter = body[body.length - 1] + inter;
        body = body.slice(0, -1);
      }
      if (inter) return; // cursor shape `SP q`, soft reset `! p`, etc.

      // Normalize colon sub-parameters (e.g. 38:2:r:g:b or 4:3) into semicolons for SGR.
      const parts = body === '' ? [] : body.replaceAll(':', ';').split(';').map(s => (s === '' ? 0 : parseInt(s, 10) || 0));
      const p = (i, def = 1) => (parts[i] > 0 ? parts[i] : def);
      const p0 = (i, def = 0) => (parts[i] !== undefined ? parts[i] : def);

      if (prefix === '?') {
        if (finalCh === 'h' || finalCh === 'l') {
          const on = finalCh === 'h';
          for (const mode of parts) this.setPrivateMode(mode, on);
        }
        return;
      }
      if (prefix === '>') {
        if (finalCh === 'c') this.onReply?.('\x1b[>0;10;1c');
        return;
      }
      if (prefix) return;

      switch (finalCh) {
        case 'A': // CUU
          this.pendingWrap = false;
          this.row = Math.max(this.row >= this.scrollTop ? this.scrollTop : 0, this.row - p(0, 1));
          break;
        case 'B': // CUD
        case 'e': // VPR
          this.pendingWrap = false;
          this.row = Math.min(this.row <= this.scrollBottom ? this.scrollBottom : this.rows - 1, this.row + p(0, 1));
          break;
        case 'C': // CUF
        case 'a': // HPR
          this.pendingWrap = false;
          this.col = Math.min(this.cols - 1, this.col + p(0, 1));
          break;
        case 'D': // CUB
          this.pendingWrap = false;
          this.col = Math.max(0, this.col - p(0, 1));
          break;
        case 'E': // CNL
          this.pendingWrap = false;
          this.col = 0;
          this.row = Math.min(this.rows - 1, this.row + p(0, 1));
          break;
        case 'F': // CPL
          this.pendingWrap = false;
          this.col = 0;
          this.row = Math.max(0, this.row - p(0, 1));
          break;
        case 'G': // CHA
        case '`': // HPA
          this.pendingWrap = false;
          this.col = Math.min(this.cols - 1, Math.max(0, p(0, 1) - 1));
          break;
        case 'H': // CUP
        case 'f': // HVP
        {
          this.pendingWrap = false;
          const base = this.originMode ? this.scrollTop : 0;
          const maxRow = this.originMode ? this.scrollBottom : this.rows - 1;
          this.row = Math.min(maxRow, Math.max(base, base + p(0, 1) - 1));
          this.col = Math.min(this.cols - 1, Math.max(0, p(1, 1) - 1));
          break;
        }
        case 'd': // VPA
          this.pendingWrap = false;
          this.row = Math.min(this.rows - 1, Math.max(0, p(0, 1) - 1));
          break;
        case 'J': // ED
          this.pendingWrap = false;
          this.eraseInDisplay(p0(0, 0));
          break;
        case 'K': // EL
          this.pendingWrap = false;
          this.eraseInLine(p0(0, 0));
          break;
        case 'X': // ECH
        {
          this.pendingWrap = false;
          const end = Math.min(this.cols, this.col + p(0, 1));
          for (let c = this.col; c < end; c++) this.grid[this.row][c] = this.bceCell();
          this.dirtyAll = true;
          break;
        }
        case '@': // ICH
        {
          this.pendingWrap = false;
          const n = Math.min(p(0, 1), this.cols - this.col);
          const line = this.grid[this.row];
          const ins = Array.from({ length: n }, () => this.bceCell());
          line.splice(this.col, 0, ...ins);
          line.length = this.cols;
          this.dirtyAll = true;
          break;
        }
        case 'P': // DCH
        {
          this.pendingWrap = false;
          const n = Math.min(p(0, 1), this.cols - this.col);
          const line = this.grid[this.row];
          line.splice(this.col, n);
          while (line.length < this.cols) line.push(this.bceCell());
          this.dirtyAll = true;
          break;
        }
        case 'L': // IL
          if (this.row >= this.scrollTop && this.row <= this.scrollBottom) {
            this.pendingWrap = false;
            const n = Math.min(p(0, 1), this.scrollBottom - this.row + 1);
            for (let i = 0; i < n; i++) {
              this.grid.splice(this.scrollBottom, 1);
              this.grid.splice(this.row, 0, this.bceLine());
            }
            this.dirtyAll = true;
          }
          break;
        case 'M': // DL
          if (this.row >= this.scrollTop && this.row <= this.scrollBottom) {
            this.pendingWrap = false;
            const n = Math.min(p(0, 1), this.scrollBottom - this.row + 1);
            for (let i = 0; i < n; i++) {
              this.grid.splice(this.row, 1);
              this.grid.splice(this.scrollBottom, 0, this.bceLine());
            }
            this.dirtyAll = true;
          }
          break;
        case 'S': // SU
          this.scrollRegionUp(p(0, 1));
          break;
        case 'T': // SD
          this.scrollRegionDown(p(0, 1));
          break;
        case 'b': // REP
        {
          const n = Math.min(p(0, 1), this.cols * this.rows);
          for (let i = 0; i < n; i++) this.putChar(this.lastChar);
          break;
        }
        case 'r': // DECSTBM
        {
          const top = p(0, 1) - 1;
          const bot = (parts[1] > 0 ? parts[1] : this.rows) - 1;
          if (top >= 0 && bot < this.rows && top < bot) {
            this.scrollTop = top;
            this.scrollBottom = bot;
          } else {
            this.scrollTop = 0;
            this.scrollBottom = this.rows - 1;
          }
          this.row = this.originMode ? this.scrollTop : 0;
          this.col = 0;
          this.pendingWrap = false;
          break;
        }
        case 's':
          this.saveCursor();
          break;
        case 'u':
          this.restoreCursor();
          break;
        case 'm':
          this.handleSGR(parts.length ? parts : [0]);
          break;
        case 'n':
          if (p0(0, 0) === 6) this.onReply?.(`\x1b[${this.row + 1};${this.col + 1}R`);
          else if (p0(0, 0) === 5) this.onReply?.('\x1b[0n');
          break;
        case 'c':
          if (p0(0, 0) === 0) this.onReply?.('\x1b[?62;22c');
          break;
      }
    }

    setPrivateMode(mode, on) {
      switch (mode) {
        case 1:
          this.appCursor = on;
          break;
        case 6:
          this.originMode = on;
          this.row = on ? this.scrollTop : 0;
          this.col = 0;
          this.pendingWrap = false;
          break;
        case 7:
          this.autoWrap = on;
          break;
        case 25:
          this.cursorVisible = on;
          this.dirtyAll = true;
          break;
        case 47:
        case 1047:
        case 1049:
          if (on && !this.altActive) {
            if (mode === 1049) this.saveCursor();
            this.altGrid = Array.from({ length: this.rows }, () => makeLine(this.cols));
            this.altActive = true;
            this.grid = this.altGrid;
            this.viewOffset = 0;
            this.scrollTop = 0;
            this.scrollBottom = this.rows - 1;
            this.row = 0;
            this.col = 0;
            this.pendingWrap = false;
            this.dirtyAll = true;
          } else if (!on && this.altActive) {
            this.altActive = false;
            this.grid = this.normalGrid;
            this.scrollTop = 0;
            this.scrollBottom = this.rows - 1;
            if (mode === 1049) this.restoreCursor();
            this.dirtyAll = true;
          }
          break;
        case 1000:
        case 1002:
        case 1003:
          this.mouseMode = on ? mode : (this.mouseMode === mode ? 0 : this.mouseMode);
          break;
        case 1006:
          this.mouseSGR = on;
          break;
        case 2004:
          this.bracketedPaste = on;
          break;
      }
    }

    eraseInDisplay(mode) {
      if (mode === 0) {
        this.eraseInLine(0);
        for (let r = this.row + 1; r < this.rows; r++) this.grid[r] = this.bceLine();
      } else if (mode === 1) {
        for (let r = 0; r < this.row; r++) this.grid[r] = this.bceLine();
        this.eraseInLine(1);
      } else if (mode === 2) {
        for (let r = 0; r < this.rows; r++) this.grid[r] = this.bceLine();
      } else if (mode === 3) {
        this.scrollback = [];
        this.viewOffset = 0;
      }
      this.dirtyAll = true;
    }

    eraseInLine(mode) {
      const line = this.grid[this.row];
      const start = mode === 0 ? this.col : 0;
      const end = mode === 1 ? this.col + 1 : this.cols;
      for (let c = start; c < end && c < this.cols; c++) line[c] = this.bceCell();
      this.dirtyAll = true;
    }

    handleSGR(codes) {
      for (let i = 0; i < codes.length; i++) {
        const c = codes[i];
        if (c === 0) {
          this.fg = null; this.bg = null; this.flags = 0;
        } else if (c === 1) this.flags = (this.flags | F_BOLD) & ~F_DIM;
        else if (c === 2) this.flags = (this.flags | F_DIM) & ~F_BOLD;
        else if (c === 3) this.flags |= F_ITALIC;
        else if (c === 4) this.flags |= F_UNDER;
        else if (c === 7) this.flags |= F_INVERSE;
        else if (c === 8) this.flags |= F_HIDDEN;
        else if (c === 9) this.flags |= F_STRIKE;
        else if (c === 21 || c === 22) this.flags &= ~(F_BOLD | F_DIM);
        else if (c === 23) this.flags &= ~F_ITALIC;
        else if (c === 24) this.flags &= ~F_UNDER;
        else if (c === 27) this.flags &= ~F_INVERSE;
        else if (c === 28) this.flags &= ~F_HIDDEN;
        else if (c === 29) this.flags &= ~F_STRIKE;
        else if (c >= 30 && c <= 37) this.fg = `var(--term-c${c - 30})`;
        else if (c === 39) this.fg = null;
        else if (c >= 40 && c <= 47) this.bg = `var(--term-c${c - 40})`;
        else if (c === 49) this.bg = null;
        else if (c >= 90 && c <= 97) this.fg = `var(--term-c${c - 90 + 8})`;
        else if (c >= 100 && c <= 107) this.bg = `var(--term-c${c - 100 + 8})`;
        else if (c === 38 || c === 48) {
          const isFg = c === 38;
          const kind = codes[i + 1];
          if (kind === 5 && codes[i + 2] !== undefined) {
            const col = xterm256Hex(Math.max(0, Math.min(255, codes[i + 2])));
            if (isFg) this.fg = col; else this.bg = col;
            i += 2;
          } else if (kind === 2 && codes[i + 4] !== undefined) {
            const r = Math.max(0, Math.min(255, codes[i + 2]));
            const g = Math.max(0, Math.min(255, codes[i + 3]));
            const b = Math.max(0, Math.min(255, codes[i + 4]));
            const col = `rgb(${r},${g},${b})`;
            if (isFg) this.fg = col; else this.bg = col;
            i += 4;
          }
        }
      }
    }

    visibleLines() {
      if (this.altActive || this.viewOffset === 0) return this.grid;
      const sbLen = this.scrollback.length;
      const start = Math.max(0, sbLen - this.viewOffset);
      const out = [];
      for (let i = start; i < sbLen && out.length < this.rows; i++) out.push(this.scrollback[i]);
      for (let r = 0; out.length < this.rows && r < this.rows; r++) out.push(this.grid[r]);
      return out;
    }

    lineText(r) {
      return this.visibleLines()[r].map(c => c.ch).join('').replace(/\s+$/, '');
    }
  }

  function modParam(e) {
    return 1 + (e.shiftKey ? 1 : 0) + (e.altKey ? 2 : 0) + (e.ctrlKey ? 4 : 0);
  }

  // keyToSequence encodes a KeyboardEvent into its xterm byte string, or null if unhandled.
  function keyToSequence(e, appCursor = false) {
    // Keep browser/OS shortcuts and Factory screen navigation (Alt+1..9) intact.
    if (e.metaKey) return null;
    if (e.altKey && !e.ctrlKey && e.key >= '1' && e.key <= '9') return null;

    const mod = modParam(e);
    const arrow = { ArrowUp: 'A', ArrowDown: 'B', ArrowRight: 'C', ArrowLeft: 'D' }[e.key];
    if (arrow) {
      if (mod > 1) return `\x1b[1;${mod}${arrow}`;
      return appCursor ? `\x1bO${arrow}` : `\x1b[${arrow}`;
    }
    const navHomeEnd = { Home: 'H', End: 'F' }[e.key];
    if (navHomeEnd) {
      if (mod > 1) return `\x1b[1;${mod}${navHomeEnd}`;
      return appCursor ? `\x1bO${navHomeEnd}` : `\x1b[${navHomeEnd}`;
    }
    const tilde = { Insert: 2, Delete: 3, PageUp: 5, PageDown: 6, F5: 15, F6: 17, F7: 18, F8: 19, F9: 20, F10: 21, F11: 23, F12: 24 }[e.key];
    if (tilde) {
      return mod > 1 ? `\x1b[${tilde};${mod}~` : `\x1b[${tilde}~`;
    }
    const f14 = { F1: 'P', F2: 'Q', F3: 'R', F4: 'S' }[e.key];
    if (f14) {
      return mod > 1 ? `\x1b[1;${mod}${f14}` : `\x1bO${f14}`;
    }

    switch (e.key) {
      case 'Enter': return e.altKey ? '\x1b\r' : '\r';
      case 'Backspace': return e.altKey ? '\x1b\x7f' : (e.ctrlKey ? '\x08' : '\x7f');
      case 'Tab': return e.shiftKey ? '\x1b[Z' : '\t';
      case 'Escape': return '\x1b';
    }

    if (e.ctrlKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k >= 'a' && k <= 'z') return String.fromCharCode(k.charCodeAt(0) - 96);
      if (e.key === '[' || e.key === '3') return '\x1b';
      if (e.key === '\\' || e.key === '4') return '\x1c';
      if (e.key === ']' || e.key === '5') return '\x1d';
      if (e.key === '^' || e.key === '6') return '\x1e';
      if (e.key === '_' || e.key === '/' || e.key === '7') return '\x1f';
      if (e.key === ' ' || e.key === '@' || e.key === '2') return '\x00';
      return null;
    }

    if (e.altKey && !e.ctrlKey && e.key.length === 1) {
      return '\x1b' + e.key;
    }

    return null;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { VTEmulator, keyToSequence };
  }
  if (typeof window === 'undefined') return;

  // ---- Browser UI integration ----

  let host = null;
  const $ = id => host.$(id);
  const h = (...args) => host.h(...args);

  const T = {
    initialized: false,
    visible: false,
    hostname: '',
    defaultCwd: '',
    shell: '',
    dirs: [],
    sessions: new Map(), // id -> clientSession
    order: [],
    activeId: '',
    cellW: 8.4,
    cellH: 18,
    cols: 80,
    rows: 24,
    rafId: 0,
    focused: false,
    resizeTimer: 0,
    composing: false,
  };

  function activeSession() {
    return T.sessions.get(T.activeId) || null;
  }

  function runningCount() {
    let n = 0;
    for (const s of T.sessions.values()) if (!s.exited) n++;
    return n;
  }

  function syncBadge() {
    host?.setCount?.('terminal', runningCount());
  }

  function measureCell() {
    const m = $('term-measure');
    const vp = $('term-viewport');
    if (!m || !vp) return false;
    const rect = m.getBoundingClientRect();
    const vpRect = vp.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || vpRect.width <= 0 || vpRect.height <= 0) return false;
    T.cellW = rect.width / 10;
    T.cellH = rect.height;
    const style = getComputedStyle(vp);
    const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    const padY = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
    const cols = Math.max(20, Math.floor((vp.clientWidth - padX) / T.cellW));
    const rows = Math.max(6, Math.floor((vp.clientHeight - padY) / T.cellH));
    const changed = cols !== T.cols || rows !== T.rows;
    T.cols = cols;
    T.rows = rows;
    return changed;
  }

  function queueRender() {
    if (T.rafId || !T.visible) return;
    T.rafId = requestAnimationFrame(() => {
      T.rafId = 0;
      renderViewport();
    });
  }

  function renderViewport() {
    const container = $('term-rows');
    if (!container) return;
    const sess = activeSession();
    if (!sess) {
      container.replaceChildren(
        h('div', { class: 'empty' },
          h('p', { class: 'empty-title' }, 'No open shell.'),
          h('p', { class: 'muted' }, 'Start an interactive host shell in the factory directory or any worktree.'),
          h('button', { type: 'button', class: 'btn', onclick: () => createSession() }, 'New shell')));
      updateChrome();
      return;
    }

    const vt = sess.vt;
    const lines = vt.visibleLines();
    const showCursor = !sess.exited && vt.cursorVisible && vt.viewOffset === 0;
    const curR = vt.row;
    const curC = vt.col;

    const frag = document.createDocumentFragment();
    for (let r = 0; r < lines.length; r++) {
      const line = lines[r];
      const rowEl = document.createElement('div');
      rowEl.className = 'term-row';

      let runText = '';
      let runKey = '';
      let runFg = null;
      let runBg = null;
      let runFlags = 0;
      let runCursor = false;

      const flushRun = () => {
        if (!runText) return;
        if (!runFg && !runBg && !runFlags && !runCursor) {
          rowEl.append(runText);
        } else {
          const span = document.createElement('span');
          let cls = '';
          if (runFlags & F_BOLD) cls += ' tb';
          if (runFlags & F_DIM) cls += ' td';
          if (runFlags & F_ITALIC) cls += ' ti';
          if (runFlags & F_UNDER) cls += ' tu';
          if (runFlags & F_HIDDEN) cls += ' th';
          if (runFlags & F_STRIKE) cls += ' ts';
          if (runCursor) cls += T.focused ? ' tcur' : ' tcur-idle';
          if (cls) span.className = cls.trim();

          let fg = runFg;
          let bg = runBg;
          if (runFlags & F_INVERSE) {
            const tmpFg = fg || 'var(--term-fg)';
            const tmpBg = bg || 'var(--term-bg)';
            fg = tmpBg;
            bg = tmpFg;
          }
          if (!runCursor) {
            if (fg) span.style.color = fg;
            if (bg) span.style.backgroundColor = bg;
          }
          span.textContent = runText;
          rowEl.append(span);
        }
        runText = '';
      };

      for (let c = 0; c < line.length; c++) {
        const cell = line[c];
        if (cell.w === 0) continue; // right half of wide glyph
        const isCur = showCursor && r === curR && c === curC;
        const key = `${cell.fg || ''}|${cell.bg || ''}|${cell.flags}|${isCur ? 1 : 0}`;
        if (key !== runKey) {
          flushRun();
          runKey = key;
          runFg = cell.fg;
          runBg = cell.bg;
          runFlags = cell.flags;
          runCursor = isCur;
        }
        runText += cell.ch || ' ';
      }
      flushRun();
      frag.append(rowEl);
    }

    if (sess.exited) {
      frag.append(
        h('div', { class: 'term-exit-banner', role: 'status' },
          `Process exited (${sess.exitCode}). Press Enter to start a new shell, or Close shell to dismiss.`));
    }

    container.replaceChildren(frag);
    vt.dirtyAll = false;

    const inp = $('term-input');
    if (inp) {
      inp.style.top = `${Math.min(vt.rows - 1, curR) * T.cellH}px`;
      inp.style.left = `${Math.min(vt.cols - 1, curC) * T.cellW}px`;
    }
    updateChrome();
  }

  function updateChrome() {
    const hostTag = $('term-host');
    if (hostTag) hostTag.textContent = T.hostname ? T.hostname : '';

    const tabsEl = $('term-tabs');
    if (tabsEl) {
      tabsEl.replaceChildren(...T.order.map(id => {
        const s = T.sessions.get(id);
        const sel = id === T.activeId;
        const label = s.exited ? `${s.label} (exited)` : s.label;
        return h('button', {
          type: 'button',
          role: 'tab',
          'data-term-id': id,
          'aria-selected': sel ? 'true' : 'false',
          tabindex: sel ? '0' : '-1',
          onclick: () => selectSession(id, true),
        }, label);
      }));
    }

    const sess = activeSession();
    const metaEl = $('term-title');
    if (metaEl) {
      if (!sess) {
        metaEl.textContent = T.defaultCwd || '';
      } else {
        const lead = sess.vt.title || sess.cwd || '';
        const stats = [`${sess.vt.cols}×${sess.vt.rows}`];
        if (sess.pid) stats.push(`pid ${sess.pid}`);
        if (sess.vt.viewOffset > 0) stats.push(`-${sess.vt.viewOffset} lines`);
        metaEl.replaceChildren(
          h('span', { class: 'term-path', title: lead }, lead),
          h('span', { class: 'term-stats' }, ' · ' + stats.join(' · ')),
        );
      }
    }

    const closeBtn = $('term-close');
    const ctrlcBtn = $('term-ctrlc');
    if (closeBtn) closeBtn.disabled = !sess;
    if (ctrlcBtn) ctrlcBtn.disabled = !sess || sess.exited;
  }

  function renderDirs() {
    const sel = $('term-cwd');
    if (!sel) return;
    const prev = sel.value;
    sel.replaceChildren(...T.dirs.map(d => h('option', { value: d.path }, `${d.label} (${d.path})`)));
    if (prev && T.dirs.some(d => d.path === prev)) sel.value = prev;
  }

  function makeClientSession(meta) {
    const cols = T.cols || meta.cols || 80;
    const rows = T.rows || meta.rows || 24;
    const sess = {
      id: meta.id,
      label: meta.label,
      cwd: meta.cwd,
      shell: meta.shell,
      pid: meta.pid,
      exited: !!meta.exited,
      exitCode: meta.exit_code || 0,
      offset: 0,
      hasOffset: false,
      abort: null,
      inQueue: '',
      sending: false,
      vt: null,
    };
    sess.vt = new VTEmulator(cols, rows, {
      onReply: seq => sendInput(sess, seq),
      onTitle: () => { if (sess.id === T.activeId) updateChrome(); },
      onClipboard: text => { navigator.clipboard?.writeText?.(text).catch(() => {}); },
    });
    return sess;
  }

  function sendInput(sess, data) {
    if (!sess || sess.exited || !data) return;
    if (sess.vt.viewOffset > 0) {
      sess.vt.viewOffset = 0;
      queueRender();
    }
    sess.inQueue += data;
    flushInput(sess);
  }

  async function flushInput(sess) {
    if (sess.sending || !sess.inQueue || sess.exited) return;
    sess.sending = true;
    while (sess.inQueue && !sess.exited) {
      const batch = sess.inQueue;
      sess.inQueue = '';
      try {
        await host.api('POST', `/api/terminal/${encodeURIComponent(sess.id)}/input`, { data: batch });
      } catch (err) {
        if (/exited|not found/i.test(err.message)) {
          sess.exited = true;
          syncBadge();
          queueRender();
        } else {
          host.fail(err);
        }
        break;
      }
    }
    sess.sending = false;
  }

  function attachStream(sess) {
    if (sess.abort) return;
    const ctrl = new AbortController();
    sess.abort = ctrl;

    (async () => {
      const decoder = new TextDecoder('utf-8');
      try {
        const q = sess.hasOffset ? `?offset=${sess.offset}` : '';
        const res = await fetch(`/api/terminal/${encodeURIComponent(sess.id)}/stream${q}`, {
          headers: { 'X-Factory-Token': host.token },
          signal: ctrl.signal,
        });
        if (!res.ok) {
          if (res.status === 404) removeLocalSession(sess.id);
          return;
        }
        const startHdr = res.headers.get('X-Term-Offset');
        if (startHdr != null) {
          sess.offset = Number(startHdr) || 0;
          sess.hasOffset = true;
        }
        const reader = res.body.getReader();
        while (true) {
          const { value, done } = await reader.read();
          if (value && value.byteLength > 0) {
            sess.offset += value.byteLength;
            sess.hasOffset = true;
            sess.vt.feed(decoder.decode(value, { stream: true }));
            if (sess.id === T.activeId) queueRender();
          }
          if (done) {
            const tail = decoder.decode();
            if (tail) sess.vt.feed(tail);
            break;
          }
        }
        // Stream EOF means the process exited on the host (unless we aborted it locally).
        if (!ctrl.signal.aborted && T.sessions.has(sess.id)) {
          await refreshStatus();
          if (sess.id === T.activeId) queueRender();
        }
      } catch (err) {
        if (ctrl.signal.aborted) return;
        setTimeout(() => {
          if (T.sessions.has(sess.id) && !sess.exited) {
            sess.abort = null;
            attachStream(sess);
          }
        }, 1500);
      } finally {
        if (sess.abort === ctrl) sess.abort = null;
      }
    })();
  }

  async function refreshStatus() {
    const d = await host.api('GET', '/api/terminal');
    T.hostname = d.hostname || '';
    T.defaultCwd = d.cwd || '';
    T.shell = d.shell || '';
    T.dirs = d.dirs || (T.defaultCwd ? [{ label: 'factory root', path: T.defaultCwd }] : []);
    renderDirs();

    const seen = new Set();
    for (const meta of d.sessions || []) {
      seen.add(meta.id);
      let s = T.sessions.get(meta.id);
      if (!s) {
        s = makeClientSession(meta);
        T.sessions.set(meta.id, s);
        T.order.push(meta.id);
      }
      s.label = meta.label;
      s.pid = meta.pid;
      s.exited = !!meta.exited;
      s.exitCode = meta.exit_code || 0;
      if (!s.abort && (!s.exited || !s.hasOffset)) attachStream(s);
    }
    for (const id of [...T.order]) {
      if (!seen.has(id)) removeLocalSession(id);
    }
    if (!T.activeId && T.order.length) T.activeId = T.order[0];
    syncBadge();
    updateChrome();
  }

  function removeLocalSession(id) {
    const s = T.sessions.get(id);
    if (s) s.abort?.abort();
    T.sessions.delete(id);
    T.order = T.order.filter(x => x !== id);
    if (T.activeId === id) {
      T.activeId = T.order[T.order.length - 1] || '';
    }
    syncBadge();
    queueRender();
  }

  async function createSession(cwdOverride) {
    measureCell();
    const cwd = cwdOverride ?? ($('term-cwd')?.value || T.defaultCwd || '');
    try {
      const { session } = await host.api('POST', '/api/terminal', {
        cwd,
        cols: T.cols,
        rows: T.rows,
      });
      let s = T.sessions.get(session.id);
      if (!s) {
        s = makeClientSession(session);
        T.sessions.set(session.id, s);
        T.order.push(session.id);
      }
      T.activeId = s.id;
      attachStream(s);
      syncBadge();
      queueRender();
      focusInput();
    } catch (err) {
      host.fail(err);
    }
  }

  async function closeSession(id = T.activeId) {
    if (!id) return;
    try {
      await host.api('DELETE', `/api/terminal/${encodeURIComponent(id)}`);
    } catch (err) {
      if (!/not found/i.test(err.message)) throw err;
    }
    removeLocalSession(id);
    if (T.visible && T.activeId) focusInput();
  }

  function selectSession(id, focus = false) {
    if (!T.sessions.has(id)) return;
    T.activeId = id;
    const sess = activeSession();
    if (sess) {
      measureCell();
      syncSize(sess);
    }
    queueRender();
    if (focus) focusInput();
  }

  function syncSize(sess) {
    if (!sess) return;
    sess.vt.resize(T.cols, T.rows);
    if (!sess.exited) {
      host.api('POST', `/api/terminal/${encodeURIComponent(sess.id)}/resize`, {
        cols: T.cols,
        rows: T.rows,
      }).catch(() => {});
    }
  }

  function scheduleResizeAll() {
    if (!T.visible) return;
    if (!measureCell() && activeSession()?.vt.cols === T.cols && activeSession()?.vt.rows === T.rows) return;
    const sess = activeSession();
    if (sess) sess.vt.resize(T.cols, T.rows);
    queueRender();

    clearTimeout(T.resizeTimer);
    T.resizeTimer = setTimeout(() => {
      for (const s of T.sessions.values()) {
        s.vt.resize(T.cols, T.rows);
        if (!s.exited) {
          host.api('POST', `/api/terminal/${encodeURIComponent(s.id)}/resize`, {
            cols: T.cols,
            rows: T.rows,
          }).catch(() => {});
        }
      }
      queueRender();
    }, 60);
  }

  function focusInput() {
    $('term-input')?.focus({ preventScroll: true });
  }

  function bindEvents() {
    const vp = $('term-viewport');
    const inp = $('term-input');
    if (!vp || !inp) return;

    // Clicking the viewport focuses the hidden input unless the user just selected text to copy.
    vp.addEventListener('mouseup', () => {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && vp.contains(sel.anchorNode)) return;
      focusInput();
    });

    vp.addEventListener('mousedown', e => {
      const sess = activeSession();
      if (!sess || sess.exited || !sess.vt.mouseMode || !sess.vt.mouseSGR || e.button > 2) return;
      const rect = $('term-rows').getBoundingClientRect();
      const col = Math.min(sess.vt.cols, Math.max(1, Math.floor((e.clientX - rect.left) / T.cellW) + 1));
      const row = Math.min(sess.vt.rows, Math.max(1, Math.floor((e.clientY - rect.top) / T.cellH) + 1));
      e.preventDefault();
      focusInput();
      sendInput(sess, `\x1b[<${e.button};${col};${row}M`);
      const onUp = upEv => {
        window.removeEventListener('mouseup', onUp);
        const c2 = Math.min(sess.vt.cols, Math.max(1, Math.floor((upEv.clientX - rect.left) / T.cellW) + 1));
        const r2 = Math.min(sess.vt.rows, Math.max(1, Math.floor((upEv.clientY - rect.top) / T.cellH) + 1));
        sendInput(sess, `\x1b[<${e.button};${c2};${r2}m`);
      };
      window.addEventListener('mouseup', onUp);
    });

    vp.addEventListener('wheel', e => {
      const sess = activeSession();
      if (!sess) return;
      e.preventDefault();
      const lines = Math.max(1, Math.round(Math.abs(e.deltaY) / 28));
      const up = e.deltaY < 0;
      if (sess.vt.mouseMode && sess.vt.mouseSGR && !sess.exited) {
        const rect = $('term-rows').getBoundingClientRect();
        const col = Math.min(sess.vt.cols, Math.max(1, Math.floor((e.clientX - rect.left) / T.cellW) + 1));
        const row = Math.min(sess.vt.rows, Math.max(1, Math.floor((e.clientY - rect.top) / T.cellH) + 1));
        const btn = up ? 64 : 65;
        sendInput(sess, `\x1b[<${btn};${col};${row}M`);
        return;
      }
      if (sess.vt.altActive && !sess.exited) {
        const seq = (up ? (sess.vt.appCursor ? '\x1bOA' : '\x1b[A') : (sess.vt.appCursor ? '\x1bOB' : '\x1b[B')).repeat(Math.min(5, lines));
        sendInput(sess, seq);
        return;
      }
      if (up) {
        sess.vt.viewOffset = Math.min(sess.vt.scrollback.length, sess.vt.viewOffset + lines * 3);
      } else {
        sess.vt.viewOffset = Math.max(0, sess.vt.viewOffset - lines * 3);
      }
      queueRender();
    }, { passive: false });

    inp.addEventListener('focus', () => { T.focused = true; queueRender(); });
    inp.addEventListener('blur', () => { T.focused = false; queueRender(); });
    inp.addEventListener('compositionstart', () => { T.composing = true; });
    inp.addEventListener('compositionend', e => {
      T.composing = false;
      const text = e.data || inp.value;
      inp.value = '';
      const sess = activeSession();
      if (sess && text) sendInput(sess, text);
    });

    inp.addEventListener('keydown', e => {
      if (T.composing || e.isComposing) return;
      const sess = activeSession();
      if (!sess) return;

      if (sess.exited) {
        if (e.key === 'Enter') {
          e.preventDefault();
          const cwd = sess.cwd;
          const oldId = sess.id;
          closeSession(oldId).then(() => createSession(cwd)).catch(host.fail);
        }
        return;
      }

      // Let Ctrl+C copy when text is actively selected in the viewport, or Ctrl+Shift+C always copy.
      if (e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'c') {
        const sel = window.getSelection();
        const hasSel = sel && !sel.isCollapsed && vp.contains(sel.anchorNode);
        if (e.shiftKey || hasSel) {
          if (hasSel) navigator.clipboard?.writeText?.(sel.toString()).catch(() => {});
          if (e.shiftKey) e.preventDefault();
          return;
        }
      }
      // Allow native paste event on Ctrl+V / Ctrl+Shift+V.
      if (e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'v') {
        return;
      }

      // Shift+PageUp / Shift+PageDown scroll terminal history locally.
      if (e.shiftKey && !sess.vt.altActive && (e.key === 'PageUp' || e.key === 'PageDown')) {
        e.preventDefault();
        const step = Math.max(1, sess.vt.rows - 2);
        if (e.key === 'PageUp') sess.vt.viewOffset = Math.min(sess.vt.scrollback.length, sess.vt.viewOffset + step);
        else sess.vt.viewOffset = Math.max(0, sess.vt.viewOffset - step);
        queueRender();
        return;
      }

      const seq = keyToSequence(e, sess.vt.appCursor);
      if (seq !== null) {
        e.preventDefault();
        sendInput(sess, seq);
      }
    });

    inp.addEventListener('input', () => {
      if (T.composing) return;
      const val = inp.value;
      inp.value = '';
      const sess = activeSession();
      if (sess && !sess.exited && val) sendInput(sess, val);
    });

    inp.addEventListener('paste', e => {
      const text = e.clipboardData?.getData('text/plain');
      if (!text) return;
      e.preventDefault();
      inp.value = '';
      const sess = activeSession();
      if (!sess || sess.exited) return;
      const normalized = text.replace(/\r\n/g, '\r').replace(/\n/g, '\r');
      sendInput(sess, sess.vt.bracketedPaste ? `\x1b[200~${normalized}\x1b[201~` : normalized);
    });

    $('term-new')?.addEventListener('click', () => createSession());
    $('term-close')?.addEventListener('click', () => {
      const sess = activeSession();
      if (!sess) return;
      if (sess.exited) return void closeSession(sess.id).catch(host.fail);
      host.formDialog(`Close ${sess.label}?`, 'Close shell', () => closeSession(sess.id),
        host.h('p', null, 'The shell and anything running in it will be killed.'));
    });
    $('term-ctrlc')?.addEventListener('click', () => {
      const sess = activeSession();
      if (sess && !sess.exited) {
        sendInput(sess, '\x03');
        focusInput();
      }
    });

    $('term-tabs')?.addEventListener('keydown', e => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (step === undefined && e.key !== 'Home' && e.key !== 'End') return;
      const tabs = [...e.currentTarget.querySelectorAll('[role="tab"]')];
      if (!tabs.length) return;
      e.preventDefault();
      const idx = tabs.indexOf(document.activeElement);
      const nextIdx = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (idx + step + tabs.length) % tabs.length;
      tabs[nextIdx].focus();
      tabs[nextIdx].click();
    });

    for (const btn of document.querySelectorAll('[data-term-seq]')) {
      btn.addEventListener('click', () => {
        const sess = activeSession();
        if (!sess || sess.exited) return;
        const kind = btn.dataset.termSeq;
        let seq = '';
        if (kind === 'esc') seq = '\x1b';
        else if (kind === 'tab') seq = '\t';
        else if (kind === 'up') seq = sess.vt.appCursor ? '\x1bOA' : '\x1b[A';
        else if (kind === 'down') seq = sess.vt.appCursor ? '\x1bOB' : '\x1b[B';
        else if (kind === 'ctrld') seq = '\x04';
        else if (kind === 'ctrll') seq = '\x0c';
        if (seq) sendInput(sess, seq);
        focusInput();
      });
    }

    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => scheduleResizeAll()).observe(vp);
    } else {
      window.addEventListener('resize', scheduleResizeAll);
    }
  }

  window.FactoryTerminal = {
    setup(ctx) {
      host = ctx;
      bindEvents();
    },
    async init() {
      try {
        await refreshStatus();
        T.initialized = true;
      } catch { /* non-fatal on boot */ }
    },
    async open() {
      T.visible = true;
      measureCell();
      try {
        await refreshStatus();
        T.initialized = true;
      } catch (err) {
        host.fail(err);
        return;
      }
      if (!T.order.length) {
        await createSession();
      } else {
        const sess = activeSession();
        if (sess) syncSize(sess);
        queueRender();
        focusInput();
      }
    },
    onTabChange(isTerminal) {
      T.visible = isTerminal;
      if (!isTerminal && T.rafId) {
        cancelAnimationFrame(T.rafId);
        T.rafId = 0;
      }
    },
  };
})();
