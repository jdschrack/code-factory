'use strict';

// Visual Config UI for Beltwright: agents, role instructions, shared AGENTS.md, coding agent CLIs/binaries, and project settings.
(() => {
  const SUBTABS = ['agents', 'clis', 'shared', 'project'];
  const SUBTAB_LABELS = {
    agents: 'Agents',
    clis: 'CLIs & Binaries',
    shared: 'Shared Rules',
    project: 'Project & Repos',
  };

  const ISSUE_SUB_RIGHTS = [
    { key: 'create', label: 'Create issues' },
    { key: 'set', label: 'Edit issue fields' },
    { key: 'link', label: 'Link issues' },
    { key: 'rank', label: 'Reorder backlog' },
    { key: 'move', label: 'Move to any status' },
  ];

  const MEMORY_GRANULAR = [
    { key: 'memory:project', label: 'Record project-wide memory' },
    { key: 'memory:supersede', label: 'Supersede any memory' },
    { key: 'memory:quarantine', label: 'Archive & quarantine memories' },
  ];

  const MEMORY_KINDS = ['reuse', 'ruling', 'pitfall', 'decision'];
  const PROTOCOLS = [
    { value: 'claude', label: 'Claude Code (stream-json)' },
    { value: 'codex', label: 'OpenAI Codex CLI (exec json)' },
    { value: 'agy', label: 'Antigravity CLI (stream-json)' },
    { value: 'generic', label: 'Generic CLI (custom args / stdin)' },
  ];

  const ID_RE = /^[a-z][a-z0-9]*$/;
  const CLI_ID_RE = /^[a-z][a-z0-9-]*$/;
  const KEY_RE = /^[A-Z][A-Z0-9]*$/;
  const IS_MAC = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
  const SAVE_SHORTCUT = IS_MAC ? '⌘S' : 'Ctrl+S';

  let host = null;
  // Store per-agent instructions keyed by object identity so renaming/duplicating/undo never loses text.
  let instMap = new WeakMap();

  const C = {
    subtab: 'agents', // 'agents' | 'clis' | 'shared' | 'project'
    loaded: false,
    saving: false,
    rescanning: false,
    dirty: false,
    dirtyTabs: new Set(),
    configExists: true,
    factoryRoot: '',
    config: null,
    sharedInstructions: '',
    agentInstructions: {},
    binaries: [],
    repoStatus: [],
    repoChecks: {}, // trimmed path -> { busy, exists, is_git, abs, error }
    selectedAgentIdx: 0,
    rosterFilter: '',
    probeResults: {}, // key -> { found, path, version, error, busy, detected_models, detected_agents, model_error, agent_error }
    modelFilter: {},  // key -> filter text
    newCli: { id: '', label: '', binary: '', protocol: 'generic', argsText: '-p\n{{prompt}}', promptVia: 'arg', modelsText: '' },
    newCliSubmitted: false,
    newStatus: '',
    undo: null,          // { message, restore: () => void }
    conflictError: '',   // populated on HTTP 409 from PUT /api/config
    returnToAgent: null, // { idx, id } when arriving at CLIs via "Manage CLIs"
    openAdv: new WeakMap(),
    openPerms: new WeakMap(),
  };

  let fieldSeq = 0;

  const $ = id => host.$(id);
  const h = (...args) => host.h(...args);

  function clone(v) {
    return structuredClone(v);
  }

  function parseList(raw) {
    return String(raw || '').split(',').map(s => s.trim()).filter(Boolean);
  }

  function parseLines(raw) {
    return String(raw || '').split('\n').map(s => s.trim()).filter(Boolean);
  }

  function getAgentInstructions(agent) {
    if (!agent) return '';
    if (instMap.has(agent)) return instMap.get(agent);
    return C.agentInstructions[agent.id] || '';
  }

  function setAgentInstructions(agent, text) {
    if (!agent) return;
    instMap.set(agent, text);
    if (agent.id) C.agentInstructions[agent.id] = text;
  }

  function syncAgentInstructionsObj() {
    const out = {};
    for (const a of C.config?.agents || []) {
      const id = String(a.id || '').trim().toLowerCase();
      if (id) out[id] = getAgentInstructions(a);
    }
    C.agentInstructions = out;
    return out;
  }

  function allConfiguredCLIs() {
    const customById = new Map((C.config?.clis || []).map(c => [c.id, c]));
    const out = [];
    const seen = new Set();
    for (const b of C.binaries) {
      if (!b.builtin) continue;
      seen.add(b.id);
      const ov = customById.get(b.id);
      out.push({
        id: b.id,
        label: ov?.label || b.label || b.id,
        binary: ov?.binary || b.binary || b.id,
        protocol: ov?.protocol || b.protocol || b.id,
        args: ov?.args || b.args || [],
        prompt_via: ov?.prompt_via || b.prompt_via || 'arg',
        models: ov?.models?.length ? ov.models : (b.models || []),
        builtin: true,
        overridden: !!ov,
        detected: b,
      });
    }
    for (const c of C.config?.clis || []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const det = C.binaries.find(b => b.id === c.id) || null;
      out.push({
        id: c.id,
        label: c.label || c.id,
        binary: c.binary || c.id,
        protocol: c.protocol || 'generic',
        args: c.args || [],
        prompt_via: c.prompt_via || 'arg',
        models: c.models || [],
        builtin: false,
        overridden: false,
        detected: det,
      });
    }
    return out;
  }

  function cliBinaryStatus(cliId, overrideBin) {
    const bin = String(overrideBin || '').trim();
    if (bin) {
      if (C.probeResults['bin:' + bin]) return C.probeResults['bin:' + bin];
      return { found: null, label: 'Unchecked' };
    }
    const cli = allConfiguredCLIs().find(c => c.id === cliId);
    if (!cli) return { found: false, error: 'Unknown CLI' };
    if (C.probeResults['bin:' + cli.binary]) return C.probeResults['bin:' + cli.binary];
    if (cli.detected && (cli.detected.binary === cli.binary || cli.detected.path === cli.binary)) {
      return { found: cli.detected.found, path: cli.detected.path, version: cli.detected.version, error: cli.detected.error };
    }
    return { found: null, label: 'Unchecked' };
  }

  function cliDiscovery(cli, overrideBin = '') {
    const bin = String(overrideBin || cli?.binary || '').trim();
    const probed = bin ? C.probeResults['bin:' + bin] : null;
    if (probed && !probed.busy) {
      return {
        detectedModels: probed.detected_models || [],
        detectedAgents: probed.detected_agents || [],
        modelError: probed.model_error || '',
        agentError: probed.agent_error || '',
      };
    }
    if (!overrideBin && cli?.detected && (cli.detected.binary === cli.binary || cli.detected.path === cli.binary)) {
      return {
        detectedModels: cli.detected.detected_models || [],
        detectedAgents: cli.detected.detected_agents || [],
        modelError: cli.detected.model_error || '',
        agentError: cli.detected.agent_error || '',
      };
    }
    return { detectedModels: [], detectedAgents: [], modelError: '', agentError: '' };
  }

  function availableModelsForCLI(cli, overrideBin = '') {
    const disc = cliDiscovery(cli, overrideBin);
    const out = [];
    const seen = new Set();
    for (const m of disc.detectedModels) {
      if (!m?.id || seen.has(m.id)) continue;
      seen.add(m.id);
      out.push({ id: m.id, label: m.label || '', fromBinary: true });
    }
    for (const id of cli?.models || []) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, label: '', fromBinary: false });
    }
    return out;
  }

  // ---- Validation ----

  function validateLocalPath(rel) {
    const p = String(rel || '').trim();
    if (!p) return '';
    if (p.startsWith('/') || p.startsWith('\\') || /^[a-zA-Z]:/.test(p)) {
      return 'Use a relative path inside the factory directory';
    }
    const segs = p.replace(/\\/g, '/').split('/').filter(Boolean);
    if (!segs.length || segs.includes('..') || segs[0] === '.git' || p === '.') {
      return 'Path must stay inside the factory directory';
    }
    return '';
  }

  function validateAll() {
    const errors = []; // { tab, key, message, agentIdx?, inAdv? }
    const byKey = new Map();
    const byTab = { agents: 0, clis: 0, shared: 0, project: 0 };

    const push = err => {
      if (byKey.has(err.key)) return;
      errors.push(err);
      byKey.set(err.key, err);
      if (err.tab in byTab) byTab[err.tab]++;
    };

    if (!C.config) return { errors, byKey, byTab };

    const cliIds = new Set(allConfiguredCLIs().map(c => c.id));
    const agents = C.config.agents || [];
    const usedNames = new Map(); // name -> first agent index

    agents.forEach((a, i) => {
      const id = String(a.id || '');
      const key = `agent:${i}:id`;
      if (!id.trim()) {
        push({ tab: 'agents', key, message: 'Handle is required', agentIdx: i });
      } else if (id === 'all') {
        push({ tab: 'agents', key, message: 'Handle cannot be "all"', agentIdx: i });
      } else if (!ID_RE.test(id)) {
        push({ tab: 'agents', key, message: 'Use lowercase letters and digits only, starting with a letter (e.g. qalead)', agentIdx: i });
      } else if (usedNames.has(id)) {
        push({ tab: 'agents', key, message: `Handle @${id} is already in use`, agentIdx: i });
      } else {
        usedNames.set(id, i);
      }

      if (!a.cli || !cliIds.has(a.cli)) {
        push({ tab: 'agents', key: `agent:${i}:cli`, message: 'Select a configured CLI', agentIdx: i });
      }

      const guideErr = validateLocalPath(a.guide);
      if (guideErr) {
        push({ tab: 'agents', key: `agent:${i}:guide`, message: guideErr, agentIdx: i });
      }
    });

    // Check aliases in a second pass so primary handles win collision checks cleanly.
    agents.forEach((a, i) => {
      const aliases = Array.isArray(a.aliases) ? a.aliases : [];
      for (const raw of aliases) {
        const al = String(raw || '');
        if (!al) continue;
        if (al === 'all' || !ID_RE.test(al)) {
          push({
            tab: 'agents',
            key: `agent:${i}:aliases`,
            message: `Invalid alias "${al}": use lowercase letters and digits only`,
            agentIdx: i,
            inAdv: true,
          });
          break;
        }
        if (usedNames.has(al)) {
          push({
            tab: 'agents',
            key: `agent:${i}:aliases`,
            message: `Alias @${al} is already in use`,
            agentIdx: i,
            inAdv: true,
          });
          break;
        }
        usedNames.set(al, i);
      }
    });

    // CLIs validation
    const seenCustomCli = new Set();
    for (const c of C.config.clis || []) {
      const id = String(c.id || '');
      if (!CLI_ID_RE.test(id) || seenCustomCli.has(id)) {
        push({ tab: 'clis', key: `cli:${id}:id`, message: `Invalid or duplicate CLI ID "${id}"` });
      }
      seenCustomCli.add(id);
      if (!String(c.binary || '').trim()) {
        push({ tab: 'clis', key: `cli:${id}:binary`, message: 'Binary command or path is required' });
      }
    }

    // Project & Repos validation
    const issueKey = String(C.config.issue_key || '');
    if (issueKey && !KEY_RE.test(issueKey)) {
      push({ tab: 'project', key: 'project:issue_key', message: 'Use uppercase letters and digits only, starting with a letter (e.g. EX)' });
    }

    const seenSlots = new Set();
    (C.config.repos || []).forEach((r, i) => {
      const slot = String(r.slot || '');
      if (!slot.trim()) {
        push({ tab: 'project', key: `repo:${i}:slot`, message: 'Slot is required' });
      } else if (!ID_RE.test(slot)) {
        push({ tab: 'project', key: `repo:${i}:slot`, message: 'Use lowercase letters and digits only (e.g. app)' });
      } else if (seenSlots.has(slot)) {
        push({ tab: 'project', key: `repo:${i}:slot`, message: `Slot "${slot}" is already in use` });
      } else {
        seenSlots.add(slot);
      }

      if (!String(r.path || '').trim()) {
        push({ tab: 'project', key: `repo:${i}:path`, message: 'Repository path is required' });
      }
    });

    const seenStatus = new Set();
    (C.config.statuses || []).forEach((st, i) => {
      const trimmed = String(st || '').trim();
      const norm = trimmed.toLowerCase();
      if (!trimmed) {
        push({ tab: 'project', key: `status:${i}`, message: 'Column name is required' });
      } else if (seenStatus.has(norm)) {
        push({ tab: 'project', key: `status:${i}`, message: `Duplicate column "${trimmed}"` });
      } else {
        seenStatus.add(norm);
      }
    });

    return { errors, byKey, byTab };
  }

  function validateNewCli(forceRequired = false) {
    const errs = {};
    const id = String(C.newCli.id || '');
    const bin = String(C.newCli.binary || '').trim();
    const existingIds = new Set(allConfiguredCLIs().map(c => c.id));

    if (!id.trim()) {
      if (forceRequired) errs.id = 'CLI ID is required';
    } else if (!CLI_ID_RE.test(id)) {
      errs.id = 'Use lowercase letters, digits, and hyphens starting with a letter (e.g. gemini)';
    } else if (existingIds.has(id)) {
      errs.id = `CLI "${id}" is already configured`;
    }

    if (!bin && forceRequired) {
      errs.binary = 'Binary command or path is required';
    }
    return errs;
  }

  function syncInlineValidation() {
    const val = validateAll();
    const body = $('cfg-body');
    if (body) {
      for (const el of body.querySelectorAll('[data-field-key]')) {
        const key = el.dataset.fieldKey;
        const err = val.byKey.get(key);
        const errEl = document.getElementById('cfg-err-' + cssId(key));
        if (err) {
          el.setAttribute('aria-invalid', 'true');
          if (errEl) {
            errEl.textContent = err.message;
            errEl.hidden = false;
          }
        } else {
          el.removeAttribute('aria-invalid');
          if (errEl) {
            errEl.textContent = '';
            errEl.hidden = true;
          }
        }
      }
      // Also sync new-CLI inline form errors if visible
      const newErrs = validateNewCli(C.newCliSubmitted);
      for (const fieldName of ['id', 'binary']) {
        const el = body.querySelector(`[data-newcli-field="${fieldName}"]`);
        const errEl = document.getElementById('cfg-err-newcli-' + fieldName);
        if (!el || !errEl) continue;
        if (newErrs[fieldName]) {
          el.setAttribute('aria-invalid', 'true');
          errEl.textContent = newErrs[fieldName];
          errEl.hidden = false;
        } else {
          el.removeAttribute('aria-invalid');
          errEl.textContent = '';
          errEl.hidden = true;
        }
      }
    }
    updateChrome(val);
    return val;
  }

  function cssId(key) {
    return String(key).replace(/[^a-zA-Z0-9_-]/g, '-');
  }

  function jumpToError(err) {
    if (!err) return;
    if (err.tab !== C.subtab) {
      setSubtab(err.tab, { skipRender: true });
    }
    if (err.tab === 'agents' && typeof err.agentIdx === 'number') {
      C.selectedAgentIdx = err.agentIdx;
      const agent = C.config.agents[err.agentIdx];
      if (err.inAdv && agent) C.openAdv.set(agent, true);
    }
    render();
    requestAnimationFrame(() => {
      const target = $('cfg-body')?.querySelector(`[data-field-key="${CSS.escape(err.key)}"]`);
      if (!target) return;
      const details = target.closest('details');
      if (details) details.open = true;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.focus();
    });
  }

  // ---- Dirty & Chrome State ----

  function markDirty(tab = C.subtab) {
    C.dirty = true;
    if (SUBTABS.includes(tab)) C.dirtyTabs.add(tab);
    updateChrome();
  }

  function updateRailBadge() {
    if (!C.config) return;
    let issues = 0;
    for (const a of C.config.agents || []) {
      const st = cliBinaryStatus(a.cli, a.binary);
      if (st.found === false) issues++;
    }
    host.setCount('config', C.dirty ? 'unsaved' : (issues > 0 ? issues : ''));
  }

  function renderConflictBanner() {
    const slot = $('cfg-alert');
    if (!slot) return;
    if (!C.conflictError) {
      slot.hidden = true;
      slot.replaceChildren();
      return;
    }
    slot.hidden = false;
    slot.replaceChildren(
      h('div', { class: 'cfg-banner cfg-banner--error', role: 'alert' },
        h('div', { class: 'cfg-banner-copy' },
          h('strong', null, 'Cannot apply while agents are running'),
          h('span', { class: 'caption' }, C.conflictError)),
        h('div', { class: 'row cfg-banner-actions' },
          h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            onclick: () => host.go?.('agents'),
          }, 'Open Agents'),
          h('button', {
            type: 'button',
            class: 'btn btn--danger btn--sm',
            onclick: async () => {
              try {
                await host.stop?.('all');
                C.conflictError = '';
                renderConflictBanner();
                host.toast('Stopped running agents. Click Save & apply to retry.');
              } catch (err) {
                host.fail(err);
              }
            },
          }, 'Stop running agents'),
          h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            'aria-label': 'Dismiss conflict error',
            onclick: () => { C.conflictError = ''; renderConflictBanner(); },
          }, 'Dismiss'))));
  }

  function renderUndoBanner() {
    const slot = $('cfg-undo');
    if (!slot) return;
    if (!C.undo) {
      slot.hidden = true;
      slot.replaceChildren();
      return;
    }
    slot.hidden = false;
    slot.replaceChildren(
      h('div', { class: 'cfg-banner cfg-banner--undo' },
        h('span', { class: 'cfg-banner-copy' }, C.undo.message),
        h('div', { class: 'row cfg-banner-actions' },
          h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            onclick: () => {
              const fn = C.undo?.restore;
              C.undo = null;
              renderUndoBanner();
              if (fn) fn();
            },
          }, 'Undo'),
          h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm cfg-banner-close',
            'aria-label': 'Dismiss undo notice',
            onclick: () => { C.undo = null; renderUndoBanner(); },
          }, '×'))));
  }

  function renderSaveBar(val) {
    const bar = $('cfg-savebar');
    if (!bar) return;
    const show = C.loaded && (C.dirty || !C.configExists);
    bar.hidden = !show;
    if (!show) {
      bar.replaceChildren();
      return;
    }

    const changed = [...C.dirtyTabs].map(t => SUBTAB_LABELS[t]).filter(Boolean);
    const summaryText = C.dirty
      ? (changed.length ? `Unsaved changes in ${changed.join(', ')}` : 'Unsaved changes')
      : 'Not saved yet. Save to write factory.json';

    const errCount = val.errors.length;
    bar.replaceChildren(
      h('div', { class: 'cfg-savebar-info' },
        h('span', { class: 'cfg-savebar-dot', 'data-state': errCount ? 'error' : 'dirty', 'aria-hidden': 'true' }),
        h('span', { class: 'cfg-savebar-text' }, summaryText),
        errCount > 0 && h('button', {
          type: 'button',
          class: 'cfg-err-jump',
          onclick: () => jumpToError(val.errors[0]),
        }, `${errCount} error${errCount === 1 ? '' : 's'} · jump to first`)),
      h('div', { class: 'cfg-savebar-actions' },
        h('button', {
          type: 'button',
          class: 'btn btn--quiet btn--sm',
          disabled: C.saving || !C.dirty,
          onclick: promptDiscard,
        }, 'Discard'),
        h('button', {
          type: 'button',
          class: 'btn btn--sm',
          disabled: C.saving || (!C.dirty && C.configExists),
          onclick: save,
        }, C.saving ? 'Saving…' : 'Save & apply', !C.saving && h('kbd', { class: 'cfg-save-kbd', 'aria-hidden': 'true' }, SAVE_SHORTCUT))));
  }

  function updateChrome(validationResult = null) {
    const val = validationResult || validateAll();

    const pill = $('cfg-status');
    if (pill) {
      if (val.errors.length > 0) {
        pill.textContent = `${val.errors.length} error${val.errors.length === 1 ? '' : 's'}`;
        pill.dataset.status = 'failed';
      } else if (C.dirty) {
        pill.textContent = 'Unsaved changes';
        pill.dataset.status = 'interrupted';
      } else if (!C.configExists) {
        pill.textContent = 'Not saved yet';
        pill.dataset.status = 'running';
      } else {
        pill.textContent = 'Saved · ' + (C.factoryRoot ? C.factoryRoot.split('/').pop() + '/factory.json' : 'factory.json');
        pill.dataset.status = 'done';
      }
    }

    const saveBtn = $('cfg-save');
    if (saveBtn) {
      saveBtn.disabled = C.saving || (!C.dirty && C.configExists);
      saveBtn.replaceChildren(...[
        C.saving ? 'Saving…' : 'Save & apply',
        !C.saving && h('kbd', { id: 'cfg-save-kbd', class: 'cfg-save-kbd', 'aria-hidden': 'true' }, SAVE_SHORTCUT),
      ].filter(Boolean));
    }

    const discardBtn = $('cfg-discard');
    if (discardBtn) discardBtn.disabled = C.saving || !C.dirty;

    const tabBaseLabels = {
      agents: 'Agents & Instructions',
      clis: 'CLIs & Binaries',
      shared: 'Shared Rules',
      project: 'Project & Repos',
    };

    for (const tab of SUBTABS) {
      const btn = $('cfg-tab-' + tab);
      if (!btn) continue;
      const active = C.subtab === tab;
      const isDirty = C.dirtyTabs.has(tab);
      const errN = val.byTab[tab] || 0;
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
      btn.replaceChildren(...[
        h('span', null, tabBaseLabels[tab]),
        isDirty && !errN && h('span', { class: 'cfg-tab-dot', title: 'Unsaved changes', 'aria-hidden': 'true' }),
        isDirty && !errN && h('span', { class: 'vh' }, ' (unsaved)'),
        errN > 0 && h('span', { class: 'cfg-tab-err', 'aria-label': `${errN} error${errN === 1 ? '' : 's'}` }, String(errN)),
      ].filter(Boolean));
    }

    const body = $('cfg-body');
    if (body) body.setAttribute('aria-labelledby', 'cfg-tab-' + C.subtab);

    renderConflictBanner();
    renderUndoBanner();
    renderSaveBar(val);
    updateRailBadge();
  }

  // ---- Server I/O ----

  function applyServerPayload(data) {
    C.loaded = true;
    C.dirty = false;
    C.dirtyTabs.clear();
    C.undo = null;
    C.conflictError = '';
    C.configExists = data.config_exists !== false;
    C.factoryRoot = data.factory_root || '';
    C.config = clone(data.config || {
      project: 'Beltwright',
      sponsor: 'Sam',
      issue_key: 'EX',
      statuses: ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'],
      clis: [],
      repos: [],
      agents: [],
    });
    if (!Array.isArray(C.config.clis)) C.config.clis = [];
    if (!Array.isArray(C.config.repos)) C.config.repos = [];
    if (!Array.isArray(C.config.agents)) C.config.agents = [];
    if (!Array.isArray(C.config.statuses) || !C.config.statuses.length) {
      C.config.statuses = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'];
    }
    if (!C.config.memory) {
      C.config.memory = { cache_ttl_seconds: 300, reset_input_tokens: 40000, brief_max_items: 8, brief_max_chars: 4800 };
    }
    C.sharedInstructions = data.shared_instructions || '';
    C.agentInstructions = clone(data.agent_instructions || {});
    instMap = new WeakMap();
    for (const a of C.config.agents) {
      instMap.set(a, C.agentInstructions[a.id] || '');
    }
    C.binaries = data.binaries || [];
    C.repoStatus = data.repo_status || [];
    C.repoChecks = {};
    C.probeResults = {};
    if (C.selectedAgentIdx >= C.config.agents.length) {
      C.selectedAgentIdx = Math.max(0, C.config.agents.length - 1);
    }
    render();
  }

  async function load(force = false) {
    if (C.dirty && !force) {
      updateChrome();
      return;
    }
    try {
      const data = await host.api('GET', '/api/config');
      applyServerPayload(data);
    } catch (err) {
      host.fail(err);
    }
  }

  async function rescanBinaries() {
    if (C.rescanning) return;
    C.rescanning = true;
    render();
    try {
      const { binaries } = await host.api('GET', '/api/config/binaries');
      C.binaries = binaries || [];
      C.probeResults = {};
      const found = C.binaries.filter(b => b.found).length;
      host.toast(`Found ${found} coding agent binar${found === 1 ? 'y' : 'ies'}.`);
    } catch (err) {
      host.fail(err);
    } finally {
      C.rescanning = false;
      render();
    }
  }

  async function probeBinary(binary, opts = {}) {
    const bin = String(binary || '').trim();
    if (!bin) {
      host.toast('Enter a binary name or path first.', true);
      return;
    }
    const key = 'bin:' + bin;
    C.probeResults[key] = { busy: true };
    render();
    try {
      const res = await host.api('POST', '/api/config/probe-binary', {
        binary: bin,
        id: opts.id || '',
        protocol: opts.protocol || '',
      });
      C.probeResults[key] = res;
      if (res.found) {
        const parts = [];
        if (res.version) parts.push(res.version);
        const mc = (res.detected_models || []).length;
        const ac = (res.detected_agents || []).length;
        if (mc) parts.push(`${mc} model${mc === 1 ? '' : 's'}`);
        if (ac) parts.push(`${ac} agent${ac === 1 ? '' : 's'}`);
        host.toast(`Found ${res.path}${parts.length ? ' (' + parts.join(' · ') + ')' : ''}`);
      } else {
        host.toast(res.error || `${bin} not found`, true);
      }
    } catch (err) {
      C.probeResults[key] = { found: false, error: err.message };
      host.fail(err);
    }
    render();
  }

  async function checkRepoPath(repo) {
    const path = String(repo?.path || '').trim();
    if (!path) {
      host.toast('Enter a repository path first.', true);
      return;
    }
    C.repoChecks[path] = { busy: true };
    render();
    try {
      const res = await host.api('POST', '/api/config/check-repo', {
        slot: String(repo.slot || '').trim(),
        path,
      });
      C.repoChecks[path] = res;
      if (res.is_git) host.toast(`Git repo OK: ${res.abs}`);
      else if (res.exists) host.toast(`Directory exists without .git: ${res.abs}`, true);
      else host.toast(`Path not found: ${res.abs}`, true);
    } catch (err) {
      C.repoChecks[path] = { exists: false, is_git: false, error: err.message };
      host.fail(err);
    }
    render();
  }

  async function save() {
    if (!C.config || C.saving) return;
    const val = validateAll();
    if (val.errors.length > 0) {
      updateChrome(val);
      jumpToError(val.errors[0]);
      host.toast(`Fix ${val.errors.length} validation error${val.errors.length === 1 ? '' : 's'} before saving.`, true);
      return;
    }
    C.saving = true;
    C.conflictError = '';
    updateChrome(val);
    try {
      const payload = {
        config: C.config,
        shared_instructions: C.sharedInstructions,
        agent_instructions: syncAgentInstructionsObj(),
      };
      const saved = await host.api('PUT', '/api/config', payload);
      applyServerPayload(saved);
      await host.reloadBootstrap();
      host.toast('Configuration saved and applied.');
    } catch (err) {
      if (err.status === 409) {
        C.conflictError = err.message;
        renderConflictBanner();
      } else {
        host.fail(err);
      }
    } finally {
      C.saving = false;
      updateChrome();
    }
  }

  function promptDiscard() {
    if (!C.dirty || C.saving) return;
    host.formDialog('Discard unsaved changes?', 'Discard', async () => {
      C.dirty = false;
      C.dirtyTabs.clear();
      C.undo = null;
      C.conflictError = '';
      C.returnToAgent = null;
      await load(true);
      host.toast('Discarded unsaved changes.');
    }, host.h('p', null, 'Revert everything to the saved factory.json.'));
  }

  // ---- Subtab Navigation ----

  function setSubtab(tab, opts = {}) {
    if (!SUBTABS.includes(tab)) tab = 'agents';
    const prev = C.subtab;
    C.subtab = tab;
    if (prev === 'clis' && tab !== 'clis' && !opts.keepReturn) {
      C.returnToAgent = null;
    }
    if (!opts.fromRoute) {
      host?.writeHash?.();
    }
    if (!opts.skipRender) render();
  }

  // ---- Shared UI Helpers ----

  function compactVersion(v) {
    const line = String(v || '').split(/\r?\n/)[0].trim();
    if (!line || /no such file|error:|permission denied|exception/i.test(line)) return '';
    return line.length > 26 ? line.slice(0, 25) + '…' : line;
  }

  function statusTag(st) {
    if (st.busy) return h('span', { class: 'tag cfg-status-tag', 'data-status': 'running' }, 'Testing…');
    if (st.found === true) {
      const ver = compactVersion(st.version);
      return h('span', { class: 'tag cfg-status-tag', 'data-status': 'done' }, ver ? `Found · ${ver}` : 'Found');
    }
    if (st.found === false) {
      return h('span', { class: 'tag cfg-status-tag', 'data-status': 'failed' }, 'Not found');
    }
    return h('span', { class: 'tag cfg-status-tag' }, st.label || 'Unchecked');
  }

  function field(labelText, control, hintText, opts = {}) {
    const { fieldKey = '', error = '', errorId = '' } = opts;
    let inputEl = null;
    if (control instanceof HTMLElement) {
      inputEl = control.matches('input, select, textarea')
        ? control
        : control.querySelector('input, select, textarea');
    }
    let forId = null;
    if (inputEl) {
      if (!inputEl.id) inputEl.id = 'cfg-f-' + (++fieldSeq);
      forId = inputEl.id;
      if (fieldKey) inputEl.dataset.fieldKey = fieldKey;
    }
    const errNodeId = errorId || (fieldKey ? 'cfg-err-' + cssId(fieldKey) : '');
    let errNode = null;
    if (errNodeId) {
      if (inputEl) {
        inputEl.setAttribute('aria-describedby', errNodeId);
        if (error) inputEl.setAttribute('aria-invalid', 'true');
      }
      errNode = h('span', {
        id: errNodeId,
        class: 'cfg-field-error',
        role: 'alert',
        hidden: !error,
      }, error || '');
    }
    return h('div', { class: 'field' },
      h('label', forId ? { for: forId } : null, labelText),
      control,
      errNode,
      hintText && h('span', { class: 'hint cfg-hint' }, hintText));
  }

  function renderDiagnosticError(kind, rawErr) {
    const label = kind === 'models'
      ? 'Could not query models from this binary. Open Advanced CLI options to test the path.'
      : 'Could not query subagents from this binary. Open Advanced CLI options to test the path.';
    return h('div', { class: 'cfg-diag' },
      h('p', { class: 'caption cfg-diag-msg' }, label),
      h('details', { class: 'cfg-diag-details' },
        h('summary', null, 'Details'),
        h('pre', { class: 'cfg-diag-pre' }, rawErr)));
  }

  function renderDiscoveryPills(models, agentsList, opts = {}) {
    const {
      selectedSet = null,
      onToggleModel = null,
      onSelectAgent = null,
      selectedAgent = '',
      filterKey = '',
      modelEmptyText = '',
      agentEmptyText = '',
      modelError = '',
      agentError = '',
      headerActions = null,
    } = opts;

    const filterVal = filterKey ? (C.modelFilter[filterKey] || '') : '';
    const qInit = filterVal.trim().toLowerCase();

    const pillNodes = models.map(m => {
      const active = selectedSet ? selectedSet.has(m.id) : false;
      const title = m.label && m.label !== m.id ? `${m.label} (${m.id})` : m.id;
      const searchText = `${m.id} ${m.label || ''}`.toLowerCase();
      const hidden = !!(qInit && !searchText.includes(qInit));
      if (onToggleModel) {
        return h('button', {
          type: 'button',
          class: 'cfg-toggle-pill',
          'aria-pressed': String(active),
          'data-model-search': searchText,
          title,
          hidden,
          onclick: () => onToggleModel(m.id),
        }, (active ? '✓ ' : '+ ') + m.id);
      }
      return h('span', {
        class: 'tag cfg-mono',
        'data-model-search': searchText,
        title,
        hidden,
      }, m.id);
    });

    const visibleInit = pillNodes.filter(n => !n.hidden).length;
    const noMatchEl = h('p', { class: 'caption', hidden: !(models.length > 0 && visibleInit === 0) },
      `No models matching "${filterVal}".`);
    const pillsScroll = models.length > 0
      ? h('div', { class: 'cfg-chip-scroll', hidden: visibleInit === 0 }, ...pillNodes)
      : null;

    const filterInput = models.length > 8 && filterKey
      ? h('input', {
          type: 'search',
          class: 'input cfg-filter-input',
          value: filterVal,
          placeholder: 'Filter models…',
          'aria-label': 'Filter models',
          autocorrect: 'off',
          autocapitalize: 'none',
          spellcheck: 'false',
          oninput: e => {
            const val = e.target.value;
            C.modelFilter[filterKey] = val;
            const q = val.trim().toLowerCase();
            let shown = 0;
            for (const node of pillNodes) {
              const match = !q || node.dataset.modelSearch.includes(q);
              node.hidden = !match;
              if (match) shown++;
            }
            if (pillsScroll) pillsScroll.hidden = shown === 0;
            noMatchEl.textContent = `No models matching "${val}".`;
            noMatchEl.hidden = shown > 0;
          },
        })
      : null;

    const modelBlock = h('div', { class: 'cfg-disc-section' },
      h('div', { class: 'spread cfg-disc-head' },
        h('span', { class: 'label' }, `Models from binary (${models.length})`),
        h('div', { class: 'row cfg-gap-sm' }, filterInput, headerActions)),
      models.length > 0
        ? [pillsScroll, noMatchEl]
        : (modelError
            ? renderDiagnosticError('models', modelError)
            : h('p', { class: 'caption' }, modelEmptyText || 'No models reported by this binary.')));

    const agentBlock = h('div', { class: 'cfg-disc-section' },
      h('div', { class: 'spread cfg-disc-head' },
        h('span', { class: 'label' }, `Agents from binary (${agentsList.length})`)),
      agentsList.length > 0
        ? h('div', { class: 'cfg-chip-scroll' }, ...agentsList.map(a => {
            const metaParts = [];
            if (a.label && a.label !== a.id) metaParts.push(a.label);
            if (a.source) metaParts.push(a.source);
            if (a.description) metaParts.push(a.description);
            const title = metaParts.length ? `${a.id}: ${metaParts.join(' · ')}` : a.id;
            const text = a.source ? `${a.id} (${a.source})` : a.id;
            if (onSelectAgent) {
              const active = selectedAgent === a.id;
              return h('button', {
                type: 'button',
                class: 'cfg-toggle-pill',
                'aria-pressed': String(active),
                title,
                onclick: () => onSelectAgent(active ? '' : a.id),
              }, (active ? '✓ ' : '') + text);
            }
            return h('span', { class: 'tag cfg-mono', title }, text);
          }))
        : (agentError
            ? renderDiagnosticError('agents', agentError)
            : h('p', { class: 'caption' }, agentEmptyText || 'No CLI subagents reported.')));

    return { modelBlock, agentBlock };
  }

  // ---- Role Presets & Permission Helpers ----

  function buildRolePresets() {
    const statuses = (C.config?.statuses || []).filter(Boolean);
    const pickStatus = (patterns, fallbackIdx) => {
      for (const re of patterns) {
        const hit = statuses.find(s => re.test(s));
        if (hit) return hit;
      }
      return statuses[fallbackIdx] || '';
    };
    const inProg = pickStatus([/in\s*progress/i, /build/i, /doing/i, /active/i], Math.min(2, statuses.length - 1));
    const inRev = pickStatus([/review/i, /qa/i, /test/i], Math.min(3, statuses.length - 1));
    const todo = pickStatus([/to\s*do/i, /ready/i], Math.min(1, statuses.length - 1));
    const done = statuses.at(-1) || '';

    const builderMoves = [...new Set([inProg, inRev].filter(Boolean))].map(s => 'move:' + s);
    const reviewerMoves = [...new Set([todo, inRev, done].filter(Boolean))].map(s => 'move:' + s);

    return [
      {
        id: 'planner',
        label: 'Planner',
        can: ['create', 'set', 'link', 'rank', 'move', 'memory:project', 'memory:supersede'],
        sees_changes: false,
      },
      {
        id: 'builder',
        label: 'Builder',
        can: builderMoves.length ? builderMoves : ['move:In Progress'],
        sees_changes: false,
      },
      {
        id: 'reviewer',
        label: 'Reviewer',
        can: [...reviewerMoves, 'memory:project'],
        sees_changes: true,
      },
      {
        id: 'full',
        label: 'Full access',
        can: ['*'],
        sees_changes: true,
      },
    ];
  }

  function sameCanSet(a, b) {
    const sa = new Set(a || []);
    const sb = new Set(b || []);
    if (sa.size !== sb.size) return false;
    for (const x of sa) if (!sb.has(x)) return false;
    return true;
  }

  function permissionSummary(agent) {
    const can = agent.can || [];
    const presets = buildRolePresets();
    const matched = presets.find(p => sameCanSet(p.can, can) && !!p.sees_changes === !!agent.sees_changes);
    if (can.includes('*')) return 'Full access';
    const count = can.length + (agent.sees_changes ? 1 : 0);
    if (matched) return `${matched.label} (${count} right${count === 1 ? '' : 's'})`;
    if (count === 0) return 'No extra rights';
    return `Custom (${count} right${count === 1 ? '' : 's'})`;
  }

  function getMemoryMode(canSet) {
    if (canSet.has('*') || canSet.has('memory:*')) return 'admin';
    if (canSet.has('memory:readonly')) return 'readonly';
    return 'standard';
  }

  function setMemoryMode(agent, mode) {
    const next = (agent.can || []).filter(k =>
      k !== 'memory:readonly' && k !== 'memory:*'
      && (mode === 'standard' || !['memory:project', 'memory:supersede', 'memory:quarantine'].includes(k)));
    if (mode === 'readonly') next.push('memory:readonly');
    else if (mode === 'admin') next.push('memory:*');
    agent.can = next;
    markDirty('agents');
    render();
  }

  // ---- Sub-tab 1: Agents & Instructions ----

  function addAgent() {
    const existing = new Set((C.config.agents || []).map(a => a.id));
    let n = (C.config.agents || []).length + 1;
    let id = 'agent' + n;
    while (existing.has(id)) {
      n++;
      id = 'agent' + n;
    }
    const clis = allConfiguredCLIs();
    const preferred = clis.find(c => c.detected?.found) || clis[0] || { id: 'claude', models: [] };
    const next = {
      id,
      cli: preferred.id,
      cli_agent: '',
      role: 'Specialist',
      guide: `agents/${id}.md`,
      models: [...(preferred.models || [])],
      hand_off: '',
      aliases: [],
      sees_changes: false,
      can: ['move:In Progress'],
      memory_kinds: [],
    };
    C.config.agents.push(next);
    setAgentInstructions(next, `# ${id.toUpperCase()} role guide\n\n## Responsibilities\n- \n\n## Boundaries\n- \n`);
    C.selectedAgentIdx = C.config.agents.length - 1;
    C.rosterFilter = '';
    markDirty('agents');
    render();
  }

  function duplicateAgent(idx) {
    const src = C.config.agents[idx];
    if (!src) return;
    const copy = clone(src);
    const existing = new Set(C.config.agents.map(a => a.id));
    let n = 2;
    let id = (src.id || 'agent') + n;
    while (existing.has(id)) { n++; id = (src.id || 'agent') + n; }
    copy.id = id;
    copy.aliases = [];
    copy.guide = `agents/${id}.md`;
    C.config.agents.splice(idx + 1, 0, copy);
    setAgentInstructions(copy, getAgentInstructions(src));
    C.selectedAgentIdx = idx + 1;
    markDirty('agents');
    render();
  }

  function moveAgent(idx, delta) {
    const next = idx + delta;
    if (next < 0 || next >= C.config.agents.length) return;
    const [item] = C.config.agents.splice(idx, 1);
    C.config.agents.splice(next, 0, item);
    C.selectedAgentIdx = next;
    markDirty('agents');
    render();
  }

  function removeAgent(idx) {
    if (C.config.agents.length <= 1) return;
    const [removed] = C.config.agents.splice(idx, 1);
    const savedInst = getAgentInstructions(removed);
    if (removed?.id) delete C.agentInstructions[removed.id];
    C.selectedAgentIdx = Math.min(C.selectedAgentIdx, C.config.agents.length - 1);

    const label = '@' + (removed?.id || 'unnamed');
    C.undo = {
      message: `Removed ${label}`,
      restore: () => {
        const at = Math.min(idx, C.config.agents.length);
        C.config.agents.splice(at, 0, removed);
        setAgentInstructions(removed, savedInst);
        C.selectedAgentIdx = at;
        markDirty('agents');
        if (C.subtab !== 'agents') setSubtab('agents');
        else render();
      },
    };
    markDirty('agents');
    render();
  }

  function renderAgentsSubtab(val) {
    const agents = C.config.agents || [];
    const sel = agents[C.selectedAgentIdx] || null;
    const clis = allConfiguredCLIs();

    const rosterRows = agents.map((a, i) => {
      const st = cliBinaryStatus(a.cli, a.binary);
      const active = i === C.selectedAgentIdx;
      const hasErr = val.errors.some(e => e.tab === 'agents' && e.agentIdx === i);
      const nameEl = h('strong', null, '@' + (a.id || 'unnamed'));
      const subEl = h('span', { class: 'cfg-agent-sub muted' }, `${a.role || 'No role'} · ${a.cli}`);
      const row = h('div', {
        class: 'cfg-agent-item',
        'data-station': String(i % 6),
        'data-active': active ? 'true' : null,
        'data-agent-idx': String(i),
        'data-roster-search': `${a.id || ''} ${a.role || ''} ${a.cli || ''}`.toLowerCase(),
      },
      h('button', {
        type: 'button',
        class: 'cfg-agent-select',
        'aria-current': active ? 'true' : null,
        onclick: () => { C.selectedAgentIdx = i; render(); },
      },
      h('span', { class: 'cfg-agent-head' },
        h('span', { class: 'station-no' }, String(i + 1).padStart(2, '0')),
        nameEl,
        hasErr && h('span', { class: 'cfg-tab-err', title: 'Has validation errors' }, '!'),
        h('span', {
          class: 'cfg-dot',
          'data-ok': st.found === true ? 'true' : st.found === false ? 'false' : 'unknown',
          title: st.path || st.error || '',
        })),
      subEl),
      h('div', { class: 'cfg-agent-order' },
        h('button', { type: 'button', class: 'btn btn--quiet btn--sm', disabled: i === 0, title: 'Move earlier', 'aria-label': `Move ${a.id || 'agent'} up`, onclick: () => moveAgent(i, -1) }, '↑'),
        h('button', { type: 'button', class: 'btn btn--quiet btn--sm', disabled: i === agents.length - 1, title: 'Move later', 'aria-label': `Move ${a.id || 'agent'} down`, onclick: () => moveAgent(i, 1) }, '↓')));
      return { row, nameEl, subEl, idx: i };
    });

    const rosterQ = C.rosterFilter.trim().toLowerCase();
    let rosterShown = 0;
    for (const r of rosterRows) {
      const hit = !rosterQ || r.row.dataset.rosterSearch.includes(rosterQ);
      r.row.hidden = !hit;
      if (hit) rosterShown++;
    }
    const rosterEmpty = h('p', { class: 'caption', hidden: rosterShown > 0 || !agents.length }, 'No agents match filter.');

    const rosterFilterEl = agents.length > 1 ? h('input', {
      type: 'search',
      class: 'input cfg-roster-filter',
      value: C.rosterFilter,
      placeholder: 'Filter agents…',
      'aria-label': 'Filter agents',
      oninput: e => {
        C.rosterFilter = e.target.value;
        const q = C.rosterFilter.trim().toLowerCase();
        let shown = 0;
        for (const r of rosterRows) {
          const hit = !q || r.row.dataset.rosterSearch.includes(q);
          r.row.hidden = !hit;
          if (hit) shown++;
        }
        rosterEmpty.hidden = shown > 0;
      },
    }) : null;

    const list = h('aside', { class: 'cfg-roster', 'aria-label': 'Configured agents' },
      h('div', { class: 'spread cfg-roster-head' },
        h('h3', { class: 'card-head' }, `Team Roster (${agents.length})`),
        h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: addAgent }, '+ Add agent')),
      rosterFilterEl,
      h('div', { class: 'cfg-agent-items' }, ...rosterRows.map(r => r.row), rosterEmpty));

    if (!sel) {
      return h('div', { class: 'cfg-agents-layout' }, list,
        h('div', { class: 'empty' }, h('p', { class: 'empty-title' }, 'No agents yet.'),
          h('button', { type: 'button', class: 'btn', onclick: addAgent }, 'Add first agent')));
    }

    const idx = C.selectedAgentIdx;
    const activeRosterRow = rosterRows[idx];
    const canSet = new Set(sel.can || []);
    const hasAll = canSet.has('*');
    const hasMoveAll = hasAll || canSet.has('move');
    const memMode = getMemoryMode(canSet);

    const toggleCan = key => {
      if (canSet.has(key)) canSet.delete(key);
      else canSet.add(key);
      sel.can = [...canSet];
      markDirty('agents');
      render();
    };
    const kindSet = new Set(sel.memory_kinds || []);
    const toggleKind = key => {
      if (kindSet.has(key)) kindSet.delete(key);
      else kindSet.add(key);
      sel.memory_kinds = [...kindSet];
      markDirty('agents');
      render();
    };

    const selectedCLI = clis.find(c => c.id === sel.cli);
    const binSt = cliBinaryStatus(sel.cli, sel.binary);
    const disc = cliDiscovery(selectedCLI, sel.binary);
    const availableModels = availableModelsForCLI(selectedCLI, sel.binary);
    const selModelSet = new Set(sel.models || []);

    const titleHandle = h('h3', { class: 'cfg-section-title' }, '@' + (sel.id || 'new-agent'));

    const guidePathInput = h('input', {
      class: 'input cfg-mono cfg-guide-input',
      value: sel.guide || '',
      placeholder: sel.id ? `agents/${sel.id}.md` : 'agents/role.md',
      oninput: e => {
        sel.guide = e.target.value.trim();
        markDirty('agents');
        syncInlineValidation();
      },
    });

    const idInput = h('input', {
      class: 'input',
      value: sel.id || '',
      placeholder: 'e.g. planner, builder',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      oninput: e => {
        const oldId = sel.id;
        const nextId = e.target.value;
        sel.id = nextId;
        if (!sel.guide || sel.guide === `agents/${oldId}.md`) {
          if (ID_RE.test(nextId)) {
            sel.guide = `agents/${nextId}.md`;
            guidePathInput.value = sel.guide;
          }
        }
        titleHandle.textContent = '@' + (nextId || 'new-agent');
        if (activeRosterRow) {
          activeRosterRow.nameEl.textContent = '@' + (nextId || 'unnamed');
          activeRosterRow.row.dataset.rosterSearch = `${nextId} ${sel.role || ''} ${sel.cli || ''}`.toLowerCase();
        }
        markDirty('agents');
        syncInlineValidation();
      },
    });

    const roleInput = h('input', {
      class: 'input',
      value: sel.role || '',
      placeholder: 'e.g. Engineering, Review & QA',
      oninput: e => {
        sel.role = e.target.value;
        if (activeRosterRow) {
          activeRosterRow.subEl.textContent = `${sel.role || 'No role'} · ${sel.cli}`;
          activeRosterRow.row.dataset.rosterSearch = `${sel.id || ''} ${sel.role || ''} ${sel.cli || ''}`.toLowerCase();
        }
        markDirty('agents');
      },
    });

    const cliSelect = h('select', {
      class: 'select cfg-select-full',
      onchange: e => {
        sel.cli = e.target.value;
        const info = clis.find(c => c.id === sel.cli);
        if (info?.models?.length && (!sel.models || !sel.models.length)) {
          sel.models = [...info.models];
        }
        markDirty('agents');
        render();
      },
    },
    ...clis.map(c => {
      const s = cliBinaryStatus(c.id, '');
      const badge = s.found === true ? 'Found' : s.found === false ? 'Not found' : 'Custom';
      return h('option', { value: c.id, selected: sel.cli === c.id }, `${c.label} (${c.id}) · ${badge}`);
    }),
    !selectedCLI && sel.cli && h('option', { value: sel.cli, selected: true }, `${sel.cli} (not configured)`));

    const modelsInput = h('input', {
      class: 'input cfg-mono',
      value: (sel.models || []).join(', '),
      placeholder: 'Leave blank to use CLI default',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      oninput: e => { sel.models = parseList(e.target.value); markDirty('agents'); },
    });

    const aliasesInput = h('input', {
      class: 'input',
      value: (sel.aliases || []).join(', '),
      placeholder: 'e.g. dev, eng',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      oninput: e => {
        sel.aliases = parseList(e.target.value);
        markDirty('agents');
        syncInlineValidation();
      },
    });

    const binaryInput = h('input', {
      class: 'input cfg-mono',
      value: sel.binary || '',
      placeholder: selectedCLI ? `Default (${selectedCLI.binary})` : 'Path or command',
      oninput: e => { sel.binary = e.target.value.trim(); markDirty('agents'); },
    });

    const cliAgentInput = h('input', {
      class: 'input cfg-mono',
      value: sel.cli_agent || '',
      placeholder: 'Default CLI agent',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      oninput: e => { sel.cli_agent = e.target.value.trim(); markDirty('agents'); },
    });

    const agentDiscPills = renderDiscoveryPills(availableModels, disc.detectedAgents, {
      selectedSet: selModelSet,
      onToggleModel: id => {
        const list = [...(sel.models || [])];
        const pos = list.indexOf(id);
        if (pos >= 0) list.splice(pos, 1);
        else list.push(id);
        sel.models = list;
        markDirty('agents');
        render();
      },
      selectedAgent: sel.cli_agent || '',
      onSelectAgent: id => {
        sel.cli_agent = id;
        markDirty('agents');
        render();
      },
      filterKey: 'agent-' + idx + '-' + sel.cli,
      modelError: disc.modelError,
      agentError: disc.agentError,
      modelEmptyText: binSt.found === false ? 'Binary not found. Open Advanced CLI options to test the path.' : 'No live models reported. Enter IDs above.',
      agentEmptyText: binSt.found === false ? 'Binary not found.' : 'No CLI subagents reported.',
    });

    const advItemsSet = [
      sel.aliases?.length && 'aliases',
      sel.binary && 'binary',
      sel.cli_agent && 'subagent',
    ].filter(Boolean);
    const hasAdvErr = val.errors.some(e => e.tab === 'agents' && e.agentIdx === idx && e.inAdv);
    const advOpen = C.openAdv.has(sel) ? C.openAdv.get(sel) : (advItemsSet.length > 0 || hasAdvErr);

    const handOffArea = h('textarea', {
      class: 'input',
      rows: 2,
      placeholder: 'When done and gates pass, hand off to @reviewer.',
      oninput: e => { sel.hand_off = e.target.value; markDirty('agents'); },
    }, sel.hand_off || '');

    const teammates = agents.filter(a => a.id && a !== sel);
    const instructionsArea = h('textarea', {
      class: 'input cfg-editor',
      rows: 11,
      placeholder: 'Markdown role guide: ownership, standards, checklists, and when to stop for the sponsor.',
      oninput: e => {
        setAgentInstructions(sel, e.target.value);
        if (!sel.guide && ID_RE.test(sel.id) && e.target.value.trim()) {
          sel.guide = `agents/${sel.id}.md`;
          guidePathInput.value = sel.guide;
        }
        markDirty('agents');
      },
    }, getAgentInstructions(sel));

    // Presets & Permissions Card
    const presets = buildRolePresets();
    const permsOpen = C.openPerms.has(sel) ? C.openPerms.get(sel) : false;

    const memRadios = [
      { id: 'readonly', label: 'Read-only', hint: 'Block memory writes' },
      { id: 'standard', label: 'Standard', hint: 'Repo writes + granular options' },
      { id: 'admin', label: 'Full memory admin', hint: 'All scopes & lifecycle' },
    ];

    const resolvedBinLine = binSt.path
      ? h('span', { class: 'cfg-path-line cfg-mono' }, 'Path: ' + binSt.path)
      : (binSt.error ? h('span', { class: 'cfg-path-line cfg-path-line--bad' }, binSt.error) : null);

    const guideErr = val.byKey.get(`agent:${idx}:guide`)?.message || '';
    const guideErrId = 'cfg-err-' + cssId(`agent:${idx}:guide`);
    guidePathInput.id = 'cfg-guide-f';
    guidePathInput.dataset.fieldKey = `agent:${idx}:guide`;
    guidePathInput.setAttribute('aria-describedby', guideErrId);
    if (guideErr) guidePathInput.setAttribute('aria-invalid', 'true');

    const editor = h('div', { class: 'cfg-agent-editor stack' },
      // Card 1: Agent identity & CLI
      h('section', { class: 'card stack' },
        h('div', { class: 'cfg-editor-head' },
          h('div', { class: 'row cfg-editor-title', 'data-station': String(C.selectedAgentIdx % 6) },
            h('span', { class: 'station-no' }, String(idx + 1).padStart(2, '0')),
            titleHandle,
            statusTag(binSt)),
          h('div', { class: 'cfg-editor-actions' },
            agents.length <= 1 && h('span', { class: 'caption cfg-disabled-reason' }, 'Keep at least 1 agent'),
            h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => duplicateAgent(idx) }, 'Duplicate'),
            h('button', { type: 'button', class: 'btn btn--danger btn--sm', disabled: agents.length <= 1, onclick: () => removeAgent(idx) }, 'Remove'))),
        h('div', { class: 'cfg-grid-2' },
          field('Handle (@id)', idInput, 'Wakes on @' + (sel.id || 'id'), {
            fieldKey: `agent:${idx}:id`,
            error: val.byKey.get(`agent:${idx}:id`)?.message || '',
          }),
          field('Role', roleInput, 'Shown on the Agents screen')),
        field('Coding agent CLI', h('div', { class: 'stack cfg-gap-xs' },
          h('div', { class: 'cfg-inline' },
            cliSelect,
            h('button', {
              type: 'button',
              class: 'btn btn--quiet btn--sm',
              onclick: () => {
                C.returnToAgent = { idx, id: sel.id || 'agent' };
                setSubtab('clis');
              },
            }, 'Manage CLIs')),
          resolvedBinLine), null, {
          fieldKey: `agent:${idx}:cli`,
          error: val.byKey.get(`agent:${idx}:cli`)?.message || '',
        }),
        field('Models (first is default)', h('div', { class: 'stack cfg-gap-sm' },
          modelsInput,
          agentDiscPills.modelBlock),
          'Click binary models to toggle, or type comma-separated IDs.'),
        h('details', {
          class: 'cfg-details cfg-sub-details',
          open: advOpen ? '' : null,
          ontoggle: e => { C.openAdv.set(sel, e.target.open); },
        },
        h('summary', null,
          h('span', null, 'Advanced CLI options'),
          advItemsSet.length > 0 && h('span', { class: 'tag' }, advItemsSet.join(', '))),
        h('div', { class: 'stack cfg-details-body' },
          h('div', { class: 'cfg-grid-2' },
            field('Aliases', aliasesInput, 'Comma-separated alternate @names', {
              fieldKey: `agent:${idx}:aliases`,
              error: val.byKey.get(`agent:${idx}:aliases`)?.message || '',
            }),
            field('Binary path override', h('div', { class: 'cfg-inline' },
              binaryInput,
              h('button', {
                type: 'button',
                class: 'btn btn--quiet btn--sm',
                onclick: () => probeBinary(sel.binary || selectedCLI?.binary || sel.cli, { id: sel.cli, protocol: selectedCLI?.protocol }),
              }, 'Test')),
              'Override executable path for this agent only')),
          field('CLI subagent', h('div', { class: 'stack cfg-gap-sm' },
            cliAgentInput,
            agentDiscPills.agentBlock),
            'Passed via --agent or {{agent}} when set.')))),

      // Card 2: Role instructions & hand-off
      h('section', { class: 'card stack' },
        h('div', { class: 'spread cfg-card-bar' },
          h('h3', { class: 'card-head cfg-card-head-plain' }, 'Role instructions & hand-off'),
          h('div', { class: 'cfg-guide-inline' },
            h('label', { class: 'caption', for: 'cfg-guide-f' }, 'Guide file'),
            guidePathInput)),
        h('span', {
          id: guideErrId,
          class: 'cfg-field-error',
          role: 'alert',
          hidden: !guideErr,
        }, guideErr),
        field('Hand-off rule', h('div', { class: 'stack cfg-gap-sm' },
          handOffArea,
          teammates.length > 0 && h('div', { class: 'row' },
            h('span', { class: 'caption' }, 'Insert teammate:'),
            ...teammates.map(t => h('button', {
              type: 'button',
              class: 'chip',
              onclick: () => {
                const s = handOffArea.selectionStart ?? handOffArea.value.length;
                const e = handOffArea.selectionEnd ?? handOffArea.value.length;
                handOffArea.setRangeText('@' + t.id + ' ', s, e, 'end');
                sel.hand_off = handOffArea.value;
                handOffArea.focus();
                markDirty('agents');
              },
            }, '@' + t.id)))),
          'Name the next @teammate or when to stop for ' + (C.config.sponsor || 'the sponsor') + '.'),
        field('Instructions (Markdown)', instructionsArea, 'Auto-reloaded when changed.')),

      // Card 3: Permissions & capabilities (collapsed by default with live summary)
      h('details', {
        class: 'card cfg-details cfg-perms-details',
        open: permsOpen ? '' : null,
        ontoggle: e => { C.openPerms.set(sel, e.target.open); },
      },
      h('summary', { class: 'cfg-perms-summary' },
        h('span', null, 'Permissions & capabilities'),
        h('span', { class: 'tag' }, permissionSummary(sel))),
      h('div', { class: 'stack cfg-details-body' },
        h('div', { class: 'row cfg-presets' },
          h('span', { class: 'label' }, 'Role presets:'),
          ...presets.map(p => {
            const active = sameCanSet(p.can, sel.can) && !!p.sees_changes === !!sel.sees_changes;
            return h('button', {
              type: 'button',
              class: 'cfg-toggle-pill',
              'aria-pressed': String(active),
              onclick: () => {
                sel.can = [...p.can];
                sel.sees_changes = p.sees_changes;
                C.openPerms.set(sel, true);
                markDirty('agents');
                render();
              },
            }, p.label);
          })),
        h('label', { class: 'cfg-check' },
          h('input', {
            type: 'checkbox',
            checked: !!sel.sees_changes,
            onchange: e => { sel.sees_changes = e.target.checked; markDirty('agents'); render(); },
          }),
          h('span', null, 'Include worktree git diff on every wake')),
        h('div', { class: 'cfg-perm-group' },
          h('div', { class: 'spread' },
            h('span', { class: 'label' }, 'Issue board rights'),
            hasAll && h('span', { class: 'caption' }, 'All sub-rights included in *')),
          h('label', { class: 'cfg-check cfg-check--master' },
            h('input', { type: 'checkbox', checked: hasAll, onchange: () => toggleCan('*') }),
            h('span', null, 'All issue & memory rights (*)')),
          h('div', { class: 'cfg-check-grid' + (hasAll ? ' is-covered' : '') },
            ...ISSUE_SUB_RIGHTS.map(r => h('label', { class: 'cfg-check' },
              h('input', {
                type: 'checkbox',
                checked: hasAll || canSet.has(r.key),
                disabled: hasAll,
                onchange: () => toggleCan(r.key),
              }),
              h('span', null, r.label)))),
          h('div', { class: 'row cfg-status-moves' + (hasMoveAll ? ' is-covered' : '') },
            h('span', { class: 'caption' }, hasMoveAll ? 'Can move issues to (all covered):' : 'Can move issues to:'),
            ...(C.config.statuses || []).map(stName => {
              const key = 'move:' + stName;
              const on = hasMoveAll || canSet.has(key);
              return h('button', {
                type: 'button',
                class: 'cfg-toggle-pill',
                'aria-pressed': String(on),
                disabled: hasMoveAll,
                onclick: () => toggleCan(key),
              }, stName);
            }))),
        h('div', { class: 'cfg-perm-group' },
          h('div', { class: 'spread' },
            h('span', { class: 'label' }, 'Memory access'),
            hasAll && h('span', { class: 'caption' }, 'Full admin granted by *')),
          h('div', { class: 'seg cfg-mem-seg', role: 'radiogroup', 'aria-label': 'Memory access' },
            ...memRadios.map(opt => {
              const active = hasAll ? opt.id === 'admin' : memMode === opt.id;
              return h('button', {
                type: 'button',
                role: 'radio',
                'aria-checked': String(active),
                'aria-pressed': String(active),
                disabled: hasAll,
                title: opt.hint,
                onclick: () => setMemoryMode(sel, opt.id),
              }, opt.label);
            })),
          !hasAll && memMode === 'standard' && h('div', { class: 'cfg-check-grid' },
            ...MEMORY_GRANULAR.map(r => h('label', { class: 'cfg-check' },
              h('input', { type: 'checkbox', checked: canSet.has(r.key), onchange: () => toggleCan(r.key) }),
              h('span', null, r.label))))),
        h('div', { class: 'cfg-perm-group' },
          h('span', { class: 'label' }, 'Preferred memory kinds in briefs'),
          h('div', { class: 'row' },
            ...MEMORY_KINDS.map(k => h('button', {
              type: 'button',
              class: 'cfg-toggle-pill',
              'aria-pressed': String(kindSet.has(k)),
              onclick: () => toggleKind(k),
            }, k)),
            h('span', { class: 'caption' }, 'Empty infers from role.'))))));

    return h('div', { class: 'cfg-agents-layout' }, list, editor);
  }

  // ---- Sub-tab 2: Coding Agent CLIs / Binaries ----

  function upsertCLI(spec) {
    C.config.clis = C.config.clis || [];
    const idx = C.config.clis.findIndex(c => c.id === spec.id);
    if (idx >= 0) C.config.clis[idx] = spec;
    else C.config.clis.push(spec);
    markDirty('clis');
  }

  function removeCLIOverride(cli) {
    const list = C.config.clis || [];
    const origIdx = list.findIndex(c => c.id === cli.id);
    if (origIdx < 0) return;
    const [removed] = list.splice(origIdx, 1);
    C.undo = {
      message: cli.builtin ? `Reset ${cli.label} to defaults` : `Removed CLI "${cli.id}"`,
      restore: () => {
        const at = Math.min(origIdx, C.config.clis.length);
        C.config.clis.splice(at, 0, removed);
        markDirty('clis');
        if (C.subtab !== 'clis') setSubtab('clis');
        else render();
      },
    };
    markDirty('clis');
    render();
  }

  function renderCLIsSubtab(val) {
    const configured = allConfiguredCLIs();
    const configuredIds = new Set(configured.map(c => c.id));
    const discoveredExtras = (C.binaries || []).filter(b => !b.configured && !configuredIds.has(b.id) && b.found);
    const foundCount = configured.filter(c => cliBinaryStatus(c.id, '').found === true).length;

    const toolbar = h('div', { class: 'spread cfg-subtab-bar' },
      h('div', { class: 'row' },
        C.returnToAgent && h('button', {
          type: 'button',
          class: 'btn btn--quiet btn--sm',
          onclick: () => {
            const ret = C.returnToAgent;
            C.returnToAgent = null;
            const byId = (C.config.agents || []).findIndex(a => a.id === ret.id);
            C.selectedAgentIdx = byId >= 0 ? byId : Math.min(ret.idx, Math.max(0, (C.config.agents || []).length - 1));
            setSubtab('agents');
          },
        }, `← Back to @${C.returnToAgent.id || 'agent'}`),
        h('span', { class: 'caption' }, `${foundCount} of ${configured.length} configured CLIs found`)),
      h('button', {
        id: 'cfg-rescan',
        type: 'button',
        class: 'btn btn--quiet btn--sm',
        disabled: C.rescanning,
        onclick: rescanBinaries,
      }, C.rescanning ? 'Rescanning…' : 'Rescan binaries'));

    const cliCards = configured.map(cli => {
      const st = cliBinaryStatus(cli.id, '');
      const savePatch = patch => {
        const next = {
          id: cli.id,
          label: patch.label ?? cli.label,
          binary: patch.binary ?? cli.binary,
          protocol: patch.protocol ?? cli.protocol,
          args: patch.args ?? cli.args,
          prompt_via: patch.prompt_via ?? cli.prompt_via,
          models: patch.models ?? cli.models,
        };
        upsertCLI(next);
      };

      const binInput = h('input', {
        class: 'input cfg-mono',
        value: cli.binary,
        placeholder: cli.id,
        autocorrect: 'off',
        autocapitalize: 'none',
        spellcheck: 'false',
        oninput: e => {
          savePatch({ binary: e.target.value.trim() });
          syncInlineValidation();
        },
      });

      const inUseBy = (C.config.agents || []).filter(a => a.cli === cli.id).map(a => '@' + a.id);
      const disc = cliDiscovery(cli);
      const pinnedSet = new Set(cli.models || []);
      const { modelBlock, agentBlock } = renderDiscoveryPills(disc.detectedModels, disc.detectedAgents, {
        selectedSet: pinnedSet,
        onToggleModel: id => {
          const next = [...(cli.models || [])];
          const pos = next.indexOf(id);
          if (pos >= 0) next.splice(pos, 1);
          else next.push(id);
          savePatch({ models: next });
          render();
        },
        filterKey: 'cli-' + cli.id,
        modelError: disc.modelError,
        agentError: disc.agentError,
        modelEmptyText: st.found === false ? 'Binary not found. Set the path above and click Test.' : 'No live model list reported.',
        agentEmptyText: st.found === false ? 'Binary not found.' : 'No CLI subagents reported.',
        headerActions: disc.detectedModels.length > 0 && h('div', { class: 'row cfg-gap-sm' },
          pinnedSet.size > 0 && h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            onclick: () => { savePatch({ models: [] }); render(); },
          }, 'Clear pinned')),
      });

      return h('article', { class: 'card stack cfg-cli-card' },
        h('div', { class: 'cfg-editor-head' },
          h('div', { class: 'row cfg-editor-title', 'data-station': String(C.selectedAgentIdx % 6) },
            h('strong', { class: 'cfg-cli-name' }, cli.label),
            h('span', { class: 'tag' }, cli.id),
            h('span', { class: 'tag' }, cli.builtin ? 'built-in' : 'custom'),
            statusTag(st)),
          h('div', { class: 'cfg-editor-actions' },
            !cli.builtin && inUseBy.length > 0
              ? h('span', { class: 'caption cfg-disabled-reason' }, `In use by ${inUseBy.join(', ')} (reassign first)`)
              : (inUseBy.length > 0 && h('span', { class: 'caption' }, 'Used by ' + inUseBy.join(', '))),
            cli.builtin && cli.overridden && h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => removeCLIOverride(cli) }, 'Reset default'),
            !cli.builtin && h('button', {
              type: 'button',
              class: 'btn btn--danger btn--sm',
              disabled: inUseBy.length > 0,
              onclick: () => removeCLIOverride(cli),
            }, 'Remove'))),
        st.path
          ? h('p', { class: 'cfg-path-line cfg-mono' }, 'Path: ' + st.path)
          : (st.error && h('p', { class: 'cfg-path-line cfg-path-line--bad' }, st.error)),
        h('div', { class: 'cfg-grid-3' },
          field('Display label', h('input', {
            class: 'input',
            value: cli.label,
            oninput: e => savePatch({ label: e.target.value }),
          })),
          field('Binary or full path', h('div', { class: 'cfg-inline' },
            binInput,
            h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => probeBinary(binInput.value, { id: cli.id, protocol: cli.protocol }) }, 'Test')),
            null, {
            fieldKey: `cli:${cli.id}:binary`,
            error: val.byKey.get(`cli:${cli.id}:binary`)?.message || '',
          }),
          field('Protocol', h('select', {
            class: 'select cfg-select-full',
            onchange: e => { savePatch({ protocol: e.target.value }); render(); },
          }, ...PROTOCOLS.map(p => h('option', { value: p.value, selected: cli.protocol === p.value }, p.label))))),
        h('div', { class: 'cfg-disc-box stack' },
          modelBlock,
          agentBlock),
        h('div', { class: 'cfg-grid-2' },
          field('Pinned models (optional)', h('input', {
            class: 'input cfg-mono',
            value: (cli.models || []).join(', '),
            placeholder: 'Comma-separated model IDs',
            autocorrect: 'off',
            autocapitalize: 'none',
            spellcheck: 'false',
            oninput: e => savePatch({ models: parseList(e.target.value) }),
          }), 'Blank uses live binary models.'),
          cli.protocol === 'generic' && field('Pass prompt via', h('select', {
            class: 'select cfg-select-full',
            onchange: e => savePatch({ prompt_via: e.target.value }),
          },
          h('option', { value: 'arg', selected: (cli.prompt_via || 'arg') === 'arg' }, 'Command argument ({{prompt}})'),
          h('option', { value: 'stdin', selected: cli.prompt_via === 'stdin' }, 'Standard input (stdin)')))),
        cli.protocol === 'generic' && field('Arguments (one per line)', h('textarea', {
          class: 'input cfg-mono',
          rows: 3,
          placeholder: '-p\n{{prompt}}',
          oninput: e => savePatch({ args: parseLines(e.target.value) }),
        }, (cli.args || []).join('\n')),
        'Tokens: {{prompt}}, {{model}}, {{agent}}, {{session}}, {{branch}}, {{root}}, {{dirs}}.'));
    });

    const newCliErrs = validateNewCli(C.newCliSubmitted);
    const newCliProbe = C.newCli.binary ? C.probeResults['bin:' + C.newCli.binary.trim()] : null;
    const newCliDisc = newCliProbe && !newCliProbe.busy && ((newCliProbe.detected_models || []).length || (newCliProbe.detected_agents || []).length)
      ? renderDiscoveryPills(newCliProbe.detected_models || [], newCliProbe.detected_agents || [], {
          filterKey: 'new-cli',
          modelError: newCliProbe.model_error || '',
          agentError: newCliProbe.agent_error || '',
        })
      : null;

    const newCliIdInput = h('input', {
      class: 'input cfg-mono',
      value: C.newCli.id,
      placeholder: 'e.g. gemini',
      'data-newcli-field': 'id',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      oninput: e => {
        C.newCli.id = e.target.value;
        syncInlineValidation();
      },
    });

    const newCliBinInput = h('input', {
      class: 'input cfg-mono',
      value: C.newCli.binary,
      placeholder: 'e.g. gemini or /usr/local/bin/my-cli',
      'data-newcli-field': 'binary',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      oninput: e => {
        C.newCli.binary = e.target.value;
        syncInlineValidation();
      },
    });

    const addCustomForm = h('section', { class: 'card stack' },
      h('h3', { class: 'card-head' }, 'Add custom CLI binary'),
      h('p', { class: 'muted' }, 'Register any local coding CLI or wrapper script.'),
      h('div', { class: 'cfg-grid-3' },
        field('CLI ID', newCliIdInput, 'Lowercase letters, digits, hyphens', {
          errorId: 'cfg-err-newcli-id',
          error: newCliErrs.id || '',
        }),
        field('Display label', h('input', {
          class: 'input',
          value: C.newCli.label,
          placeholder: 'e.g. Gemini CLI',
          oninput: e => { C.newCli.label = e.target.value; },
        })),
        field('Binary or path', h('div', { class: 'cfg-inline' },
          newCliBinInput,
          h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => probeBinary(C.newCli.binary, { id: C.newCli.id, protocol: C.newCli.protocol }) }, 'Test')),
          null, {
          errorId: 'cfg-err-newcli-binary',
          error: newCliErrs.binary || '',
        })),
      newCliProbe?.path && h('p', { class: 'cfg-path-line cfg-mono' }, 'Path: ' + newCliProbe.path),
      newCliProbe?.found === false && newCliProbe?.error && h('p', { class: 'cfg-path-line cfg-path-line--bad' }, newCliProbe.error),
      newCliDisc && h('div', { class: 'cfg-disc-box stack' }, newCliDisc.modelBlock, newCliDisc.agentBlock),
      h('div', { class: 'cfg-grid-3' },
        field('Protocol', h('select', {
          class: 'select cfg-select-full',
          onchange: e => { C.newCli.protocol = e.target.value; render(); },
        }, ...PROTOCOLS.map(p => h('option', { value: p.value, selected: C.newCli.protocol === p.value }, p.label)))),
        field('Pinned models (optional)', h('input', {
          class: 'input cfg-mono',
          value: C.newCli.modelsText,
          placeholder: 'Comma-separated models',
          autocorrect: 'off',
          autocapitalize: 'none',
          spellcheck: 'false',
          oninput: e => { C.newCli.modelsText = e.target.value; },
        })),
        C.newCli.protocol === 'generic' && field('Pass prompt via', h('select', {
          class: 'select cfg-select-full',
          onchange: e => { C.newCli.promptVia = e.target.value; },
        },
        h('option', { value: 'arg', selected: C.newCli.promptVia === 'arg' }, 'Command argument ({{prompt}})'),
        h('option', { value: 'stdin', selected: C.newCli.promptVia === 'stdin' }, 'Standard input (stdin)')))),
      C.newCli.protocol === 'generic' && field('Arguments (one per line)', h('textarea', {
        class: 'input cfg-mono',
        rows: 3,
        placeholder: '-p\n{{prompt}}',
        oninput: e => { C.newCli.argsText = e.target.value; },
      }, C.newCli.argsText)),
      h('div', { class: 'row' },
        h('button', {
          type: 'button',
          class: 'btn btn--quiet btn--sm',
          onclick: () => {
            C.newCliSubmitted = true;
            const errs = validateNewCli(true);
            if (errs.id || errs.binary) {
              syncInlineValidation();
              (errs.id ? newCliIdInput : newCliBinInput).focus();
              return;
            }
            const id = C.newCli.id.trim();
            const binary = C.newCli.binary.trim();
            upsertCLI({
              id,
              label: C.newCli.label.trim() || id,
              binary,
              protocol: C.newCli.protocol,
              args: C.newCli.protocol === 'generic' ? parseLines(C.newCli.argsText) : [],
              prompt_via: C.newCli.protocol === 'generic' ? C.newCli.promptVia : '',
              models: parseList(C.newCli.modelsText),
            });
            C.newCli = { id: '', label: '', binary: '', protocol: 'generic', argsText: '-p\n{{prompt}}', promptVia: 'arg', modelsText: '' };
            C.newCliSubmitted = false;
            render();
            host.toast(`Added CLI "${id}".`);
          },
        }, '+ Add CLI binary')));

    return h('div', { class: 'stack' },
      toolbar,
      discoveredExtras.length > 0 && h('section', { class: 'card stack' },
        h('h3', { class: 'card-head' }, `Detected on this machine (${discoveredExtras.length})`),
        h('p', { class: 'muted' }, 'Installed CLIs ready to add with one click.'),
        h('div', { class: 'cfg-detected-grid' }, discoveredExtras.map(b => {
          const mc = (b.detected_models || []).length;
          const ac = (b.detected_agents || []).length;
          const metaSummary = [
            mc ? `${mc} model${mc === 1 ? '' : 's'}` : '',
            ac ? `${ac} agent${ac === 1 ? '' : 's'}` : '',
          ].filter(Boolean).join(' · ');
          const ver = compactVersion(b.version);
          return h('div', { class: 'cfg-detected-card' },
            h('div', { class: 'cfg-detected-head' },
              h('strong', null, b.label || b.id),
              h('span', { class: 'tag cfg-status-tag', 'data-status': 'done' }, ver || 'Found')),
            h('span', { class: 'caption cfg-mono' }, b.path),
            metaSummary && h('span', { class: 'caption' }, metaSummary),
            h('button', {
              type: 'button',
              class: 'btn btn--quiet btn--sm',
              onclick: () => {
                upsertCLI({
                  id: b.id,
                  label: b.label || b.id,
                  binary: b.path || b.binary,
                  protocol: b.protocol || 'generic',
                  args: b.args || ['-p', '{{prompt}}'],
                  prompt_via: b.prompt_via || 'arg',
                  models: [],
                });
                render();
                host.toast(`Added ${b.label || b.id}.`);
              },
            }, '+ Add to factory'));
        }))),
      h('div', { class: 'stack' }, ...cliCards),
      addCustomForm);
  }

  // ---- Sub-tab 3: Shared Instructions (AGENTS.md) ----

  function renderSharedSubtab() {
    return h('section', { class: 'card stack cfg-shared' },
      h('div', { class: 'spread' },
        h('h3', { class: 'card-head' }, 'Shared team rules (AGENTS.md)'),
        h('span', { class: 'caption cfg-mono' }, (C.factoryRoot ? C.factoryRoot + '/' : '') + 'AGENTS.md')),
      h('p', { class: 'muted' }, 'Read by every agent on session start and auto-reloaded when changed.'),
      h('textarea', {
        class: 'input cfg-editor cfg-editor--tall',
        rows: 22,
        placeholder: '# Team rules\n\n- Deliver one story at a time.\n- Run gates before handing off.\n- Ask the sponsor before merging to main.',
        oninput: e => { C.sharedInstructions = e.target.value; markDirty('shared'); },
      }, C.sharedInstructions));
  }

  // ---- Sub-tab 4: Project, Board Statuses, Repositories & Memory ----

  function removeBoardColumn(i) {
    const statuses = C.config.statuses || [];
    if (statuses.length <= 1) return;
    const [colName] = statuses.splice(i, 1);
    const permKey = 'move:' + colName;
    const affected = [];
    for (const a of C.config.agents || []) {
      const ci = (a.can || []).indexOf(permKey);
      if (ci >= 0) {
        a.can.splice(ci, 1);
        affected.push({ agent: a, idx: ci, label: '@' + (a.id || 'unnamed') });
      }
    }
    if (affected.length) markDirty('agents');
    const note = affected.length
      ? `Removed column "${colName}" (cleared move permission on ${affected.map(x => x.label).join(', ')})`
      : `Removed column "${colName}"`;
    C.undo = {
      message: note,
      restore: () => {
        const at = Math.min(i, C.config.statuses.length);
        C.config.statuses.splice(at, 0, colName);
        for (const item of affected) {
          if (C.config.agents.includes(item.agent) && !(item.agent.can || []).includes(permKey)) {
            item.agent.can = item.agent.can || [];
            item.agent.can.splice(Math.min(item.idx, item.agent.can.length), 0, permKey);
          }
        }
        markDirty('project');
        if (affected.length) markDirty('agents');
        if (C.subtab !== 'project') setSubtab('project');
        else render();
      },
    };
    markDirty('project');
    render();
  }

  function removeRepo(i) {
    const repos = C.config.repos || [];
    const [removed] = repos.splice(i, 1);
    if (!removed) return;
    C.undo = {
      message: `Removed repository "${removed.slot || removed.path || 'unnamed'}"`,
      restore: () => {
        const at = Math.min(i, C.config.repos.length);
        C.config.repos.splice(at, 0, removed);
        markDirty('project');
        if (C.subtab !== 'project') setSubtab('project');
        else render();
      },
    };
    markDirty('project');
    render();
  }

  function renderProjectSubtab(val) {
    const cfg = C.config;
    const statuses = cfg.statuses || [];
    const repos = cfg.repos || [];
    const mem = cfg.memory || { cache_ttl_seconds: 300, reset_input_tokens: 40000, brief_max_items: 8, brief_max_chars: 4800 };
    cfg.memory = mem;

    const repoStatusFor = r => {
      const pathKey = String(r.path || '').trim();
      if (pathKey && C.repoChecks[pathKey]) return C.repoChecks[pathKey];
      return C.repoStatus.find(x => x.slot === r.slot && x.path === r.path) || null;
    };

    const addColumn = () => {
      const s = C.newStatus.trim();
      if (!s) return;
      if (statuses.some(x => x.trim().toLowerCase() === s.toLowerCase())) {
        host.toast(`Column "${s}" already exists.`, true);
        return;
      }
      statuses.push(s);
      C.newStatus = '';
      markDirty('project');
      render();
      requestAnimationFrame(() => $('cfg-new-status')?.focus());
    };

    const statusRows = statuses.map((st, i) => {
      const err = val.byKey.get(`status:${i}`)?.message || '';
      const errId = 'cfg-err-' + cssId(`status:${i}`);
      const inp = h('input', {
        class: 'input',
        value: st,
        'aria-label': `Column ${i + 1} name`,
        'data-field-key': `status:${i}`,
        'aria-describedby': errId,
        'aria-invalid': err ? 'true' : null,
        oninput: e => {
          statuses[i] = e.target.value;
          markDirty('project');
          syncInlineValidation();
        },
      });
      return h('div', { class: 'stack cfg-gap-xs' },
        h('div', { class: 'cfg-inline' },
          h('span', { class: 'station-no' }, String(i + 1).padStart(2, '0')),
          inp,
          h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            disabled: i === 0,
            title: `Move ${st || 'column'} up`,
            'aria-label': `Move ${st || 'column'} up`,
            onclick: () => { const [x] = statuses.splice(i, 1); statuses.splice(i - 1, 0, x); markDirty('project'); render(); },
          }, '↑'),
          h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            disabled: i === statuses.length - 1,
            title: `Move ${st || 'column'} down`,
            'aria-label': `Move ${st || 'column'} down`,
            onclick: () => { const [x] = statuses.splice(i, 1); statuses.splice(i + 1, 0, x); markDirty('project'); render(); },
          }, '↓'),
          h('button', {
            type: 'button',
            class: 'btn btn--danger btn--sm',
            disabled: statuses.length <= 1,
            'aria-label': `Remove ${st || 'column'}`,
            onclick: () => removeBoardColumn(i),
          }, 'Remove')),
        h('span', { id: errId, class: 'cfg-field-error', role: 'alert', hidden: !err }, err));
    });

    const repoRows = repos.map((r, i) => {
      const rs = repoStatusFor(r);
      const badge = !rs ? h('span', { class: 'tag' }, 'Unchecked')
        : rs.busy ? h('span', { class: 'tag', 'data-status': 'running' }, 'Checking…')
        : rs.is_git ? h('span', { class: 'tag', 'data-status': 'done' }, 'Git repo OK')
        : rs.exists ? h('span', { class: 'tag', 'data-status': 'interrupted' }, 'No .git folder')
        : h('span', { class: 'tag', 'data-status': 'failed' }, 'Path not found');

      const slotInput = h('input', {
        class: 'input cfg-mono',
        value: r.slot || '',
        placeholder: 'app',
        autocorrect: 'off',
        autocapitalize: 'none',
        spellcheck: 'false',
        oninput: e => {
          r.slot = e.target.value;
          markDirty('project');
          syncInlineValidation();
        },
      });

      const pathInput = h('input', {
        class: 'input cfg-mono',
        value: r.path || '',
        placeholder: '../my-app',
        autocorrect: 'off',
        autocapitalize: 'none',
        spellcheck: 'false',
        oninput: e => {
          r.path = e.target.value;
          markDirty('project');
          syncInlineValidation();
        },
      });

      return h('div', { class: 'cfg-repo-item stack cfg-gap-xs' },
        h('div', { class: 'cfg-repo-row' },
          field('Slot', slotInput, null, {
            fieldKey: `repo:${i}:slot`,
            error: val.byKey.get(`repo:${i}:slot`)?.message || '',
          }),
          field('Path', h('div', { class: 'cfg-inline' },
            pathInput,
            h('button', {
              type: 'button',
              class: 'btn btn--quiet btn--sm',
              disabled: !!rs?.busy,
              onclick: () => checkRepoPath(r),
            }, rs?.busy ? 'Checking…' : 'Check')),
            null, {
            fieldKey: `repo:${i}:path`,
            error: val.byKey.get(`repo:${i}:path`)?.message || '',
          }),
          field('Gates command', h('input', {
            class: 'input cfg-mono',
            value: r.gates || '',
            placeholder: 'make test',
            oninput: e => { r.gates = e.target.value; markDirty('project'); },
          })),
          h('div', { class: 'cfg-repo-actions' },
            badge,
            h('button', {
              type: 'button',
              class: 'btn btn--danger btn--sm',
              onclick: () => removeRepo(i),
            }, 'Remove'))),
        rs?.abs && h('span', { class: 'cfg-path-line cfg-mono' }, 'Resolved: ' + rs.abs));
    });

    const jsonText = JSON.stringify(cfg, null, 2);

    return h('div', { class: 'stack' },
      h('section', { class: 'card stack' },
        h('h3', { class: 'card-head' }, 'Project identity'),
        h('div', { class: 'cfg-grid-3' },
          field('Project name', h('input', {
            class: 'input',
            value: cfg.project || '',
            placeholder: 'Beltwright',
            oninput: e => { cfg.project = e.target.value; markDirty('project'); },
          })),
          field('Sponsor name', h('input', {
            class: 'input',
            value: cfg.sponsor || '',
            placeholder: 'Your name',
            oninput: e => { cfg.sponsor = e.target.value; markDirty('project'); },
          }), 'Escalation contact'),
          field('Issue key prefix', h('input', {
            class: 'input cfg-mono',
            value: cfg.issue_key || '',
            placeholder: 'EX',
            autocorrect: 'off',
            autocapitalize: 'characters',
            spellcheck: 'false',
            oninput: e => {
              cfg.issue_key = e.target.value;
              markDirty('project');
              syncInlineValidation();
            },
          }), 'e.g. EX gives EX-1', {
            fieldKey: 'project:issue_key',
            error: val.byKey.get('project:issue_key')?.message || '',
          }))),

      h('section', { class: 'card stack' },
        h('div', { class: 'spread' },
          h('h3', { class: 'card-head' }, 'Repositories'),
          h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            onclick: () => {
              repos.push({ slot: 'repo' + (repos.length + 1), path: '../my-repo', gates: '' });
              markDirty('project');
              render();
            },
          }, '+ Add repository')),
        repos.length
          ? h('div', { class: 'stack' }, ...repoRows)
          : h('p', { class: 'muted' }, 'No repositories yet. Add one for worktrees, diffs, and gates.')),

      h('section', { class: 'card stack' },
        h('h3', { class: 'card-head' }, 'Board columns'),
        h('p', { class: 'muted' }, 'Workflow order. Last column counts as done.'),
        h('div', { class: 'stack cfg-gap-sm' }, ...statusRows),
        h('div', { class: 'cfg-inline' },
          h('input', {
            id: 'cfg-new-status',
            class: 'input',
            value: C.newStatus,
            placeholder: 'New column name (press Enter to add)',
            'aria-label': 'New column name',
            oninput: e => { C.newStatus = e.target.value; },
            onkeydown: e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addColumn();
              }
            },
          }),
          h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            onclick: addColumn,
          }, '+ Add column'))),

      h('details', { class: 'card cfg-details' },
        h('summary', null, 'Memory & prompt-cache tuning'),
        h('div', { class: 'cfg-grid-2 cfg-details-body' },
          field('Memory mode', h('select', {
            class: 'select',
            onchange: e => { mem.mode = e.target.value; markDirty('project'); },
          }, ...[['full', 'Full (default)'], ['lean', 'Lean'], ['off', 'Off (benchmark control)']]
            .map(([value, label]) => h('option', { value, selected: (mem.mode || 'full') === value ? '' : null }, label))),
          'FACTORY_MEMORY_MODE, if set, overrides this'),
          field('Cache TTL (seconds)', h('input', {
            class: 'input',
            type: 'number',
            min: '0',
            value: String(mem.cache_ttl_seconds ?? 300),
            oninput: e => { mem.cache_ttl_seconds = Number(e.target.value) || 0; markDirty('project'); },
          }), 'Idle timeout before cache reset'),
          field('Reset token threshold', h('input', {
            class: 'input',
            type: 'number',
            min: '0',
            value: String(mem.reset_input_tokens ?? 40000),
            oninput: e => { mem.reset_input_tokens = Number(e.target.value) || 0; markDirty('project'); },
          }), 'Re-anchor above this input token count'),
          field('Brief max items', h('input', {
            class: 'input',
            type: 'number',
            min: '1',
            value: String(mem.brief_max_items ?? 8),
            oninput: e => { mem.brief_max_items = Number(e.target.value) || 8; markDirty('project'); },
          })),
          field('Brief max characters', h('input', {
            class: 'input',
            type: 'number',
            min: '500',
            value: String(mem.brief_max_chars ?? 4800),
            oninput: e => { mem.brief_max_chars = Number(e.target.value) || 4800; markDirty('project'); },
          })))),

      h('details', { class: 'card cfg-details' },
        h('summary', null, 'Generated factory.json (read-only)'),
        h('div', { class: 'stack cfg-details-body' },
          h('div', { class: 'row' },
            h('button', {
              type: 'button',
              class: 'btn btn--quiet btn--sm',
              onclick: async () => {
                try {
                  await navigator.clipboard.writeText(jsonText);
                  host.toast('Copied factory.json.');
                } catch {
                  host.toast('Clipboard copy failed.', true);
                }
              },
            }, 'Copy JSON')),
          h('pre', { class: 'log cfg-json-preview' }, jsonText))));
  }

  function render() {
    const val = validateAll();
    updateChrome(val);
    const body = $('cfg-body');
    if (!body) return;
    if (!C.config) {
      body.replaceChildren(h('p', { class: 'muted' }, 'Loading configuration…'));
      return;
    }
    let view;
    switch (C.subtab) {
      case 'clis': view = renderCLIsSubtab(val); break;
      case 'shared': view = renderSharedSubtab(); break;
      case 'project': view = renderProjectSubtab(val); break;
      default: view = renderAgentsSubtab(val); break;
    }
    body.replaceChildren(view);
  }

  function setup(deps) {
    host = deps;
    for (const tab of SUBTABS) {
      $('cfg-tab-' + tab)?.addEventListener('click', () => {
        setSubtab(tab);
      });
    }
    $('cfg-tabs')?.addEventListener('keydown', e => {
      let next = null;
      const idx = SUBTABS.indexOf(C.subtab);
      if (e.key === 'ArrowLeft') next = SUBTABS[(idx - 1 + SUBTABS.length) % SUBTABS.length];
      else if (e.key === 'ArrowRight') next = SUBTABS[(idx + 1) % SUBTABS.length];
      else if (e.key === 'Home') next = SUBTABS[0];
      else if (e.key === 'End') next = SUBTABS[SUBTABS.length - 1];
      if (!next) return;
      e.preventDefault();
      setSubtab(next);
      $('cfg-tab-' + next)?.focus();
    });
    $('cfg-discard')?.addEventListener('click', promptDiscard);
    window.addEventListener('beforeunload', e => {
      if (C.dirty) e.preventDefault();
    });
    $('cfg-save')?.addEventListener('click', save);

    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !$('tab-config')?.hidden) {
        e.preventDefault();
        if (C.dirty || !C.configExists) save();
      }
    });
  }

  window.FactoryConfig = {
    setup,
    load,
    getSubtab: () => C.subtab,
    setSubtab,
    onConfigEvent: () => load(false),
  };
})();
