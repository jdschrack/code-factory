'use strict';

// Visual Config UI for Beltwright: agents, role instructions, shared AGENTS.md, coding agent CLIs/binaries, and project settings.
(() => {
  const ISSUE_RIGHTS = [
    { key: '*', label: 'All issue & memory rights (*)' },
    { key: 'create', label: 'Create issues' },
    { key: 'set', label: 'Edit issue fields (title, branch, priority, parent)' },
    { key: 'link', label: 'Link issues' },
    { key: 'rank', label: 'Reorder backlog' },
    { key: 'move', label: 'Move to any status' },
  ];

  const MEMORY_RIGHTS = [
    { key: 'memory:project', label: 'Record project-wide memory' },
    { key: 'memory:supersede', label: 'Supersede any memory' },
    { key: 'memory:quarantine', label: 'Archive & quarantine memories' },
    { key: 'memory:*', label: 'Full memory permissions' },
    { key: 'memory:readonly', label: 'Read-only memory (block writes)' },
  ];

  const MEMORY_KINDS = ['reuse', 'ruling', 'pitfall', 'decision'];
  const PROTOCOLS = [
    { value: 'claude', label: 'Claude Code (stream-json)' },
    { value: 'codex', label: 'OpenAI Codex CLI (exec json)' },
    { value: 'agy', label: 'Antigravity CLI (stream-json)' },
    { value: 'generic', label: 'Generic CLI (custom args / stdin)' },
  ];

  let host = null;
  const C = {
    subtab: 'agents', // 'agents' | 'clis' | 'shared' | 'project'
    loaded: false,
    saving: false,
    dirty: false,
    configExists: true,
    factoryRoot: '',
    config: null,
    sharedInstructions: '',
    agentInstructions: {},
    binaries: [],
    repoStatus: [],
    selectedAgentIdx: 0,
    probeResults: {}, // key -> {found, path, version, error, busy, detected_models, detected_agents, model_error, agent_error}
    modelFilter: {},  // key -> filter text for long model lists
    newCli: { id: '', label: '', binary: '', protocol: 'generic', argsText: '-p\n{{prompt}}', promptVia: 'arg', modelsText: '' },
    newStatus: '',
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

  function builtinMeta(id) {
    return C.binaries.find(b => b.id === id && b.builtin) || null;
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
    const probeKey = overrideBin ? 'bin:' + overrideBin : 'cli:' + cliId;
    if (C.probeResults[probeKey]) return C.probeResults[probeKey];
    if (overrideBin) return { found: null, label: 'Custom path (click Test)' };
    const cli = allConfiguredCLIs().find(c => c.id === cliId);
    if (!cli) return { found: false, error: 'Unknown CLI' };
    if (C.probeResults['bin:' + cli.binary]) return C.probeResults['bin:' + cli.binary];
    if (cli.detected && (cli.detected.binary === cli.binary || cli.detected.path === cli.binary)) {
      return { found: cli.detected.found, path: cli.detected.path, version: cli.detected.version, error: cli.detected.error };
    }
    return { found: null, label: 'Not checked yet' };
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

  function markDirty() {
    C.dirty = true;
    updateHeader();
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

  function updateHeader() {
    const pill = $('cfg-status');
    if (pill) {
      if (C.dirty) {
        pill.textContent = 'Unsaved changes';
        pill.dataset.status = 'interrupted';
      } else if (!C.configExists) {
        pill.textContent = 'Not saved yet — save to write factory.json';
        pill.dataset.status = 'running';
      } else {
        pill.textContent = 'Saved · ' + (C.factoryRoot ? C.factoryRoot.split('/').pop() + '/factory.json' : 'factory.json');
        pill.dataset.status = 'done';
      }
    }
    const saveBtn = $('cfg-save');
    if (saveBtn) {
      saveBtn.disabled = C.saving || (!C.dirty && C.configExists);
      saveBtn.textContent = C.saving ? 'Saving…' : 'Save & apply';
    }
    const discardBtn = $('cfg-discard');
    if (discardBtn) discardBtn.disabled = C.saving || !C.dirty;
    for (const tab of ['agents', 'clis', 'shared', 'project']) {
      const btn = $('cfg-tab-' + tab);
      if (!btn) continue;
      const active = C.subtab === tab;
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
    }
    updateRailBadge();
  }

  function applyServerPayload(data) {
    C.loaded = true;
    C.dirty = false;
    C.configExists = data.config_exists !== false;
    C.factoryRoot = data.factory_root || '';
    C.config = clone(data.config || { project: 'Beltwright', sponsor: 'Sam', issue_key: 'EX', statuses: ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'], clis: [], repos: [], agents: [] });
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
    C.binaries = data.binaries || [];
    C.repoStatus = data.repo_status || [];
    C.probeResults = {};
    if (C.selectedAgentIdx >= C.config.agents.length) {
      C.selectedAgentIdx = Math.max(0, C.config.agents.length - 1);
    }
    render();
  }

  async function load(force = false) {
    if (C.dirty && !force) {
      updateHeader();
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
    const btn = $('cfg-rescan');
    if (btn) btn.disabled = true;
    try {
      const { binaries } = await host.api('GET', '/api/config/binaries');
      C.binaries = binaries || [];
      C.probeResults = {};
      render();
      const found = C.binaries.filter(b => b.found).length;
      host.toast(`Detected ${found} installed coding agent binar${found === 1 ? 'y' : 'ies'}.`);
    } catch (err) {
      host.fail(err);
    } finally {
      if (btn) btn.disabled = false;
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

  async function save() {
    if (!C.config || C.saving) return;
    C.saving = true;
    updateHeader();
    try {
      const payload = {
        config: C.config,
        shared_instructions: C.sharedInstructions,
        agent_instructions: C.agentInstructions,
      };
      const saved = await host.api('PUT', '/api/config', payload);
      applyServerPayload(saved);
      await host.reloadBootstrap();
      host.toast('Configuration saved and applied live.');
    } catch (err) {
      host.fail(err);
    } finally {
      C.saving = false;
      updateHeader();
    }
  }

  function compactVersion(v) {
    const line = String(v || '').split(/\r?\n/)[0].trim();
    if (!line || /no such file|error:|permission denied|exception/i.test(line)) return '';
    return line.length > 26 ? line.slice(0, 25) + '…' : line;
  }

  function statusTag(st) {
    if (st.busy) return h('span', { class: 'tag cfg-status-tag', 'data-status': 'running' }, 'Testing…');
    if (st.found === true) {
      const ver = compactVersion(st.version);
      const tip = [st.path, st.version].filter(Boolean).join(' — ');
      return h('span', { class: 'tag cfg-status-tag', 'data-status': 'done', title: tip },
        ver ? `Found · ${ver}` : 'Found');
    }
    if (st.found === false) {
      return h('span', { class: 'tag cfg-status-tag', 'data-status': 'failed', title: st.error || '' }, 'Not found');
    }
    return h('span', { class: 'tag cfg-status-tag' }, st.label || 'Unchecked');
  }

  function field(labelText, control, hintText) {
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
    }
    return h('div', { class: 'field' },
      h('label', forId ? { for: forId } : null, labelText),
      control,
      hintText && h('span', { class: 'hint cfg-hint' }, hintText));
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
    const q = filterVal.trim().toLowerCase();
    const visibleModels = q
      ? models.filter(m => m.id.toLowerCase().includes(q) || (m.label || '').toLowerCase().includes(q))
      : models;

    const modelBlock = h('div', { class: 'cfg-disc-section' },
      h('div', { class: 'spread cfg-disc-head' },
        h('span', { class: 'label' }, `Models from binary (${models.length})`),
        h('div', { class: 'row cfg-gap-sm' },
          models.length > 8 && filterKey && h('input', {
            type: 'search',
            class: 'input cfg-filter-input',
            value: filterVal,
            placeholder: 'Filter models…',
            'aria-label': 'Filter models',
            autocorrect: 'off',
            autocapitalize: 'none',
            spellcheck: 'false',
            oninput: e => {
              C.modelFilter[filterKey] = e.target.value;
              const start = e.target.selectionStart;
              render();
              const next = document.querySelector(`[data-filter-key="${filterKey}"]`);
              if (next) {
                next.focus();
                if (typeof start === 'number') next.setSelectionRange(start, start);
              }
            },
            'data-filter-key': filterKey,
          }),
          headerActions)),
      visibleModels.length > 0
        ? h('div', { class: 'cfg-chip-scroll' }, ...visibleModels.map(m => {
            const active = selectedSet ? selectedSet.has(m.id) : false;
            const title = m.label && m.label !== m.id ? `${m.label} (${m.id})` : m.id;
            if (onToggleModel) {
              return h('button', {
                type: 'button',
                class: 'cfg-toggle-pill',
                'aria-pressed': String(active),
                title,
                onclick: () => onToggleModel(m.id),
              }, (active ? '✓ ' : '+ ') + m.id);
            }
            return h('span', { class: 'tag cfg-mono', title }, m.id);
          }))
        : h('p', { class: 'caption' },
            models.length > 0 ? `No models matching "${filterVal}".` : (modelError || modelEmptyText || 'No non-interactive model list reported by this binary.')));

    const agentBlock = h('div', { class: 'cfg-disc-section' },
      h('div', { class: 'spread cfg-disc-head' },
        h('span', { class: 'label' }, `Agents from binary (${agentsList.length})`)),
      agentsList.length > 0
        ? h('div', { class: 'cfg-chip-scroll' }, ...agentsList.map(a => {
            const metaParts = [];
            if (a.label && a.label !== a.id) metaParts.push(a.label);
            if (a.source) metaParts.push(a.source);
            if (a.description) metaParts.push(a.description);
            const title = metaParts.length ? `${a.id} — ${metaParts.join(' · ')}` : a.id;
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
        : h('p', { class: 'caption' }, agentError || agentEmptyText || 'No CLI subagents reported by this binary.'));

    return { modelBlock, agentBlock };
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
    C.config.agents.push({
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
    });
    C.agentInstructions[id] = `# ${id.toUpperCase()} role guide\n\n## Responsibilities\n- \n\n## Boundaries\n- \n`;
    C.selectedAgentIdx = C.config.agents.length - 1;
    markDirty();
    render();
  }

  function duplicateAgent(idx) {
    const src = C.config.agents[idx];
    if (!src) return;
    const copy = clone(src);
    const existing = new Set(C.config.agents.map(a => a.id));
    let n = 2;
    let id = src.id + n;
    while (existing.has(id)) { n++; id = src.id + n; }
    copy.id = id;
    copy.aliases = [];
    copy.guide = `agents/${id}.md`;
    C.config.agents.splice(idx + 1, 0, copy);
    C.agentInstructions[id] = C.agentInstructions[src.id] || '';
    C.selectedAgentIdx = idx + 1;
    markDirty();
    render();
  }

  function moveAgent(idx, delta) {
    const next = idx + delta;
    if (next < 0 || next >= C.config.agents.length) return;
    const [item] = C.config.agents.splice(idx, 1);
    C.config.agents.splice(next, 0, item);
    C.selectedAgentIdx = next;
    markDirty();
    render();
  }

  function removeAgent(idx) {
    if (C.config.agents.length <= 1) return;
    const [removed] = C.config.agents.splice(idx, 1);
    if (removed) delete C.agentInstructions[removed.id];
    C.selectedAgentIdx = Math.min(C.selectedAgentIdx, C.config.agents.length - 1);
    markDirty();
    render();
  }

  function renderAgentsSubtab() {
    const agents = C.config.agents || [];
    const sel = agents[C.selectedAgentIdx] || null;
    const clis = allConfiguredCLIs();

    const list = h('aside', { class: 'cfg-roster', 'aria-label': 'Configured agents' },
      h('div', { class: 'spread cfg-roster-head' },
        h('h3', { class: 'card-head' }, `Team Roster (${agents.length})`),
        h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: addAgent }, '+ Add agent')),
      h('div', { class: 'cfg-agent-items' }, agents.map((a, i) => {
        const st = cliBinaryStatus(a.cli, a.binary);
        const active = i === C.selectedAgentIdx;
        return h('div', {
          class: 'cfg-agent-item',
          'data-station': String(i % 6),
          'data-active': active ? 'true' : null,
        },
        h('button', {
          type: 'button',
          class: 'cfg-agent-select',
          'aria-current': active ? 'true' : null,
          onclick: () => { C.selectedAgentIdx = i; render(); },
        },
        h('span', { class: 'cfg-agent-head' },
          h('span', { class: 'station-no' }, String(i + 1).padStart(2, '0')),
          h('strong', null, '@' + (a.id || 'unnamed')),
          h('span', { class: 'cfg-dot', 'data-ok': st.found === true ? 'true' : st.found === false ? 'false' : 'unknown', title: st.path || st.error || '' })),
        h('span', { class: 'cfg-agent-sub muted' }, `${a.role || 'No role'} · ${a.cli}`)),
        h('div', { class: 'cfg-agent-order' },
          h('button', { type: 'button', class: 'btn btn--quiet btn--sm', disabled: i === 0, title: 'Move earlier on the line', 'aria-label': `Move ${a.id} up`, onclick: () => moveAgent(i, -1) }, '↑'),
          h('button', { type: 'button', class: 'btn btn--quiet btn--sm', disabled: i === agents.length - 1, title: 'Move later on the line', 'aria-label': `Move ${a.id} down`, onclick: () => moveAgent(i, 1) }, '↓')));
      })));

    if (!sel) {
      return h('div', { class: 'cfg-agents-layout' }, list,
        h('div', { class: 'empty' }, h('p', { class: 'empty-title' }, 'No agents yet.'),
          h('button', { type: 'button', class: 'btn', onclick: addAgent }, 'Add first agent')));
    }

    const canSet = new Set(sel.can || []);
    const toggleCan = key => {
      if (canSet.has(key)) canSet.delete(key);
      else canSet.add(key);
      sel.can = [...canSet];
      markDirty();
      render();
    };
    const kindSet = new Set(sel.memory_kinds || []);
    const toggleKind = key => {
      if (kindSet.has(key)) kindSet.delete(key);
      else kindSet.add(key);
      sel.memory_kinds = [...kindSet];
      markDirty();
      render();
    };

    const selectedCLI = clis.find(c => c.id === sel.cli);
    const binSt = cliBinaryStatus(sel.cli, sel.binary);
    const disc = cliDiscovery(selectedCLI, sel.binary);
    const availableModels = availableModelsForCLI(selectedCLI, sel.binary);
    const selModelSet = new Set(sel.models || []);
    const idInput = h('input', {
      class: 'input',
      value: sel.id || '',
      placeholder: 'e.g. planner, builder, designer',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      oninput: e => {
        const oldId = sel.id;
        const nextId = e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (nextId !== oldId) {
          const prevText = C.agentInstructions[oldId];
          if (prevText !== undefined && C.agentInstructions[nextId] === undefined) {
            C.agentInstructions[nextId] = prevText;
            delete C.agentInstructions[oldId];
          }
          if (!sel.guide || sel.guide === `agents/${oldId}.md`) {
            sel.guide = nextId ? `agents/${nextId}.md` : '';
          }
          sel.id = nextId;
          markDirty();
        }
      },
      onblur: () => render(),
    });

    const cliSelect = h('select', {
      class: 'select cfg-select-full',
      onchange: e => {
        sel.cli = e.target.value;
        const info = clis.find(c => c.id === sel.cli);
        if (info?.models?.length && (!sel.models || !sel.models.length)) {
          sel.models = [...info.models];
        }
        markDirty();
        render();
      },
    },
    ...clis.map(c => {
      const s = cliBinaryStatus(c.id, '');
      const badge = s.found === true ? 'Found' : s.found === false ? 'Not found' : 'Custom';
      return h('option', { value: c.id, selected: sel.cli === c.id }, `${c.label} (${c.id}) — ${badge}`);
    }),
    !selectedCLI && sel.cli && h('option', { value: sel.cli, selected: true }, `${sel.cli} (not configured)`));

    const handOffArea = h('textarea', {
      class: 'input',
      rows: 2,
      placeholder: 'When your change is complete and its gates pass, end with @reviewer.',
      oninput: e => { sel.hand_off = e.target.value; markDirty(); },
    }, sel.hand_off || '');

    const teammates = agents.filter(a => a.id && a.id !== sel.id);
    const modelsInput = h('input', {
      class: 'input cfg-mono',
      value: (sel.models || []).join(', '),
      placeholder: 'Leave blank to let the CLI choose',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      oninput: e => { sel.models = parseList(e.target.value); markDirty(); },
    });

    const cliAgentInput = h('input', {
      class: 'input cfg-mono',
      value: sel.cli_agent || '',
      placeholder: 'Leave blank for default CLI agent',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      oninput: e => { sel.cli_agent = e.target.value.trim(); markDirty(); },
    });

    const agentDiscPills = renderDiscoveryPills(availableModels, disc.detectedAgents, {
      selectedSet: selModelSet,
      onToggleModel: id => {
        const list = [...(sel.models || [])];
        const idx = list.indexOf(id);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(id);
        sel.models = list;
        markDirty();
        render();
      },
      selectedAgent: sel.cli_agent || '',
      onSelectAgent: id => {
        sel.cli_agent = id;
        markDirty();
        render();
      },
      filterKey: 'agent-' + sel.id + '-' + sel.cli,
      modelError: disc.modelError,
      agentError: disc.agentError,
      modelEmptyText: binSt.found === false ? 'Binary not found — set path and click Test.' : 'No live models reported by this binary. Enter model IDs manually above.',
      agentEmptyText: binSt.found === false ? 'Binary not found.' : 'No CLI subagents reported for this binary.',
    });

    const guidePathInput = h('input', {
      class: 'input cfg-mono',
      value: sel.guide || '',
      placeholder: sel.id ? `agents/${sel.id}.md` : 'agents/role.md',
      oninput: e => { sel.guide = e.target.value.trim(); markDirty(); },
    });

    const instructionsArea = h('textarea', {
      class: 'input cfg-editor',
      rows: 12,
      placeholder: 'Write role instructions in Markdown: what this agent owns, coding standards, checklists, and when to ask the sponsor.',
      oninput: e => {
        C.agentInstructions[sel.id] = e.target.value;
        if (!sel.guide && sel.id && e.target.value.trim()) {
          sel.guide = `agents/${sel.id}.md`;
          guidePathInput.value = sel.guide;
        }
        markDirty();
      },
    }, C.agentInstructions[sel.id] || '');

    const binaryInput = h('input', {
      class: 'input cfg-mono',
      value: sel.binary || '',
      placeholder: selectedCLI ? `Default (${selectedCLI.binary})` : 'Path or binary name',
      oninput: e => { sel.binary = e.target.value.trim(); markDirty(); },
    });

    const editor = h('div', { class: 'cfg-agent-editor stack' },
      h('section', { class: 'card stack' },
        h('div', { class: 'cfg-editor-head' },
          h('div', { class: 'row cfg-editor-title' },
            h('span', { class: 'station-no' }, String(C.selectedAgentIdx + 1).padStart(2, '0')),
            h('h3', { class: 'cfg-section-title' }, '@' + (sel.id || 'new-agent')),
            statusTag(binSt)),
          h('div', { class: 'cfg-editor-actions' },
            h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => duplicateAgent(C.selectedAgentIdx) }, 'Duplicate'),
            h('button', { type: 'button', class: 'btn btn--danger btn--sm', disabled: agents.length <= 1, onclick: () => removeAgent(C.selectedAgentIdx) }, 'Remove'))),
        h('div', { class: 'cfg-grid-3' },
          field('Handle (@id)', idInput, 'Lowercase letters and digits; wakes on @' + (sel.id || 'id')),
          field('Role', h('input', {
            class: 'input',
            value: sel.role || '',
            placeholder: 'e.g. Engineering, Review & QA, UI Design',
            oninput: e => { sel.role = e.target.value; markDirty(); },
          }), 'Shown to teammates and on the Agents screen'),
          field('Aliases (optional)', h('input', {
            class: 'input',
            value: (sel.aliases || []).join(', '),
            placeholder: 'e.g. dev, eng',
            oninput: e => { sel.aliases = parseList(e.target.value).map(s => s.toLowerCase()); markDirty(); },
          }), 'Comma-separated alternate @names')),
        h('div', { class: 'cfg-grid-2' },
          field('Coding agent CLI', h('div', { class: 'cfg-inline' },
            cliSelect,
            h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => { C.subtab = 'clis'; render(); } }, 'Manage CLIs')),
            binSt.path ? `Resolved binary: ${binSt.path}` : (binSt.error || 'Pick any built-in or custom CLI binary')),
          field('Binary path override (optional)', h('div', { class: 'cfg-inline' },
            binaryInput,
            h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => probeBinary(sel.binary || selectedCLI?.binary || sel.cli, { id: sel.cli, protocol: selectedCLI?.protocol }) }, 'Test')),
            'Optional path override for just this agent')),
        field('Models (comma-separated, first is default)', h('div', { class: 'stack cfg-gap-sm' },
          modelsInput,
          agentDiscPills.modelBlock),
          'Selectable from the Agents tab for the next turn. Click models reported by the binary to add or remove.'),
        field('CLI subagent (optional)', h('div', { class: 'stack cfg-gap-sm' },
          cliAgentInput,
          agentDiscPills.agentBlock),
          'Passed to the CLI via --agent (claude/agy) or {{agent}} (generic CLI) when set.')),

      h('section', { class: 'card stack' },
        h('h3', { class: 'card-head' }, 'Hand-off rule'),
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
              markDirty();
            },
          }, '@' + t.id))),
        h('span', { class: 'hint cfg-hint' }, 'Sent on every wake. Name one teammate with @ per outcome, and say when to stop for ' + (C.config.sponsor || 'the sponsor') + '.')),

      h('section', { class: 'card stack' },
        h('div', { class: 'spread' },
          h('h3', { class: 'card-head' }, 'Role instructions (Markdown)'),
          h('span', { class: 'caption' }, 'Saved to disk and automatically re-read when changed')),
        field('Guide file path (relative to factory root)', guidePathInput),
        instructionsArea),

      h('section', { class: 'card stack' },
        h('h3', { class: 'card-head' }, 'Capabilities & permissions'),
        h('label', { class: 'cfg-check' },
          h('input', {
            type: 'checkbox',
            checked: !!sel.sees_changes,
            onchange: e => { sel.sees_changes = e.target.checked; markDirty(); },
          }),
          h('span', null, 'Include worktree git diff summary on every wake (useful for reviewers)')),
        h('div', { class: 'cfg-perm-group' },
          h('span', { class: 'label' }, 'Issue board rights'),
          h('div', { class: 'cfg-check-grid' },
            ...ISSUE_RIGHTS.map(r => h('label', { class: 'cfg-check' },
              h('input', { type: 'checkbox', checked: canSet.has(r.key), onchange: () => toggleCan(r.key) }),
              h('span', null, r.label)))),
          h('div', { class: 'row cfg-status-moves' },
            h('span', { class: 'caption' }, 'Or allow moving to specific statuses:'),
            ...(C.config.statuses || []).map(stName => {
              const key = 'move:' + stName;
              const on = canSet.has(key);
              return h('button', {
                type: 'button',
                class: 'cfg-toggle-pill',
                'aria-pressed': String(on),
                onclick: () => toggleCan(key),
              }, 'move:' + stName);
            }))),
        h('div', { class: 'cfg-perm-group' },
          h('span', { class: 'label' }, 'Memory rights'),
          h('div', { class: 'cfg-check-grid' },
            ...MEMORY_RIGHTS.map(r => h('label', { class: 'cfg-check' },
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
            h('span', { class: 'caption' }, 'Leave empty to infer from role.')))));

    return h('div', { class: 'cfg-agents-layout' }, list, editor);
  }

  // ---- Sub-tab 2: Coding Agent CLIs / Binaries ----

  function upsertCLI(spec) {
    C.config.clis = C.config.clis || [];
    const idx = C.config.clis.findIndex(c => c.id === spec.id);
    if (idx >= 0) C.config.clis[idx] = spec;
    else C.config.clis.push(spec);
    markDirty();
  }

  function removeCLIOverride(id) {
    C.config.clis = (C.config.clis || []).filter(c => c.id !== id);
    markDirty();
    render();
  }

  function renderCLIsSubtab() {
    const configured = allConfiguredCLIs();
    const configuredIds = new Set(configured.map(c => c.id));
    const discoveredExtras = (C.binaries || []).filter(b => !b.configured && !configuredIds.has(b.id) && b.found);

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
        oninput: e => savePatch({ binary: e.target.value.trim() }),
      });

      const inUseBy = (C.config.agents || []).filter(a => a.cli === cli.id).map(a => '@' + a.id);
      const disc = cliDiscovery(cli);
      const pinnedSet = new Set(cli.models || []);
      const { modelBlock, agentBlock } = renderDiscoveryPills(disc.detectedModels, disc.detectedAgents, {
        selectedSet: pinnedSet,
        onToggleModel: id => {
          const next = [...(cli.models || [])];
          const idx = next.indexOf(id);
          if (idx >= 0) next.splice(idx, 1);
          else next.push(id);
          savePatch({ models: next });
          render();
        },
        filterKey: 'cli-' + cli.id,
        modelError: disc.modelError,
        agentError: disc.agentError,
        modelEmptyText: st.found === false ? 'Binary not found — install it or set its path and click Test.' : 'This CLI does not report a non-interactive model list.',
        agentEmptyText: st.found === false ? 'Binary not found.' : 'No CLI subagents reported by this binary.',
        headerActions: disc.detectedModels.length > 0 && h('div', { class: 'row cfg-gap-sm' },
          pinnedSet.size > 0 && h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            onclick: () => { savePatch({ models: [] }); render(); },
          }, 'Clear pinned')),
      });

      return h('article', { class: 'card stack cfg-cli-card' },
        h('div', { class: 'cfg-editor-head' },
          h('div', { class: 'row cfg-editor-title' },
            h('strong', { class: 'cfg-cli-name' }, cli.label),
            h('span', { class: 'tag' }, cli.id),
            h('span', { class: 'tag' }, cli.builtin ? 'built-in' : 'custom'),
            statusTag(st)),
          h('div', { class: 'cfg-editor-actions' },
            inUseBy.length > 0 && h('span', { class: 'caption' }, 'Used by ' + inUseBy.join(', ')),
            cli.builtin && cli.overridden && h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => removeCLIOverride(cli.id) }, 'Reset default'),
            !cli.builtin && h('button', {
              type: 'button',
              class: 'btn btn--danger btn--sm',
              disabled: inUseBy.length > 0,
              title: inUseBy.length > 0 ? 'Reassign agents using this CLI first' : 'Remove custom CLI',
              onclick: () => removeCLIOverride(cli.id),
            }, 'Remove'))),
        st.path && h('p', { class: 'caption cfg-mono' }, 'Path: ' + st.path),
        h('div', { class: 'cfg-grid-3' },
          field('Display label', h('input', {
            class: 'input',
            value: cli.label,
            oninput: e => savePatch({ label: e.target.value }),
          })),
          field('Binary command or full path', h('div', { class: 'cfg-inline' },
            binInput,
            h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => probeBinary(binInput.value, { id: cli.id, protocol: cli.protocol }) }, 'Test'))),
          field('Protocol', h('select', {
            class: 'select cfg-select-full',
            onchange: e => { savePatch({ protocol: e.target.value }); render(); },
          }, ...PROTOCOLS.map(p => h('option', { value: p.value, selected: cli.protocol === p.value }, p.label))))),
        h('div', { class: 'cfg-disc-box stack' },
          modelBlock,
          agentBlock),
        h('div', { class: 'cfg-grid-2' },
          field('Custom / pinned models (optional, comma-separated)', h('input', {
            class: 'input cfg-mono',
            value: (cli.models || []).join(', '),
            placeholder: 'Optional — leave blank to use live models from binary',
            autocorrect: 'off',
            autocapitalize: 'none',
            spellcheck: 'false',
            oninput: e => savePatch({ models: parseList(e.target.value) }),
          }), 'Click binary models above to pin them, or type custom model IDs manually.'),
          cli.protocol === 'generic' && field('Pass prompt via', h('select', {
            class: 'select cfg-select-full',
            onchange: e => savePatch({ prompt_via: e.target.value }),
          },
          h('option', { value: 'arg', selected: (cli.prompt_via || 'arg') === 'arg' }, 'Command argument ({{prompt}})'),
          h('option', { value: 'stdin', selected: cli.prompt_via === 'stdin' }, 'Standard input (stdin)')))),
        cli.protocol === 'generic' && field('Arguments template (one argument per line)', h('textarea', {
          class: 'input cfg-mono',
          rows: 3,
          placeholder: '-p\n{{prompt}}',
          oninput: e => savePatch({ args: parseLines(e.target.value) }),
        }, (cli.args || []).join('\n')),
        'Placeholders: {{prompt}}, {{model}}, {{agent}}, {{session}}, {{branch}}, {{root}}, {{dirs}}.'));
    });

    const newCliProbe = C.newCli.binary ? C.probeResults['bin:' + C.newCli.binary.trim()] : null;
    const newCliDisc = newCliProbe && !newCliProbe.busy && ((newCliProbe.detected_models || []).length || (newCliProbe.detected_agents || []).length)
      ? renderDiscoveryPills(newCliProbe.detected_models || [], newCliProbe.detected_agents || [], {
          filterKey: 'new-cli',
          modelError: newCliProbe.model_error || '',
          agentError: newCliProbe.agent_error || '',
        })
      : null;

    const addCustomForm = h('section', { class: 'card stack' },
      h('h3', { class: 'card-head' }, 'Add new coding agent binary'),
      h('p', { class: 'muted' }, 'Register any CLI installed on this machine (for example gemini, opencode, aider, or a custom wrapper script) so you can assign it to agents.'),
      h('div', { class: 'cfg-grid-3' },
        field('CLI ID', h('input', {
          class: 'input cfg-mono',
          value: C.newCli.id,
          placeholder: 'e.g. gemini or my-cli',
          autocorrect: 'off',
          autocapitalize: 'none',
          spellcheck: 'false',
          oninput: e => { C.newCli.id = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); },
        }), 'Lowercase letters, digits, hyphens'),
        field('Display label', h('input', {
          class: 'input',
          value: C.newCli.label,
          placeholder: 'e.g. Gemini CLI',
          oninput: e => { C.newCli.label = e.target.value; },
        })),
        field('Binary command or path', h('div', { class: 'cfg-inline' },
          h('input', {
            class: 'input cfg-mono',
            value: C.newCli.binary,
            placeholder: 'e.g. gemini or /usr/local/bin/my-cli',
            autocorrect: 'off',
            autocapitalize: 'none',
            spellcheck: 'false',
            oninput: e => { C.newCli.binary = e.target.value; },
          }),
          h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => probeBinary(C.newCli.binary, { id: C.newCli.id, protocol: C.newCli.protocol }) }, 'Test')))),
      newCliDisc && h('div', { class: 'cfg-disc-box stack' }, newCliDisc.modelBlock, newCliDisc.agentBlock),
      h('div', { class: 'cfg-grid-3' },
        field('Protocol', h('select', {
          class: 'select cfg-select-full',
          onchange: e => { C.newCli.protocol = e.target.value; render(); },
        }, ...PROTOCOLS.map(p => h('option', { value: p.value, selected: C.newCli.protocol === p.value }, p.label)))),
        field('Custom / pinned models (optional)', h('input', {
          class: 'input cfg-mono',
          value: C.newCli.modelsText,
          placeholder: 'Optional comma-separated models',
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
      C.newCli.protocol === 'generic' && field('Arguments template (one argument per line)', h('textarea', {
        class: 'input cfg-mono',
        rows: 3,
        placeholder: '-p\n{{prompt}}',
        oninput: e => { C.newCli.argsText = e.target.value; },
      }, C.newCli.argsText)),
      h('div', { class: 'row' },
        h('button', {
          type: 'button',
          class: 'btn btn--sm',
          onclick: () => {
            const id = C.newCli.id.trim().toLowerCase();
            const binary = C.newCli.binary.trim();
            if (!id || !binary) {
              host.toast('CLI ID and binary path/name are required.', true);
              return;
            }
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
            render();
            host.toast(`Added CLI "${id}". Click Save & apply to persist.`);
          },
        }, '+ Add CLI binary')));

    return h('div', { class: 'stack' },
      discoveredExtras.length > 0 && h('section', { class: 'card stack' },
        h('h3', { class: 'card-head' }, `Detected on this machine (${discoveredExtras.length})`),
        h('p', { class: 'muted' }, 'These coding agent CLIs were found on your PATH and can be added to this factory with one click.'),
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
              h('span', { class: 'tag cfg-status-tag', 'data-status': 'done', title: b.version || b.path || '' }, ver || 'Found')),
            h('span', { class: 'caption cfg-mono' }, b.path),
            metaSummary && h('span', { class: 'caption' }, metaSummary + ' from binary'),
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
                host.toast(`Added ${b.label || b.id}. Click Save & apply to persist.`);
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
        h('h3', { class: 'card-head' }, 'Shared team instructions (AGENTS.md)'),
        h('span', { class: 'caption cfg-mono' }, (C.factoryRoot ? C.factoryRoot + '/' : '') + 'AGENTS.md')),
      h('p', { class: 'muted' }, 'Every agent reads this file at session start and whenever it changes. Put your shared workflow, coding rules, quality gates, and sponsor escalation rules here.'),
      h('textarea', {
        class: 'input cfg-editor cfg-editor--tall',
        rows: 22,
        placeholder: '# Team workflow & shared rules\n\n- Deliver one story at a time.\n- Run gates before handing off.\n- Never merge to main without sponsor approval.',
        oninput: e => { C.sharedInstructions = e.target.value; markDirty(); },
      }, C.sharedInstructions));
  }

  // ---- Sub-tab 4: Project, Board Statuses, Repositories & Memory ----

  function renderProjectSubtab() {
    const cfg = C.config;
    const statuses = cfg.statuses || [];
    const repos = cfg.repos || [];
    const mem = cfg.memory || { cache_ttl_seconds: 300, reset_input_tokens: 40000, brief_max_items: 8, brief_max_chars: 4800 };
    cfg.memory = mem;

    const repoStatusFor = slot => C.repoStatus.find(r => r.slot === slot);

    const statusRows = statuses.map((st, i) => h('div', { class: 'cfg-inline' },
      h('span', { class: 'station-no' }, String(i + 1).padStart(2, '0')),
      h('input', {
        class: 'input',
        value: st,
        oninput: e => { statuses[i] = e.target.value; markDirty(); },
      }),
      h('button', { type: 'button', class: 'btn btn--quiet btn--sm', disabled: i === 0, onclick: () => { const [x] = statuses.splice(i, 1); statuses.splice(i - 1, 0, x); markDirty(); render(); } }, '↑'),
      h('button', { type: 'button', class: 'btn btn--quiet btn--sm', disabled: i === statuses.length - 1, onclick: () => { const [x] = statuses.splice(i, 1); statuses.splice(i + 1, 0, x); markDirty(); render(); } }, '↓'),
      h('button', { type: 'button', class: 'btn btn--danger btn--sm', disabled: statuses.length <= 1, onclick: () => { statuses.splice(i, 1); markDirty(); render(); } }, 'Remove')));

    const repoRows = repos.map((r, i) => {
      const rs = repoStatusFor(r.slot);
      const badge = !rs ? h('span', { class: 'tag' }, 'Unsaved')
        : rs.is_git ? h('span', { class: 'tag', 'data-status': 'done', title: rs.abs }, 'Git repo OK')
        : rs.exists ? h('span', { class: 'tag', 'data-status': 'interrupted', title: rs.abs }, 'Dir exists (no .git)')
        : h('span', { class: 'tag', 'data-status': 'failed', title: rs.abs }, 'Path not found');
      return h('div', { class: 'cfg-repo-row' },
        field('Slot', h('input', {
          class: 'input cfg-mono',
          value: r.slot || '',
          placeholder: 'app',
          oninput: e => { r.slot = e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ''); markDirty(); },
        })),
        field('Path (relative to factory root or absolute)', h('input', {
          class: 'input cfg-mono',
          value: r.path || '',
          placeholder: '../my-app',
          oninput: e => { r.path = e.target.value.trim(); markDirty(); },
        })),
        field('Gates command (optional)', h('input', {
          class: 'input cfg-mono',
          value: r.gates || '',
          placeholder: 'make test',
          oninput: e => { r.gates = e.target.value; markDirty(); },
        })),
        h('div', { class: 'cfg-repo-actions' },
          badge,
          h('button', { type: 'button', class: 'btn btn--danger btn--sm', onclick: () => { repos.splice(i, 1); markDirty(); render(); } }, 'Remove')));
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
            oninput: e => { cfg.project = e.target.value; markDirty(); },
          })),
          field('Sponsor name', h('input', {
            class: 'input',
            value: cfg.sponsor || '',
            placeholder: 'Your name',
            oninput: e => { cfg.sponsor = e.target.value; markDirty(); },
          }), 'The person agents stop and ask for decisions'),
          field('Issue key prefix', h('input', {
            class: 'input cfg-mono',
            value: cfg.issue_key || '',
            placeholder: 'EX',
            oninput: e => { cfg.issue_key = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); markDirty(); },
          }), 'Uppercase prefix, e.g. EX gives EX-1'))),

      h('section', { class: 'card stack' },
        h('div', { class: 'spread' },
          h('h3', { class: 'card-head' }, 'Repositories'),
          h('button', {
            type: 'button',
            class: 'btn btn--sm',
            onclick: () => {
              repos.push({ slot: 'repo' + (repos.length + 1), path: '../my-repo', gates: '' });
              markDirty();
              render();
            },
          }, '+ Add repository')),
        repos.length ? h('div', { class: 'stack' }, ...repoRows) : h('p', { class: 'muted' }, 'No repositories configured yet. Add one to enable worktrees (`factory up`), Changes diffs, and `factory gates`.')),

      h('section', { class: 'card stack' },
        h('h3', { class: 'card-head' }, 'Board columns (in workflow order)'),
        h('p', { class: 'muted' }, 'The last column counts as finished.'),
        h('div', { class: 'stack cfg-gap-sm' }, ...statusRows),
        h('div', { class: 'cfg-inline' },
          h('input', {
            class: 'input',
            value: C.newStatus,
            placeholder: 'New column name (e.g. QA)',
            oninput: e => { C.newStatus = e.target.value; },
          }),
          h('button', {
            type: 'button',
            class: 'btn btn--quiet btn--sm',
            onclick: () => {
              const s = C.newStatus.trim();
              if (!s) return;
              statuses.push(s);
              C.newStatus = '';
              markDirty();
              render();
            },
          }, '+ Add column'))),

      h('details', { class: 'card cfg-details' },
        h('summary', null, 'Memory & prompt-cache tuning'),
        h('div', { class: 'cfg-grid-2 cfg-details-body' },
          field('Cache TTL (seconds)', h('input', {
            class: 'input',
            type: 'number',
            min: '0',
            value: String(mem.cache_ttl_seconds ?? 300),
            oninput: e => { mem.cache_ttl_seconds = Number(e.target.value) || 0; markDirty(); },
          }), 'Idle window before auto-reset considers cache expired'),
          field('Reset input token threshold', h('input', {
            class: 'input',
            type: 'number',
            min: '0',
            value: String(mem.reset_input_tokens ?? 40000),
            oninput: e => { mem.reset_input_tokens = Number(e.target.value) || 0; markDirty(); },
          }), 'Re-anchor with a brief when last turn exceeded this'),
          field('Brief max items', h('input', {
            class: 'input',
            type: 'number',
            min: '1',
            value: String(mem.brief_max_items ?? 8),
            oninput: e => { mem.brief_max_items = Number(e.target.value) || 8; markDirty(); },
          })),
          field('Brief max characters', h('input', {
            class: 'input',
            type: 'number',
            min: '500',
            value: String(mem.brief_max_chars ?? 4800),
            oninput: e => { mem.brief_max_chars = Number(e.target.value) || 4800; markDirty(); },
          })))),

      h('details', { class: 'card cfg-details' },
        h('summary', null, 'Generated factory.json preview (read-only)'),
        h('div', { class: 'stack cfg-details-body' },
          h('div', { class: 'row' },
            h('button', {
              type: 'button',
              class: 'btn btn--quiet btn--sm',
              onclick: async () => {
                try {
                  await navigator.clipboard.writeText(jsonText);
                  host.toast('Copied factory.json to clipboard.');
                } catch {
                  host.toast('Clipboard copy failed.', true);
                }
              },
            }, 'Copy JSON')),
          h('pre', { class: 'log cfg-json-preview' }, jsonText))));
  }

  function render() {
    updateHeader();
    const body = $('cfg-body');
    if (!body) return;
    if (!C.config) {
      body.replaceChildren(h('p', { class: 'muted' }, 'Loading configuration…'));
      return;
    }
    let view;
    switch (C.subtab) {
      case 'clis': view = renderCLIsSubtab(); break;
      case 'shared': view = renderSharedSubtab(); break;
      case 'project': view = renderProjectSubtab(); break;
      default: view = renderAgentsSubtab(); break;
    }
    body.replaceChildren(view);
  }

  function setup(deps) {
    host = deps;
    for (const tab of ['agents', 'clis', 'shared', 'project']) {
      $('cfg-tab-' + tab)?.addEventListener('click', () => {
        C.subtab = tab;
        render();
      });
    }
    $('cfg-tabs')?.addEventListener('keydown', e => {
      const order = ['agents', 'clis', 'shared', 'project'];
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const idx = order.indexOf(C.subtab);
      const next = order[(idx + step + order.length) % order.length];
      C.subtab = next;
      render();
      $('cfg-tab-' + next)?.focus();
    });
    $('cfg-rescan')?.addEventListener('click', rescanBinaries);
    $('cfg-discard')?.addEventListener('click', () => {
      host.formDialog('Discard unsaved changes?', 'Discard', async () => {
        C.dirty = false;
        await load(true);
        host.toast('Discarded unsaved changes.');
      }, host.h('p', null, 'Config goes back to what is saved in factory.json.'));
    });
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
    onConfigEvent: () => load(false),
  };
})();
