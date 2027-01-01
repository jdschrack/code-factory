'use strict';

const TOKEN = document.querySelector('meta[name=factory-token]').content;
const TABS = ['chat', 'board', 'agents', 'runs', 'changes', 'memory', 'design', 'config', 'terminal'];
// An agent's place in the roster is its station on the line; its number and hue travel with its name.
const stationIndex = name => S.agents.findIndex(a => a.meta.id === String(name).toLowerCase());
const station = name => (stationIndex(name) < 0 ? null : String(stationIndex(name) % 6));
const stationNo = i => String(i + 1).padStart(2, '0');
const setCount = (tab, n) => { $('count-' + tab).textContent = typeof n === 'string' ? n : n > 0 ? n : ''; };
let MENTION = /(?!)/;
const $ = id => document.getElementById(id);

// The design tokens key on data-theme, so the OS preference is mirrored onto the root element before first paint.
const prefers = q => matchMedia(`(prefers-${q})`);
function applyTheme() {
  const scheme = localStorage.getItem('factory.theme') || (prefers('color-scheme: dark').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = prefers('contrast: more').matches ? 'hc' : scheme;
  const label = scheme === 'dark' ? 'Light theme' : 'Dark theme';
  const button = document.getElementById('theme');
  if (button) button.textContent = label;
  const mob = document.getElementById('theme-mobile');
  if (mob) {
    const nextLabel = scheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
    mob.setAttribute('aria-label', nextLabel);
    mob.title = nextLabel;
    const path = mob.querySelector('path');
    if (path) {
      path.setAttribute('d', scheme === 'dark'
        ? 'M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z'
        : 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z');
    }
  }
}

function toggleTheme() {
  localStorage.setItem('factory.theme', document.getElementById('theme').textContent === 'Dark theme' ? 'dark' : 'light');
  applyTheme();
}
applyTheme();
for (const q of ['contrast: more', 'color-scheme: dark']) prefers(q).addEventListener('change', applyTheme);

const S = {
  channels: [], active: 0, lastId: 0, viewed: {}, loading: Promise.resolve(), uploading: Promise.resolve(true), stick: true,
  agents: [], models: {}, relay: {}, runs: [], issues: {}, project: '',
  selAgent: '', usage: null, tab: 'chat', designDoc: '',
  changes: [], changeSel: null, changeWs: null, changeSlot: 'all',
  diffMode: localStorage.getItem('factory.diffMode') || (matchMedia('(max-width: 47.99em)').matches ? 'unified' : 'split'),
  boardEpic: '', boardMore: {}, doneHidden: localStorage.getItem('factory.showDone') === '0',
  seen: new Set(JSON.parse(localStorage.getItem('factory.seen') || '[]')),
  memory: [], memScopes: [], memKinds: ['reuse', 'ruling', 'pitfall', 'decision'],
};

// h builds DOM nodes; children are appended as text, never parsed as HTML.
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v != null && v !== false) el.setAttribute(k, v);
  }
  el.append(...kids.flat(Infinity).filter(k => k != null && k !== false));
  return el;
}

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { 'X-Factory-Token': TOKEN, ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new Error('Can\u2019t reach the factory. Is it still running?'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `The factory couldn\u2019t do that (${res.status} ${res.statusText}).`);
    err.status = res.status;
    throw err;
  }
  return data;
}

let toastTimer;
// Errors stay until dismissed. While a dialog is open they show inside it: everything outside is inert.
function toast(msg, isError) {
  if (isError) {
    const inModal = $('modal').open;
    $(inModal ? 'modal-error' : 'alert-text').textContent = msg;
    $(inModal ? 'modal-error' : 'alert').hidden = false;
    return;
  }
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
}
const fail = err => {
  document.querySelectorAll('.loading').forEach(el => { el.textContent = 'Couldn\u2019t load.'; });
  toast(err.message, true);
};

// ---- Markdown ----

function wrap(el, box) {
  el.replaceWith(box);
  box.append(el);
}

function copyButton(pre) {
  const btn = h('button', { type: 'button', class: 'btn btn--quiet btn--sm' }, 'Copy');
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pre.textContent);
      btn.textContent = 'Copied';
    } catch {
      btn.textContent = 'Copy failed';
    }
    setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
  });
  return btn;
}

// md mounts Markdown the server rendered with goldmark, which omits raw HTML and unsafe link schemes, so message content cannot inject markup.
function md(html) {
  const root = h('div', { class: 'md' });
  root.innerHTML = html;
  for (const a of root.querySelectorAll('a')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  for (const pre of root.querySelectorAll('pre')) {
    const langMatch = pre.querySelector('code')?.className.match(/\blanguage-([a-z0-9_-]+)/i);
    const bar = h('div', { class: 'code-bar' },
      h('span', { class: 'code-lang' }, langMatch ? langMatch[1] : 'code'),
      copyButton(pre));
    wrap(pre, h('div', { class: 'code' }, bar));
  }
  for (const t of root.querySelectorAll('table')) wrap(t, h('div', { class: 'table-wrap' }));

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('code, a')) texts.push(walker.currentNode);
  for (const t of texts) {
    const parts = t.data.split(MENTION);
    if (parts.length > 1) {
      t.replaceWith(...parts.map((p, i) => {
        if (!(i % 2)) return p;
        const tight = /^[.,:;!?)]/.test(parts[i + 1] || '');
        return h('span', { class: 'mention', 'data-punct': tight ? '' : null }, p);
      }));
    }
  }
  return root;
}

// ---- Modal ----

function openModal(title, body, ...foot) {
  $('modal-title').textContent = title;
  $('modal-body').replaceChildren(body);
  $('modal-foot').replaceChildren(...foot.filter(Boolean));
  $('modal-error').hidden = true;
  if (!$('modal').open) $('modal').showModal();
}

const openHelp = () => {
  const themeBtn = h('button', {
    type: 'button',
    class: 'btn btn--quiet btn--sm',
    onclick: () => {
      toggleTheme();
      themeBtn.textContent = $('theme').textContent;
    },
  }, $('theme').textContent);
  openModal('Help', $('help-text').content.cloneNode(true), themeBtn);
};

// formDialog asks in the page's own dialog; it closes once submit succeeds and stays open with the error otherwise.
function formDialog(title, action, submit, ...fields) {
  const form = h('form', { class: 'stack' }, fields,
    h('div', { class: 'modal-foot' },
      h('button', { type: 'button', class: 'btn btn--quiet', onclick: () => $('modal').close() }, 'Cancel'),
      h('button', { type: 'submit', class: 'btn' }, action)));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    $('modal-error').hidden = true;
    try {
      await submit();
      $('modal').close();
    } catch (err) {
      fail(err);
    }
  });
  openModal(title, form);
}

// ---- Routing: the URL hash is "#<tab>", "#chat/<channel>", "#agents/<agent>", "#design/<doc>" or "#config/<section>", so a refresh or a bookmark lands on the same screen ----

const activeChannel = () => S.channels.find(c => c.id === S.active);
const nearBottom = (el, px) => el.scrollHeight - el.scrollTop - el.clientHeight < px;

// A missing, unknown or malformed hash means Chat in #general.
function hashParts() {
  try {
    const parts = location.hash.slice(1).split('/').map(decodeURIComponent);
    // Only Chat, Agents, Design and Config take a suffix: "#runs/x" is not a valid address.
    if (TABS.includes(parts[0]) && parts.length <= (['chat', 'agents', 'design', 'config'].includes(parts[0]) ? 2 : 1)) return parts;
  } catch { /* a hand-edited bookmark with a broken % escape */ }
  return ['chat', 'general'];
}

function writeHash() {
  const ch = activeChannel();
  const cfgSub = window.FactoryConfig?.getSubtab?.() || 'agents';
  const hash = S.tab === 'chat' && ch ? 'chat/' + encodeURIComponent(ch.name)
    : S.tab === 'agents' ? 'agents/' + S.selAgent
    : S.tab === 'design' && S.designDoc ? 'design/' + encodeURIComponent(S.designDoc)
    : S.tab === 'config' ? 'config/' + cfgSub
    : S.tab;
  if (location.hash.slice(1) !== hash) location.hash = hash;
}

// go is navigation from a key or a command: apply tab and channel together, then record one history entry.
function go(tab, channelId) {
  if (channelId) selectChannel(channelId);
  switchTab(tab);
  writeHash();
}

// route applies the URL on load, on a link click and on Back/Forward; it never writes the URL.
function route() {
  const [tab, name] = hashParts();
  if (tab === 'chat') {
    // A channel that is gone (archived, mistyped) resolves to #general, never to whatever was open before.
    const ch = S.channels.find(c => c.name === name) || S.channels[0];
    if (ch && ch.id !== S.active) selectChannel(ch.id);
  }
  if (tab === 'agents' && S.agents.some(a => a.meta.id === name)) S.selAgent = name;
  if (tab === 'design' && name) {
    S.designDoc = name;
    ensureStudio().then(s => s?.openDocById?.(name)).catch(() => {});
  }
  if (tab === 'config') {
    const sub = ['agents', 'clis', 'shared', 'project'].includes(name) ? name : 'agents';
    window.FactoryConfig?.setSubtab?.(sub, { fromRoute: true });
  }
  if (tab !== S.tab) switchTab(tab);
  if (tab === 'agents') renderAgents();
}

// ---- Chat ----

// initial: history from before the page opened is not unread; a channel that appears later is.
function setChannels(channels, initial) {
  S.channels = channels;
  const studio = $('design-studio');
  if (studio) studio.channels = channels;
  for (const c of channels) if (!(c.id in S.viewed)) S.viewed[c.id] = initial ? c.message_count : 0;
  if (!activeChannel()) {
    S.active = (channels.find(c => c.name === hashParts()[1]) || channels[0])?.id || 0;
    loadMessages(true);
    if (!initial) writeHash(); // the open channel was closed elsewhere
  }
  renderChannels();
}

function renderChannels() {
  const focused = document.activeElement?.dataset?.ch;
  $('channels').replaceChildren(...S.channels.map(c => {
    if (c.id === S.active) S.viewed[c.id] = c.message_count;
    const unread = c.message_count - S.viewed[c.id];
    return h('a', {
      href: '#chat/' + encodeURIComponent(c.name),
      'data-ch': c.id,
      'aria-current': c.id === S.active ? 'page' : null,
      title: c.branch ? 'Branch ' + c.branch : null,
    },
    h('span', { class: 'name' }, '#' + c.name),
    unread > 0 && h('span', { class: 'count' }, String(unread), h('span', { class: 'vh' }, ' unread')));
  }));
  setCount('chat', S.channels.reduce((n, c) => n + Math.max(0, c.message_count - S.viewed[c.id]), 0));
  // Rebuilding the list must not strand a keyboard user.
  if (focused) $('channels').querySelector(`[data-ch="${focused}"]`)?.focus();

  const ch = activeChannel();
  // The Chat link returns to the open channel, not to #general.
  if (ch) $('tabbtn-chat').href = '#chat/' + encodeURIComponent(ch.name);
  $('feed-title').textContent = ch ? '#' + ch.name : '';
  $('feed-branch').textContent = ch?.branch || '';
  $('feed-branch').hidden = !ch?.branch;
  $('archive').disabled = !ch || ch.name === 'general';
  renderLive();
  renderStory();
}

async function loadChannels() {
  setChannels((await api('GET', '/api/channels')).channels || []);
}

function selectChannel(id) {
  S.active = id;
  renderChannels();
  loadMessages(true);
  $('input').focus();
}

// The last teammate an agent mentions is who it handed off to.
function handoff(m) {
  const own = String(m.sender).toLowerCase();
  return [...m.body.replace(/```[\s\S]*?```|`[^`]*`/g, '').matchAll(MENTION)]
    .map(x => x[1].slice(1).toLowerCase()).filter(id => id !== own && id !== 'all').at(-1);
}

function renderMessage(m) {
  const i = stationIndex(m.sender);
  const from = i >= 0 ? 'agent' : m.sender === 'SYSTEM' ? 'system' : 'you';
  const next = from === 'agent' && handoff(m);
  const el = h('article', { class: 'msg', 'data-from': from, 'data-station': station(m.sender) },
    h('span', { class: 'msg-mark', 'aria-hidden': 'true' }, i >= 0 ? stationNo(i) : from === 'you' ? '00' : '!'),
    h('div', { class: 'msg-body' },
      h('div', { class: 'row' },
        h('b', { class: 'who' }, m.sender),
        h('span', { class: 'caption num' }, m.created_at + (m.hop > 0 ? ` · relay ${m.hop}` : ''))),
      md(m.html)));
  if (next) el.querySelector('.msg-body').append(h('p', { class: 'row msg-handoff' }, h('span', { class: 'tag' }, `Handed off \u2192 @${next}`)));
  return el;
}

const mentionChip = meta => h('button', {
  type: 'button', class: 'chip', 'data-station': station(meta.id), title: meta.role,
  onclick: () => {
    const input = $('input');
    input.setRangeText(`@${meta.id} `, input.selectionStart, input.selectionEnd, 'end');
    input.focus();
  },
}, '@' + meta.id);

// Loads run one at a time so two overlapping deltas cannot append the same message twice.
function loadMessages(full) {
  S.loading = S.loading.then(() => doLoadMessages(full)).catch(fail);
  return S.loading;
}

async function doLoadMessages(full) {
  const id = S.active;
  if (!id) return;
  const query = full ? 'limit=300' : 'after_id=' + S.lastId;
  const { messages } = await api('GET', `/api/channels/${id}/messages?${query}`);
  if (id !== S.active) return;

  const feed = $('feed');
  // New messages are appended, never re-rendered, so a text selection in older ones survives.
  const stick = full || nearBottom(feed, 80);
  if (full) {
    feed.replaceChildren();
    S.lastId = 0;
  }
  const fresh = (messages || []).filter(m => m.id > S.lastId);
  if (fresh.length) feed.querySelector('.empty')?.remove();
  for (const m of fresh) {
    feed.append(renderMessage(m));
    S.lastId = m.id;
  }
  if (full && !fresh.length) {
    feed.append(h('div', { class: 'empty' },
      h('p', { class: 'empty-title' }, 'No messages yet.'),
      h('p', { class: 'muted' }, 'Pick who starts, then say what you need.'),
      h('div', { class: 'row' }, S.agents.map(a => mentionChip(a.meta)))));
  }
  S.stick = stick;
  if (stick) {
    feed.scrollTop = feed.scrollHeight;
    $('jump').hidden = true;
  } else if (fresh.length) {
    $('jump').hidden = false;
  }
}

function updateHint() {
  $('hint').textContent = $('input').value.startsWith('/')
    ? '/new <name> [branch] · /close · /branch <b|none> · /relay on|off [hops] · /stop [agent] · /reset [agent] · /help'
    : '';
  const text = $('input').value;
  const ids = text.startsWith('/') ? [] : [...text.replace(/```[\s\S]*?```|`[^`]*`/g, '').matchAll(MENTION)].map(x => x[1].slice(1).toLowerCase());
  const woken = ids.includes('all') ? S.agents.map(a => a.meta.id) : [...new Set(ids)];
  $('wake').textContent = woken.length ? 'Will wake ' + woken.map(id => '@' + id).join(', ') : '';
}

// One card per agent working in the open channel. Cards are rebuilt only when that set changes, so focus survives.
let liveKey = '';
function renderLive() {
  const ch = activeChannel();
  const running = S.agents.filter(a => a.snapshot.state === 'running' && ch && a.snapshot.channel_name === ch.name);
  const key = running.map(a => a.meta.id).join();
  if (key !== liveKey) {
    liveKey = key;
    $('live').replaceChildren(...running.map(({ meta }) => h('section', { class: 'live-card', 'data-station': station(meta.id), 'data-agent': meta.id },
      h('div', { class: 'spread' },
        h('b', null, `@${meta.id} is working `, h('span', { class: 'caption num' })),
        h('span', { class: 'row' },
          h('a', { class: 'btn btn--quiet btn--sm', href: '#agents/' + meta.id }, 'View log'),
          h('button', { type: 'button', class: 'btn btn--danger btn--sm', 'aria-label': `Stop ${meta.display}`, onclick: () => stop(meta.id).catch(fail) }, 'Stop'))),
      h('code'))));
  }
  for (const { meta, snapshot: s } of running) {
    const card = $('live').querySelector(`[data-agent="${meta.id}"]`);
    card.querySelector('.num').textContent = elapsed(s);
    card.querySelector('code').textContent = s.current_action || 'Working…';
  }
}

// The rail beside the feed: the issue this channel's branch or name points at, its changed files and the relay.
function renderStory() {
  const ch = activeChannel();
  if (!ch) return;
  const issue = (S.issues.issues || []).find(i => (ch.branch && i.branch === ch.branch)
    || new RegExp(`^${i.key}(?!\\d)`, 'i').test(ch.name));
  $('story-issue').replaceChildren(issue
    ? h('button', { type: 'button', class: 'spec', 'data-type': issue.type, onclick: () => openIssue(issue) },
        h('b', null, issue.title), h('small', null, `${issue.key} \u00b7 ${issue.status}`))
    : h('p', { class: 'caption' }, 'No issue is linked. Bind a branch, or start the channel name with an issue key.'));
  const files = (S.changes || []).filter(r => ch.branch && splitRepo(r.repo)[0] === ch.branch).reduce((n, r) => n + r.files.length, 0);
  $('story-changes').textContent = ch.branch ? `${files} changed file${files === 1 ? '' : 's'} on ${ch.branch}` : 'Open Changes';
  $('story-relay').textContent = S.relay.enabled ? `On \u00b7 up to ${S.relay.max_hops} hops` : 'Off';
}

const MAX_UPLOAD = 10 << 20;

const base64 = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
  reader.onerror = () => reject(new Error(`Can\u2019t read ${file.name}.`));
  reader.readAsDataURL(file);
});

// Saves each file on the factory and links it into the draft. Uploads queue up; send() waits for them.
function attach(files) {
  const channel = S.active;
  if (!channel || !files.length) return;
  S.uploading = S.uploading.then(async ok => {
    for (const file of files) {
      try {
        if (file.size > MAX_UPLOAD) throw new Error(`${file.name} is over the 10 MB limit.`);
        // Every pasted screenshot arrives as "image.png".
        const name = file.name === 'image.png' ? 'screenshot.png' : file.name;
        toast(`Uploading ${name}\u2026`);
        const res = await api('POST', `/api/channels/${channel}/uploads`, { name, data: await base64(file) });
        const input = $('input');
        const link = `${res.image ? '!' : ''}[${name.replace(/[^\w. -]/g, '-')}](<${res.path}>) `;
        input.setRangeText(link, input.selectionStart, input.selectionEnd, 'end');
        updateHint();
        toast(`Attached ${name}.`);
      } catch (err) {
        fail(err);
        ok = false;
      }
    }
    return ok;
  });
}

async function send() {
  const input = $('input');
  const channel = S.active;
  if (!channel || S.sending) return;
  S.sending = true;
  try {
    const uploaded = await S.uploading;
    S.uploading = Promise.resolve(true);
    const body = input.value.trim();
    // After a failed upload, stay put so the message does not go out without its file.
    if (!uploaded || !body || channel !== S.active) return;
    const res = await api('POST', `/api/channels/${channel}/messages`, { body });
    const r = res.command_result;
    // Keep a mistyped command so it can be fixed, and a new draft typed while this request was in flight.
    if (!r?.is_error && input.value.trim() === body) input.value = '';
    updateHint();
    if (!r) {
      $('feed').scrollTop = $('feed').scrollHeight;
      loadMessages(false);
      lastStation = 0;
      if (res.woken?.length) toast('Woke ' + res.woken.map(a => '@' + a).join(', '));
      return;
    }
    if (r.open_help) openHelp();
    if (r.message) toast(r.message, r.is_error);
    if (r.reload_channels || r.channel_id) await loadChannels();
    if (r.channel_id) go('chat', r.channel_id);
    else if (r.reload_messages) loadMessages(true);
  } catch (err) {
    fail(err);
  } finally {
    S.sending = false;
  }
}

async function openChannel(name, branch) {
  const { channel } = await api('POST', '/api/channels', { name, branch });
  await loadChannels();
  go('chat', channel.id);
}

function newChannelDialog() {
  const name = h('input', { id: 'new-name', class: 'input', required: true, autocomplete: 'off' });
  const branch = h('input', { id: 'new-branch', class: 'input', autocomplete: 'off', 'aria-describedby': 'new-branch-hint' });
  formDialog('New channel', 'Create', () => openChannel(name.value, branch.value),
    h('div', { class: 'field' }, h('label', { for: 'new-name' }, 'Channel name'), name),
    h('div', { class: 'field' }, h('label', { for: 'new-branch' }, 'Git branch'), branch,
      h('span', { id: 'new-branch-hint', class: 'hint' }, 'Optional, for example feat/example')));
  name.focus();
}

function editBranch() {
  const ch = activeChannel();
  if (!ch) return;
  const branch = h('input', { id: 'edit-branch-name', class: 'input', autocomplete: 'off', value: ch.branch, 'aria-describedby': 'edit-branch-hint' });
  formDialog(`Git branch for #${ch.name}`, 'Save', async () => {
    await api('PATCH', `/api/channels/${ch.id}/branch`, { branch: branch.value });
    await loadChannels();
  },
  h('div', { class: 'field' }, h('label', { for: 'edit-branch-name' }, 'Git branch'), branch,
    h('span', { id: 'edit-branch-hint', class: 'hint' }, 'Leave empty to unbind the channel from its branch.')));
  branch.select();
}

function archive() {
  const ch = activeChannel();
  if (!ch) return;
  formDialog(`Archive #${ch.name}?`, 'Archive', async () => {
    await api('POST', `/api/channels/${ch.id}/archive`, {});
    await loadChannels();
    toast(`Archived #${ch.name}`);
  },
  h('p', null, `History is kept. Creating #${ch.name} again reopens it.`));
}

// ---- Top bar, agents, runs ----

// The line: You, then one station per agent in roster order. A carrier travels to each station that starts work.
let lineKey;
let lastStation = 0;
function renderLine() {
  const key = S.agents.map(a => a.meta.id).join();
  if (key !== lineKey) {
    lineKey = key;
    const cell = (no, name, doing) => [
      h('span', { class: 'station-no' }, no),
      h('span', { class: 'station-dot', 'aria-hidden': 'true' }),
      h('span', { class: 'station-name' }, name),
      h('span', { class: 'station-doing' }, doing),
    ];
    $('line').replaceChildren(
      h('li', { class: 'station' }, h('span', { class: 'station-in' }, cell('00', 'You', 'Intake'))),
      ...S.agents.map(({ meta }, i) => h('li', { class: 'station', id: 'station-' + meta.id, 'data-station': String(i % 6) },
        h('a', { class: 'station-in', href: '#agents/' + meta.id, title: meta.role }, cell(stationNo(i), meta.id, '')))),
      h('li', { class: 'carrier', id: 'carrier', 'aria-hidden': 'true' }));
    $('mention-bar').replaceChildren(...S.agents.map(a => mentionChip(a.meta)));
  }
  S.agents.forEach(({ meta, snapshot: s }, i) => {
    const el = $('station-' + meta.id);
    const was = el.dataset.state;
    el.dataset.state = s.state;
    el.querySelector('.station-doing').textContent = s.state === 'running' ? s.current_action || 'working'
      : s.state === 'error' ? 'error' : s.queue_len > 0 ? `queued ${s.queue_len}` : 'idle';
    if (s.state === 'running' && was && was !== 'running') carry(i + 1);
  });
  const busy = S.agents.filter(a => a.snapshot.state === 'running').length;
  setCount('agents', busy);
  $('cancel-all').disabled = !busy;
  $('relay').textContent = `Relay ${S.relay.enabled ? 'on' : 'off'} · ${S.relay.max_hops} hops`;
  renderLive();
  renderStory();
}

function carry(to) {
  const stations = $('line').querySelectorAll('.station');
  const at = i => `translateX(${stations[i].offsetLeft}px)`;
  if (!prefers('reduced-motion: reduce').matches) {
    $('carrier').animate([
      { transform: at(lastStation), opacity: 1 },
      { transform: at(to), opacity: 1, offset: 0.85 },
      { transform: at(to), opacity: 0 },
    ], { duration: 800, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  }
  lastStation = to;
}

function elapsed(s) {
  if (s.state !== 'running') return 'Not running';
  const sec = Math.max(0, Math.floor((Date.now() - Date.parse(s.started_at)) / 1000));
  return `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s`;
}

// Panels are built once and updated in place, so a focused Cancel button stays focused while an agent streams.
const panels = {};
function buildAgentPanels() {
  $('agent-tabs').replaceChildren(...S.agents.map(({ meta }) =>
    h('a', { role: 'tab', id: 'agent-tab-' + meta.id, href: '#agents/' + meta.id, 'aria-controls': 'agent-panel-' + meta.id }, meta.display)));
  const kv = (label, dd) => h('div', null, h('dt', null, label), dd);
  $('agent-panels').replaceChildren(...S.agents.map(({ meta }) => {
    const p = panels[meta.id] = {
      state: h('dd'), elapsed: h('dd'), channel: h('dd'), session: h('dd'), queue: h('dd'), action: h('dd'),
      error: h('p', { class: 'error' }),
      usage: h('div'),
      cancel: h('button', { type: 'button', class: 'btn btn--danger btn--sm agent-stop', 'aria-label': `Stop ${meta.display}`, onclick: () => stop(meta.id).catch(fail) }, 'Stop'),
      log: h('pre', { class: 'log', tabindex: '0', 'aria-label': `${meta.display} live activity` }),
      // No choices means the agent's CLI picks the model.
      model: S.models[meta.id]?.length
        ? h('select', { class: 'select', 'aria-label': `${meta.display} model`, onchange: e => setModel(meta.id, e.target.value) },
            ...S.models[meta.id].map(m => h('option', { value: m }, m)))
        : h('span', null, 'Chosen by its CLI'),
    };
    return p.root = h('article', {
      class: 'agent', role: 'tabpanel', id: 'agent-panel-' + meta.id, 'aria-labelledby': 'agent-tab-' + meta.id, 'data-station': station(meta.id),
    },
    h('header', { class: 'card agent-head' },
      h('div', { class: 'row agent-title' },
        h('span', { class: 'station-no' }, stationNo(stationIndex(meta.id))),
        h('h3', { class: 'title' }, meta.display),
        h('span', { class: 'tag' }, meta.perm_badge),
        h('span', { class: 'muted' }, meta.role),
        p.cancel),
      p.usage,
      h('dl', { class: 'kv' },
        kv('Model', h('dd', null, p.model)), kv('State', p.state), kv('Elapsed', p.elapsed), kv('Channel', p.channel),
        kv('Session', p.session), kv('Queue', p.queue), h('div', { class: 'kv-wide' }, h('dt', null, 'Doing'), p.action)),
      p.error),
    h('section', { class: 'card activity' }, h('h4', { class: 'card-head' }, 'Live activity'), p.log));
  }));
}

// Each subscription window is one bar from 0 to 100% used; the label, figure and reset time beside it are its text alternative.
function renderUsage(p, meta) {
  const u = S.usage?.[meta.id];
  if (p.usageShown === u && p.usage.hasChildNodes()) return;
  p.usageShown = u;
  if (!u) {
    p.usage.replaceChildren(h('p', { class: 'muted' }, 'Loading subscription usage. This can take up to 45 seconds.'));
    return;
  }
  p.usage.replaceChildren(h('div', { class: 'stack' },
    !!u.error && (/exit status 127|not found/i.test(u.error)
      ? h('p', { class: 'caption' }, 'Usage CLI not found on PATH. ', h('a', { href: '#config/clis', class: 'usage-fix-link' }, 'Check binary path in Config'))
      : h('p', { class: 'error' }, 'Usage unavailable: ' + u.error)),
    u.limits?.length > 0 && h('ul', { class: 'usage', 'aria-label': `${meta.display} subscription usage` }, u.limits.map(l => {
      const fill = h('b');
      fill.style.width = l.used + '%';
      return h('li', null,
        h('span', { class: 'label' }, l.label),
        h('span', { class: 'usage-bar', 'aria-hidden': 'true' }, fill),
        h('span', { class: 'num' }, h('strong', null, Math.round(l.used) + '%'), ' used'),
        h('span', { class: 'hint' }, l.note));
    })),
    u.notes?.length > 0 && h('p', { class: 'hint' }, u.notes.join(' · '))));
}

function renderAgents() {
  if (!S.agents.every(a => panels[a.meta.id])) buildAgentPanels();
  for (const { meta, snapshot: s } of S.agents) {
    const p = panels[meta.id];
    const selected = meta.id === S.selAgent;
    const tab = $('agent-tab-' + meta.id);
    tab.setAttribute('aria-selected', selected);
    tab.tabIndex = selected ? 0 : -1;
    p.root.hidden = !selected;
    if (!selected) continue;

    if (p.model.tagName === 'SELECT' && document.activeElement !== p.model) p.model.value = s.model;
    p.cancel.disabled = s.state !== 'running' && !s.queue_len;
    p.state.textContent = s.state ? s.state[0].toUpperCase() + s.state.slice(1) : 'Idle';
    p.elapsed.textContent = elapsed(s);
    p.channel.textContent = s.channel_name ? '#' + s.channel_name : 'None';
    p.session.textContent = s.session_id || 'None';
    p.queue.textContent = s.queue_len;
    p.action.textContent = s.current_action || 'Waiting for @mention';
    p.error.textContent = s.last_error ? 'Last error: ' + s.last_error : '';
    renderUsage(p, meta);

    const text = (s.activities || [])
      .map(a => `[${a.timestamp}]${a.channel ? ' #' + a.channel : ''} ${a.text}`).join('\n')
      || `No activity yet for @${meta.id}. Mention @${meta.id} in Chat to wake it.`;
    if (p.log.textContent !== text) {
      const stick = nearBottom(p.log, 40);
      p.log.textContent = text;
      if (stick) p.log.scrollTop = p.log.scrollHeight;
    }
  }
}

// Element ids never equal a screen address (#runs, #board): the browser would scroll that element into view.
// ---- Runs: every column sorts from its heading and filters from the row under it ----

const RUN_COLS = [
  { key: 'id', label: 'Run', num: true }, { key: 'agent', label: 'Agent', pick: true }, { key: 'status', label: 'Status', pick: true },
  { key: 'channel_name', label: 'Channel', pick: true }, { key: 'hop', label: 'Hop', num: true },
  { key: 'started_at', label: 'Started' },
  { key: 'input_tokens', label: 'Tokens in', num: true }, { key: 'cached_tokens', label: 'Cached', num: true }, { key: 'output_tokens', label: 'Out', num: true },
  { key: 'note', label: 'Summary' },
];
const runView = { sort: 'id', desc: true, filter: {} };
const runNote = r => (r.error || r.summary || '').replace(/[*`#]/g, '').replace(/\s+/g, ' ');
const runValue = (r, key) => (key === 'note' ? runNote(r) : r[key] ?? '');
// A list column matches exactly, a number column is a minimum, and a text column matches any part.
const runMatches = r => RUN_COLS.every(c => {
  const want = runView.filter[c.key];
  const v = runValue(r, c.key);
  return !want || (c.pick ? v === want : c.num ? v >= Number(want) : String(v).toLowerCase().includes(want.toLowerCase()));
});

function clearRunFilters() {
  runView.filter = {};
  for (const el of $('runs-head').querySelectorAll('.filters [data-key]')) el.value = '';
  renderRuns();
}

function buildRunHead() {
  const sortBy = c => () => {
    // A number column starts from its largest value, a text column from A.
    runView.desc = runView.sort === c.key ? !runView.desc : !!c.num;
    runView.sort = c.key;
    renderRuns();
  };
  const filter = c => {
    const el = c.pick
      ? h('select', { class: 'select', 'data-key': c.key, 'aria-label': `Filter by ${c.label}` }, h('option', { value: '' }, 'All'))
      : h('input', { class: 'input', 'data-key': c.key, type: c.num ? 'number' : 'search', min: c.num ? '0' : null, placeholder: c.num ? '\u2265' : 'filter', 'aria-label': c.num ? `Minimum ${c.label}` : `${c.label} contains` });
    el.addEventListener('input', () => {
      runView.filter[c.key] = el.value.trim();
      renderRuns();
    });
    return el;
  };
  $('runs-head').replaceChildren(
    h('tr', null, RUN_COLS.map(c => h('th', { class: c.num && 'num', 'data-key': c.key }, h('button', { type: 'button', class: 'sort', onclick: sortBy(c) }, c.label)))),
    h('tr', { class: 'filters' }, RUN_COLS.map(c => h('th', { 'data-label': c.label }, filter(c)))));
}

// Redrawn only when the runs or the view change, so a text selection survives an agent that is streaming.
let runsShown;
function renderRuns() {
  const key = JSON.stringify([S.runs, runView]);
  if (key === runsShown) return;
  runsShown = key;
  if (!$('runs-head').hasChildNodes()) buildRunHead();
  for (const th of $('runs-head').querySelectorAll('th[data-key]')) {
    if (th.dataset.key === runView.sort) th.setAttribute('aria-sort', runView.desc ? 'descending' : 'ascending');
    else th.removeAttribute('aria-sort');
  }
  for (const sel of $('runs-head').querySelectorAll('select')) {
    const values = [...new Set(S.runs.map(r => runValue(r, sel.dataset.key)).filter(Boolean))].sort();
    if (values.join('\n') === sel.dataset.values) continue;
    sel.dataset.values = values.join('\n');
    const chosen = sel.value;
    sel.replaceChildren(h('option', { value: '' }, 'All'), ...values.map(v => h('option', { value: v }, v)));
    sel.value = values.includes(chosen) ? chosen : '';
    runView.filter[sel.dataset.key] = sel.value;
  }
  const rows = S.runs.filter(runMatches).toSorted((a, b) => {
    const [x, y] = [runValue(a, runView.sort), runValue(b, runView.sort)];
    const d = typeof x === 'number' ? x - y : String(x).localeCompare(String(y));
    return runView.desc ? -d : d;
  });
  const filtered = Object.values(runView.filter).some(Boolean);
  $('clear-run-filters').hidden = !filtered;

  const cell = (label, v, cls) => h('td', { class: cls, 'data-label': label }, v);
  const runDur = (start, end) => {
    if (!start || !end) return '';
    const s = Date.parse(start.replace(' ', 'T'));
    const e = Date.parse(end.replace(' ', 'T'));
    if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return '';
    const sec = Math.round((e - s) / 1000);
    return sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m${sec % 60 ? ` ${sec % 60}s` : ''}`;
  };
  const when = (r) => {
    const short = (r.started_at || '').replace(/^\d{4}-/, '').replace(/:\d{2}( [A-Z]{2,5})?$/, '');
    const dur = runDur(r.started_at, r.finished_at);
    const title = r.finished_at ? `Started ${r.started_at} · Finished ${r.finished_at}` : `Started ${r.started_at}`;
    return h('td', { class: 'when', 'data-label': 'Started', title }, dur ? `${short} · ${dur}` : short);
  };
  const sum = field => rows.reduce((n, r) => n + r[field], 0).toLocaleString();
  const uncached = rows.reduce((n, r) => n + Math.max(0, r.input_tokens - r.cached_tokens), 0).toLocaleString();
  $('run-totals').replaceChildren(...[['Shown', filtered ? `${rows.length} of ${S.runs.length}` : String(rows.length)], ['Tokens in', sum('input_tokens')], ['Uncached', uncached], ['Cached', sum('cached_tokens')], ['Tokens out', sum('output_tokens')]]
    .map(([label, v]) => h('div', null, h('dt', null, label), h('dd', { class: 'num' }, v))));
  $('run-rows').replaceChildren(...rows.map(r => {
    const note = runNote(r) || 'No summary';
    return h('tr', null,
      cell('Run', String(r.id), 'num'),
      h('td', { class: 'who', 'data-label': 'Agent', 'data-station': station(r.agent) }, r.agent),
      cell('Status', [
        h('span', { class: 'tag', 'data-status': r.status }, r.status),
        r.session_reset && h('span', { class: 'tag', 'data-status': 'interrupted', title: 'Session auto-reset after idle cache expiry' }, 'reset'),
      ]),
      cell('Channel', r.channel_name ? '#' + r.channel_name : 'No channel', 'chan'), cell('Hop', String(r.hop), 'num'),
      when(r),
      cell('Tokens in', r.input_tokens.toLocaleString(), 'num'), cell('Cached', r.cached_tokens.toLocaleString(), 'num'), cell('Out', r.output_tokens.toLocaleString(), 'num'),
      h('td', { class: 'wrap', 'data-label': 'Summary', title: note }, note));
  }));
  if (!rows.length) {
    $('run-rows').append(h('tr', { class: 'empty-row' }, h('td', { colspan: String(RUN_COLS.length), class: 'runs-empty' },
      h('div', { class: 'empty' },
        h('p', { class: 'empty-title' }, S.runs.length ? 'No matching runs.' : 'No runs yet.'),
        h('p', { class: 'muted' }, S.runs.length
          ? 'Clear one or more column filters above to see all recorded runs.'
          : 'Mention an agent in Chat (for example @planner) to start a run; token counts and summaries appear here.'),
        S.runs.length
          ? h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: clearRunFilters }, 'Clear filters')
          : h('a', { class: 'btn btn--sm', href: '#chat' }, 'Open Chat')))));
  }
}

function setAgents(data) {
  S.agents = data.agents;
  if (!S.agents.some(a => a.meta.id === S.selAgent)) S.selAgent = S.agents[0]?.meta.id || '';
  MENTION = new RegExp(`(?<![\\w.-])(@(?:${S.agents.map(a => a.meta.id).concat('all').join('|')}))\\b`, 'gi');
  S.models = data.models || {};
  S.relay = data.relay;
  S.runs = data.runs || [];
  renderLine();
  renderAgents();
  renderRuns();
}

// A streaming agent emits an event per output line; refetch at most five times a second.
let agentsTimer = null;
function queueAgents() {
  agentsTimer ??= setTimeout(() => {
    agentsTimer = null;
    api('GET', '/api/agents').then(setAgents, () => {}); // a dropped connection is already shown by the status indicator
  }, 200);
}

async function loadUsage() {
  S.usage = {};
  renderAgents();
  $('refresh-usage').disabled = true;
  try {
    S.usage = (await api('GET', '/api/usage')).usage;
  } catch (err) {
    S.usage = Object.fromEntries(S.agents.map(a => [a.meta.id, { error: err.message }]));
  } finally {
    $('refresh-usage').disabled = false;
    renderAgents();
  }
}

async function setModel(id, model) {
  try {
    await api('POST', `/api/agents/${id}/model`, { model });
    toast(`@${id} uses ${model} from its next run.`);
  } catch (err) {
    fail(err);
  }
}

async function stop(id) {
  const { canceled } = await api('POST', `/api/agents/${id}/cancel`, {});
  toast(id === 'all' ? `Stopped ${canceled} active agent(s).` : canceled ? `Stopped @${id}.` : `@${id} is idle.`);
}

const stopAll = () => formDialog('Stop all agents?', 'Stop all', () => stop('all'),
  h('p', null, 'Every running agent is interrupted. Work already written to disk stays.'));

// ---- Board: the built-in issue board, in backlog rank order. ----

function renderBoard() {
  const { space, issues, error } = S.issues;
  const columns = S.issues.columns || [];
  const all = issues || [];
  const epics = Object.fromEntries(all.filter(i => i.type === 'epic').map(i => [i.key, i.title]));
  const open = all.filter(i => i.status !== columns.at(-1)).length;
  $('board-note').className = error ? 'error' : 'caption';
  $('board-note').textContent = error ? `Issue board unavailable: ${error}`
    : all.length ? `${space} · ${open} open of ${all.length} · backlog order${matchMedia('(pointer: fine)').matches ? ' · drag a card to move it' : ''}` : '';
  setCount('board', open);
  const q = $('board-search').value.trim().toLowerCase();
  if (!(S.boardEpic in epics)) S.boardEpic = '';
  $('board-epic').replaceChildren(h('option', { value: '' }, 'All epics'),
    ...Object.entries(epics).map(([key, title]) => h('option', { value: key, selected: key === S.boardEpic }, `${key} \u00b7 ${title}`)));
  const pressed = id => $(id).getAttribute('aria-pressed') === 'true';
  const high = pressed('board-high');
  const bugs = pressed('board-bugs');
  const filtered = q || high || bugs || S.boardEpic;
  const matches = i => (!S.boardEpic || i.parent === S.boardEpic) && (!high || ['high', 'urgent'].includes(i.priority))
    && (!bugs || i.type === 'bug') && (!q || [i.key, i.title, epics[i.parent]].some(v => v?.toLowerCase().includes(q)));
  const done = columns.at(-1);
  $('board-done').textContent = `${S.doneHidden ? 'Show' : 'Hide'} ${done || 'done'}`;
  const move = async (key, status) => {
    try {
      await api('PATCH', '/api/issues/' + encodeURIComponent(key), { status });
      await loadBoard();
    } catch (err) {
      fail(err);
    }
  };
  const card = issue => h('button', {
    type: 'button', class: 'spec', 'data-type': issue.type, draggable: 'true',
    onclick: () => openIssue(issue),
    ondragstart: e => e.dataTransfer.setData('text/plain', issue.key),
  },
  h('b', null, issue.title),
  epics[issue.parent] && h('span', { class: 'spec-epic' }, epics[issue.parent]),
  h('span', { class: 'spec-foot' },
    h('span', { class: 'spec-badge', title: issue.type }, issue.type),
    h('small', null, issue.key),
    h('span', { class: 'spec-pri', 'data-pri': issue.priority }, issue.priority)));
  const blank = !error && !all.length;
  // A redraw must not throw each column back to its top.
  const scrolled = [...$('board-columns').querySelectorAll('.column')].map(c => c.scrollTop);
  $('board-columns').replaceChildren(
    ...(blank ? [h('div', { class: 'empty' },
      h('p', { class: 'empty-title' }, 'The backlog is empty.'),
      h('p', { class: 'muted' }, 'Write the first issue and hand it to the team.'),
      h('button', { type: 'button', class: 'btn', onclick: newIssueDialog }, 'New issue'))] : []),
    ...columns.map(col => {
      const mine = all.filter(i => i.status === col && matches(i));
      // The first and last columns grow without bound, so they show a page at a time.
      const page = col === columns[0] ? 15 : col === done ? 20 : Infinity;
      const limit = page + (S.boardMore[col] || 0);
      const hidden = col === done && S.doneHidden;
      return h('div', {
        class: 'column',
        ondragover: e => { e.preventDefault(); e.currentTarget.dataset.over = ''; },
        ondragleave: e => delete e.currentTarget.dataset.over,
        ondrop: e => {
          e.preventDefault();
          delete e.currentTarget.dataset.over;
          const key = e.dataTransfer.getData('text/plain');
          if (all.some(i => i.key === key && i.status !== col)) move(key, col);
        },
      },
      h('h3', { class: 'card-head' }, col, ' ', h('span', { class: 'count' }, String(mine.length))),
      hidden ? null : mine.length ? mine.slice(0, limit).map(card) : h('p', { class: 'muted column-empty' }, filtered ? 'No matches' : 'No issues yet'),
      !hidden && mine.length > limit && h('button', {
        type: 'button', class: 'btn btn--quiet btn--sm',
        onclick: () => { S.boardMore[col] = (S.boardMore[col] || 0) + page; renderBoard(); },
      }, `Load more (${limit} of ${mine.length} shown)`));
    }));
  $('board-columns').querySelectorAll('.column').forEach((c, n) => { c.scrollTop = scrolled[n] || 0; });
}

// A link is stored once, on the issue it starts from; name it from this issue's side.
const linkLabel = l => l.outgoing ? l.type : ({ blocks: 'blocked by', duplicates: 'duplicated by' })[l.type] || l.type;

async function openIssue(issue) {
  try {
    showIssue(await api('GET', '/api/issues/' + encodeURIComponent(issue.key)));
  } catch (err) {
    fail(err);
  }
}

const options = (values, selected) => values.map(v => h('option', { value: v, selected: v === selected }, v || 'None'));

function showIssue(d) {
  const issue = d.issue;
  const all = S.issues.issues || [];
  const path = '/api/issues/' + encodeURIComponent(issue.key);
  const titleOf = key => (all.find(i => i.key === key) || {}).title || '';
  const section = (title, ...kids) => h('section', null, h('h3', { class: 'card-head' }, title), kids);
  const rows = (items, row) => items.length ? h('ul', { class: 'issue-rows' }, items.map(row)) : h('p', { class: 'muted' }, 'None');
  const field = (label, value) => h('div', null, h('dt', null, label), h('dd', null, value || '—'));
  const save = async (method, url, body) => {
    try {
      showIssue(await api(method, url, body));
      loadBoard();
    } catch (err) {
      fail(err);
    }
  };
  const pick = (name, values, selected) => h('select', {
    class: 'select', 'aria-label': name, onchange: ev => save('PATCH', path, { [name]: ev.target.value }),
  }, options(values, selected));

  const text = h('textarea', { class: 'input', rows: 3, maxlength: 20000, placeholder: 'Add a comment', 'aria-label': 'Add a comment' });
  const form = h('form', {
    class: 'issue-comment',
    onsubmit: ev => {
      ev.preventDefault();
      if (text.value.trim()) save('POST', path + '/comments', { text: text.value });
    },
  }, text, h('button', { type: 'submit', class: 'btn btn--quiet btn--sm' }, 'Save comment'));

  const main = h('div', { class: 'issue-main' },
    section('Description', h('div', { class: 'issue-desc', tabindex: 0 }, md(d.html))),
    (d.children || []).length > 0 && section('Child issues', rows(d.children, c =>
      h('li', null, h('span', { class: 'spec-badge', 'data-type': c.type }, c.type), h('small', null, c.key), h('span', null, c.title), h('small', null, c.status)))),
    section('Linked issues', rows(d.links || [], l =>
      h('li', null, h('span', { class: 'issue-chip' }, linkLabel(l)), h('small', null, l.issue), h('span', null, titleOf(l.issue))))),
    section('Comments', rows(d.comments || [], c =>
      h('li', { class: 'issue-note' }, h('small', null, `${c.who} · ${new Date(c.at * 1000).toLocaleString('sv')}`), h('p', null, c.text))), form));

  const above = all.filter(i => i.key !== issue.key).map(i => i.key);
  const side = h('dl', { class: 'issue-side' },
    field('Status', pick('status', S.issues.columns || [], issue.status)),
    field('Priority', pick('priority', S.issues.priorities || [], issue.priority)),
    field('Type', issue.type),
    field('Parent', issue.parent && `${issue.parent} · ${titleOf(issue.parent)}`),
    field('Backlog rank', `${issue.rank} of ${all.length}`),
    field('Move above', h('select', { class: 'select', 'aria-label': 'Move above', onchange: ev => save('PATCH', path, { before: ev.target.value === 'bottom' ? '' : ev.target.value }) },
      h('option', { value: '', selected: true, disabled: true }, 'Choose…'), above.map(k => h('option', { value: k }, `${k} · ${titleOf(k)}`)), h('option', { value: 'bottom' }, 'Bottom of the backlog'))),
    field('Git branch', issue.branch));

  openModal(`${issue.key} · ${issue.title}`, h('div', { class: 'issue', 'data-type': issue.type }, main, side),
    h('button', {
      type: 'button',
      class: 'btn',
      onclick: async () => {
        try {
          await openChannel(issue.channel, issue.branch);
          $('modal').close();
        } catch (err) {
          fail(err);
        }
      },
    }, 'Open in Chat'));
}

function newIssueDialog() {
  const all = S.issues.issues || [];
  const input = (label, el) => h('label', { class: 'field' }, h('span', { class: 'label' }, label), el);
  const type = h('select', { class: 'select' }, options(S.issues.types || [], 'story'));
  const title = h('input', { class: 'input', required: true, maxlength: 200 });
  const parent = h('select', { class: 'select' }, h('option', { value: '' }, 'None'), all.map(i => h('option', { value: i.key }, `${i.key} · ${i.title}`)));
  const description = h('textarea', { class: 'input', rows: 8, maxlength: 100000, placeholder: 'Markdown. State acceptance criteria as Given / When / Then.' });
  const form = h('form', {
    class: 'stack',
    onsubmit: async ev => {
      ev.preventDefault();
      try {
        showIssue(await api('POST', '/api/issues', { type: type.value, title: title.value, parent: parent.value, description: description.value }));
        loadBoard();
      } catch (err) {
        fail(err);
      }
    },
  }, input('Type', type), input('Title', title), input('Parent', parent), input('Description', description),
    h('button', { type: 'submit', class: 'btn' }, 'Create issue'));
  openModal('New issue', form);
  title.focus();
}

async function loadBoard() {
  try {
    const issues = await api('GET', '/api/issues');
    if (JSON.stringify(issues) === JSON.stringify(S.issues)) return;
    S.issues = issues;
    renderBoard();
    renderStory();
  } catch (err) {
    fail(err);
  }
}

// ---- Changes: the diff against main of every worktree ----

const sameFile = (a, b) => a && b && a.repo === b.repo && a.path === b.path;
const splitRepo = repo => [repo.slice(0, repo.lastIndexOf('/')), repo.slice(repo.lastIndexOf('/') + 1)];
// "feat/x/api" reads as "api · feat/x".
const repoLabel = repo => splitRepo(repo).reverse().join(' \u00b7 ');
const grouped = (items, key) => [...Map.groupBy(items, key)];

// The list is redrawn on every refresh, so what the reader collapsed is kept here.
const changeClosed = new Set();
const changeGroup = (key, label, count, kids) => h('details', {
  open: !changeClosed.has(key) && '',
  ontoggle: e => changeClosed[e.target.open ? 'delete' : 'add'](key),
}, h('summary', { class: 'nav-group', title: label }, `${label} (${count})`), kids);

const changeLink = (repo, f) => h('a', {
  href: '#changes',
  title: f.path,
  'aria-current': sameFile(S.changeSel, { repo, path: f.path }) ? 'page' : null,
  onclick: e => {
    e.preventDefault();
    const link = e.currentTarget;
    $('change-files').querySelector('[aria-current]')?.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'page');
    for (let group = link.closest('details'); group; group = group.parentElement.closest('details')) group.open = true;
    link.scrollIntoView({ block: 'nearest' });
    S.changeSel = { repo, path: f.path };
    diffShown = null;
    $('diff').scrollTop = 0;
    $('tab-changes')?.classList.remove('files-open');
    $('changes-files-toggle')?.setAttribute('aria-expanded', 'false');
    loadDiff().catch(fail);
  },
},
h('span', { class: 'name' }, S.seen.has(seenKey(repo, f)) && h('span', { title: 'Viewed' }, '\u2713 '), f.path.slice(f.path.lastIndexOf('/') + 1)),
h('span', { class: 'caption num' }, f.untracked ? 'new' : f.binary ? 'binary'
  : [h('span', { class: 'add' }, `+${f.added}`), ' ', h('span', { class: 'del' }, `\u2212${f.removed}`)]));

// Folders first, then the files of this folder, as a file manager lists them.
function changeTree(repo, files, folder = '') {
  const nameEnd = f => f.path.indexOf('/', folder.length);
  const folders = grouped(files.filter(f => nameEnd(f) >= 0), f => f.path.slice(folder.length, nameEnd(f)))
    .sort(([a], [b]) => a.localeCompare(b));
  return [
    ...folders.map(([name, inside]) => {
      let path = `${folder}${name}/`;
      for (;;) {
        const rest = inside[0].path.slice(path.length);
        const next = rest.slice(0, rest.indexOf('/') + 1);
        if (!next || !inside.every(f => f.path.startsWith(path + next))) break;
        path += next;
      }
      return changeGroup(`dir:${repo}:${path}`, path.slice(folder.length, -1), inside.length, changeTree(repo, inside, path));
    }),
    ...files.filter(f => nameEnd(f) < 0).map(f => changeLink(repo, f)),
  ];
}

// A file counts as viewed until its line counts change.
const seenKey = (repo, f) => `${repo}::${f.path}::${f.added}/${f.removed}`;

// What the workspace, repository and text filters leave.
function visibleRepos() {
  const q = $('change-search').value.trim().toLowerCase();
  return S.changes
    .filter(r => (!S.changeWs || splitRepo(r.repo)[0] === S.changeWs) && (S.changeSlot === 'all' || splitRepo(r.repo)[1] === S.changeSlot))
    .map(r => ({ repo: r.repo, files: r.files.filter(f => `${r.repo}/${f.path}`.toLowerCase().includes(q)) }))
    .filter(r => r.files.length);
}

const selectedFile = () => S.changes.find(r => r.repo === S.changeSel?.repo)?.files.find(f => f.path === S.changeSel.path);

function renderChangeFiles() {
  const worktrees = [...new Set(S.changes.map(r => splitRepo(r.repo)[0]))];
  // The open channel's branch is the first choice; '' means every workspace.
  if (S.changeWs === null || (S.changeWs && !worktrees.includes(S.changeWs))) {
    const branch = activeChannel()?.branch;
    S.changeWs = worktrees.includes(branch) ? branch : worktrees[0] ?? null;
  }
  const issueFor = branch => (S.issues.issues || []).find(i => i.branch === branch)?.key;
  $('change-ws').replaceChildren(
    ...worktrees.map(w => h('option', { value: w, selected: w === S.changeWs }, issueFor(w) ? `${issueFor(w)} \u00b7 ${w}` : w)),
    h('option', { value: '', selected: !S.changeWs }, 'All workspaces'));

  const inWs = S.changes.filter(r => !S.changeWs || splitRepo(r.repo)[0] === S.changeWs);
  const slots = [...new Set(inWs.map(r => splitRepo(r.repo)[1]))].sort();
  if (!slots.includes(S.changeSlot)) S.changeSlot = 'all';
  $('change-slots').replaceChildren(...(slots.length > 1 ? ['all', ...slots] : []).map(slot => h('button', {
    type: 'button', class: 'btn btn--quiet btn--sm', 'aria-pressed': String(slot === S.changeSlot),
    onclick: () => { S.changeSlot = slot; refreshChanges(); },
  }, slot === 'all' ? 'All' : slot)));

  const shown = visibleRepos();
  const files = shown.flatMap(r => r.files.map(f => ({ repo: r.repo, ...f })));
  if (!files.some(f => sameFile(f, S.changeSel))) S.changeSel = files[0] ? { repo: files[0].repo, path: files[0].path } : null;
  const sum = key => files.reduce((n, f) => n + (f[key] || 0), 0);
  $('change-totals').textContent = files.length
    ? `+${sum('added')} \u2212${sum('removed')} \u00b7 ${files.filter(f => S.seen.has(seenKey(f.repo, f))).length} of ${files.length} viewed` : '';
  const filesToggle = $('changes-files-toggle');
  if (filesToggle) filesToggle.textContent = files.length ? `Files (${files.length})` : 'Files';

  $('change-files').replaceChildren(...grouped(shown, r => splitRepo(r.repo)[0]).map(([worktree, repos]) =>
    changeGroup(`worktree:${worktree}`, worktree, repos.reduce((n, r) => n + r.files.length, 0), repos.map(({ repo, files }) =>
      changeGroup(`repo:${repo}`, splitRepo(repo)[1], files.length, changeTree(repo, files))))));
}

function refreshChanges() {
  renderChangeFiles();
  loadDiff().catch(fail);
}

function stepChange(delta) {
  const links = [...$('change-files').querySelectorAll('a')];
  links[links.findIndex(a => a.hasAttribute('aria-current')) + delta]?.click();
}

function toggleViewed() {
  const f = selectedFile();
  if (!f) return;
  const key = seenKey(S.changeSel.repo, f);
  if (!S.seen.delete(key)) S.seen.add(key);
  // shortcut: oldest marks fall off after 500, which is far more than one review.
  localStorage.setItem('factory.seen', JSON.stringify([...S.seen].slice(-500)));
  refreshChanges();
}

function setDiffMode(mode) {
  S.diffMode = mode;
  localStorage.setItem('factory.diffMode', mode);
  loadDiff().catch(fail);
}

// The diff is the server's own markup: source text is HTML-escaped there before the highlight spans are added.
let diffShown;
async function loadDiff() {
  const sel = S.changeSel;
  const file = selectedFile();
  const links = [...$('change-files').querySelectorAll('a')];
  const at = links.findIndex(a => a.hasAttribute('aria-current'));
  $('diff-prev').disabled = at <= 0;
  $('diff-next').disabled = at < 0 || at >= links.length - 1;
  $('diff-copy').disabled = $('diff-viewed').disabled = !file;
  const seen = !!file && S.seen.has(seenKey(sel.repo, file));
  $('diff-viewed').setAttribute('aria-pressed', String(seen));
  $('diff-viewed').textContent = seen ? 'Viewed \u2713' : 'Mark viewed';
  for (const b of $('diff-mode').children) b.setAttribute('aria-pressed', String(b.dataset.mode === S.diffMode));
  $('diff-title').textContent = sel ? `${repoLabel(sel.repo)} \u00b7 ${sel.path}` : 'Working tree';
  if (!sel) {
    diffShown = null;
    $('diff').replaceChildren(h('div', { class: 'empty' },
      h('p', { class: 'empty-title' }, 'No changes.'),
      S.changes.some(r => r.files.length)
        ? h('p', { class: 'muted' }, 'No changed file matches the filter.')
        : h('p', { class: 'muted' }, 'No worktree differs from main. Run ', h('code', null, 'factory up <branch>'), ' to create one; edits appear here as agents make them.')));
    return;
  }
  const mode = S.diffMode;
  const { html } = await api('GET', `/api/changes/file?repo=${encodeURIComponent(sel.repo)}&path=${encodeURIComponent(sel.path)}&mode=${mode}`);
  if (sel !== S.changeSel || mode !== S.diffMode || html === diffShown) return;
  diffShown = html;
  const top = $('diff').scrollTop;
  $('diff').innerHTML = html;
  $('diff').scrollTop = top;
}

async function loadChanges() {
  const { repos } = await api('GET', '/api/changes');
  // An unchanged list is left alone, so keyboard focus and hover survive the refresh.
  const unchanged = JSON.stringify(repos) === JSON.stringify(S.changes);
  S.changes = repos;
  setCount('changes', repos.reduce((n, r) => n + r.files.length, 0));
  if (!unchanged || !$('change-ws').options.length) renderChangeFiles();
  renderStory();
  if (S.tab === 'changes') await loadDiff();
}

// Agents emit an event per output line; while the tab is open, look for new edits at most every two seconds.
let changesTimer = null;
function queueChanges() {
  // Chat needs the file count too, but only while its rail is on screen.
  if (S.tab !== 'changes' && !(S.tab === 'chat' && matchMedia('(min-width: 74em)').matches)) return;
  changesTimer ??= setTimeout(() => {
    changesTimer = null;
    loadChanges().catch(() => {});
  }, 2000);
}

// ---- Memory: canonical event-derived memories & evidence ----

function memCite(m) {
  const p = m.provenance || {};
  const parts = [];
  if (p.channel_name) parts.push('#' + p.channel_name);
  if (p.message_id) parts.push('msg#' + p.message_id);
  if (p.issue_key) parts.push(p.issue_key);
  if (p.commit_sha) parts.push(p.commit_sha.slice(0, 8));
  return parts.join(' ') || (p.event_id ? 'ev#' + p.event_id : '—');
}

async function loadMemory() {
  const params = new URLSearchParams();
  const q = $('mem-search')?.value.trim() || '';
  const sc = $('mem-scope')?.value || '';
  const kind = $('mem-kind')?.value || '';
  const hist = $('mem-history')?.checked || false;
  if (q) params.set('q', q);
  if (sc) params.set('scope', sc);
  if (kind) params.set('kind', kind);
  if (hist) params.set('history', '1');
  try {
    const data = await api('GET', '/api/memory' + (params.toString() ? '?' + params : ''));
    S.memory = data.memories || [];
    S.memScopes = data.scopes || ['project'];
    S.memKinds = data.kinds || ['reuse', 'ruling', 'pitfall', 'decision'];
    $('mem-mode').textContent = {
      off: 'Memory mode: off. Agents cannot see or use these entries; you still can.',
      full: 'Memory mode: full. Agents get briefs and can search and record.',
      lean: 'Memory mode: lean. Agents get one-line search results and open entries one at a time.',
    }[data.mode] || '';
    const scopeSel = $('mem-scope');
    if (scopeSel) {
      const cur = scopeSel.value;
      const allScopes = [...new Set([...S.memScopes, ...S.memory.map(m => m.scope)])].sort();
      scopeSel.replaceChildren(h('option', { value: '' }, 'All scopes'), ...allScopes.map(v => h('option', { value: v }, v)));
      scopeSel.value = allScopes.includes(cur) ? cur : '';
    }
    setCount('memory', S.memory.filter(m => m.status === 'active').length);
    renderMemory();
  } catch (err) {
    fail(err);
  }
}

function renderMemory() {
  const tbody = $('memory-rows');
  if (!tbody) return;
  if (!S.memory.length) {
    tbody.replaceChildren(h('tr', { class: 'empty-row' }, h('td', { colspan: '7', class: 'runs-empty' },
      h('div', { class: 'empty' },
        h('p', { class: 'empty-title' }, 'No memories yet.'),
        h('p', { class: 'muted' }, 'Agents record reusable helpers, rulings, pitfalls and decisions with `factory memory record`, or add one directly.'),
        h('button', { type: 'button', class: 'btn btn--sm', onclick: newMemoryDialog }, 'New memory')))));
    return;
  }
  tbody.replaceChildren(...S.memory.map(m => {
    const p = m.provenance || {};
    const src = p.channel_name
      ? h('a', {
          href: '#chat/' + encodeURIComponent(p.channel_name),
          onclick: e => { e.stopPropagation(); },
        }, memCite(m))
      : h('span', { class: 'muted' }, memCite(m));
    return h('tr', { class: 'mem-row', onclick: () => openMemory(m.id) },
      h('td', { class: 'num', 'data-label': 'ID' }, h('button', { type: 'button', class: 'mem-id-link', onclick: e => { e.stopPropagation(); openMemory(m.id); } }, m.id)),
      h('td', { 'data-label': 'Kind' }, h('span', { class: 'tag' }, m.kind)),
      h('td', { class: 'num', 'data-label': 'Scope' }, m.scope + (m.path_prefix ? ' · ' + m.path_prefix : '')),
      h('td', { 'data-label': 'Status' }, h('span', { class: 'tag', 'data-status': m.status }, m.status)),
      h('td', { class: 'num', 'data-label': 'Used' }, String(m.reinforce_count || 0)),
      h('td', { class: 'wrap', 'data-label': 'Summary', title: m.summary }, m.summary),
      h('td', { class: 'chan', 'data-label': 'Source' }, src));
  }));
}

function purgeMemory(id) {
  formDialog(`Purge ${id}?`, 'Purge', async () => {
    await api('POST', `/api/memory/${encodeURIComponent(id)}/purge`, { reason: 'purged from web console' });
    loadMemory();
    toast(`${id} purged.`);
  }, h('p', null, 'This deletes the memory and redacts it from the event log. It cannot be undone.'));
}

async function openMemory(id) {
  try {
    const d = await api('GET', '/api/memory/' + encodeURIComponent(id));
    showMemory(d);
  } catch (err) {
    fail(err);
  }
}

function showMemory(d) {
  const m = d.memory;
  const p = m.provenance || {};
  const field = (label, value) => h('div', null, h('dt', null, label), h('dd', null, value || '—'));
  const act = async (action) => {
    try {
      const updated = await api('POST', `/api/memory/${encodeURIComponent(m.id)}/lifecycle`, { action });
      showMemory(updated);
      loadMemory();
      toast(`${m.id}: ${action} applied.`);
    } catch (err) {
      fail(err);
    }
  };
  const grants = d.grants || [];
  const revokeGrant = async (grantId) => {
    try {
      await api('POST', `/api/memory/grants/${encodeURIComponent(grantId)}/revoke`, { reason: 'revoked in web console' });
      openMemory(m.id);
      toast(`${grantId} revoked.`);
    } catch (err) {
      fail(err);
    }
  };
  const main = h('div', { class: 'issue-main' },
    h('section', null, h('h3', { class: 'card-head' }, 'Content'), h('div', { class: 'issue-desc', tabindex: 0 }, md(d.html))),
    (m.relations || []).length > 0 && h('section', null, h('h3', { class: 'card-head' }, 'Relations'),
      h('ul', { class: 'issue-rows' }, m.relations.map(r => {
        const other = r.from_id === m.id ? r.to_id : r.from_id;
        return h('li', null,
          h('span', { class: 'issue-chip' }, r.rel_type),
          h('button', { type: 'button', class: 'mem-id-link', onclick: () => openMemory(other) }, other));
      }))),
    grants.length > 0 && h('section', null, h('h3', { class: 'card-head' }, 'Sharing grants'),
      h('ul', { class: 'issue-rows' }, grants.map(g =>
        h('li', null,
          h('span', { class: 'issue-chip' }, `${g.id} · ${g.permission}`),
          h('span', null, `${g.grantee}${g.revoked ? ' (revoked)' : ''}`),
          !g.revoked && h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => revokeGrant(g.id) }, 'Revoke'))))),
    (m.versions || []).length > 0 && h('section', null, h('h3', { class: 'card-head' }, 'Version history'),
      h('ul', { class: 'issue-rows' }, m.versions.map(v =>
        h('li', { class: 'issue-note' },
          h('small', null, `v${v.version} · ${v.actor} · ${v.created_at}${v.reason ? ' · ' + v.reason : ''}`),
          h('p', null, v.summary))))));

  const traceLabel = m.trace ? `${m.trace.plane} (lag ${m.trace.projection_lag}, v${m.trace.hydrated_version})` : '—';
  const side = h('dl', { class: 'issue-side' },
    field('Status', h('span', { class: 'tag', 'data-status': m.status }, m.status)),
    field('Type / Kind', `${m.obj_type || 'memory'} · ${m.kind}`),
    field('Scope', m.scope),
    field('Visibility', `${m.visibility || 'shared'} (owner: ${m.owner || m.created_by})`),
    field('Policy', m.policy ? m.policy.reason : '—'),
    field('Retrieval plane', traceLabel),
    field('Path prefix', m.path_prefix),
    field('Reinforced', String(m.reinforce_count || 0)),
    field('Provenance', memCite(m)));

  const foot = [
    m.status === 'active' && h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => act('reinforce') }, 'Reinforce'),
    m.status === 'active' && h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => updateMemoryDialog(m) }, 'Update v' + ((m.version || 1) + 1)),
    m.status === 'active' && h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => supersedeMemoryDialog(m) }, 'Supersede'),
    m.status === 'active' && h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => shareMemoryDialog(m) }, 'Share'),
    m.status === 'active' && h('button', { type: 'button', class: 'btn btn--quiet btn--sm', onclick: () => act('archive') }, 'Archive'),
    m.status === 'active' && h('button', { type: 'button', class: 'btn btn--danger btn--sm', onclick: () => act('quarantine') }, 'Quarantine'),
    m.status === 'quarantined' && h('button', { type: 'button', class: 'btn btn--danger btn--sm', onclick: () => purgeMemory(m.id) }, 'Purge'),
    m.status !== 'active' && m.status !== 'superseded' && h('button', { type: 'button', class: 'btn btn--sm', onclick: () => act('activate') }, 'Restore'),
    p.channel_name && h('button', {
      type: 'button', class: 'btn btn--sm',
      onclick: () => { $('modal').close(); location.hash = 'chat/' + encodeURIComponent(p.channel_name); },
    }, 'Open #' + p.channel_name),
  ];
  openModal(`${m.id} · ${m.title}`, h('div', { class: 'issue' }, main, side), ...foot);
}

function newMemoryDialog() {
  const input = (label, el) => h('label', { class: 'field' }, h('span', { class: 'label' }, label), el);
  const kind = h('select', { class: 'select' }, options(['reuse', 'ruling', 'pitfall', 'decision'], 'ruling'));
  const scope = h('input', { class: 'input', value: S.memScopes[0] || 'project', placeholder: 'project or repo:<slot>', required: true });
  const visibility = h('select', { class: 'select' }, options(['shared', 'restricted', 'private'], 'shared'));
  const pathPrefix = h('input', { class: 'input', placeholder: 'Optional e.g. internal/auth/' });
  const title = h('input', { class: 'input', required: true, maxlength: 200 });
  const body = h('textarea', { class: 'input', rows: 6, required: true, placeholder: 'Concrete reusable helper, ruling, pitfall, or architectural decision.' });
  formDialog('New memory', 'Record memory', async () => {
    const d = await api('POST', '/api/memory', {
      kind: kind.value, scope: scope.value.trim(), visibility: visibility.value, path_prefix: pathPrefix.value.trim(), title: title.value.trim(), body: body.value.trim(),
    });
    loadMemory();
    toast(`${d.memory.id} recorded.`);
  }, input('Kind', kind), input('Scope', scope), input('Visibility', visibility), input('Path prefix', pathPrefix), input('Title', title), input('Body', body));
  title.focus();
}

function updateMemoryDialog(m) {
  const input = (label, el) => h('label', { class: 'field' }, h('span', { class: 'label' }, label), el);
  const title = h('input', { class: 'input', value: m.title, required: true, maxlength: 200 });
  const visibility = h('select', { class: 'select' }, options(['shared', 'restricted', 'private'], m.visibility || 'shared'));
  const reason = h('input', { class: 'input', placeholder: 'What changed in v' + ((m.version || 1) + 1) + '?', required: true });
  const body = h('textarea', { class: 'input', rows: 6, required: true }, m.body);
  formDialog(`Update ${m.id} to v${(m.version || 1) + 1}`, 'Save new version', async () => {
    const d = await api('POST', `/api/memory/${encodeURIComponent(m.id)}/update`, {
      title: title.value.trim(), visibility: visibility.value, reason: reason.value.trim(), body: body.value.trim(),
    });
    loadMemory();
    toast(`${d.memory.id} updated to v${d.memory.version}.`);
  }, input('Title', title), input('Visibility', visibility), input('Reason', reason), input('Body', body));
  reason.focus();
}

function shareMemoryDialog(m) {
  const input = (label, el) => h('label', { class: 'field' }, h('span', { class: 'label' }, label), el);
  const grantee = h('input', { class: 'input', placeholder: 'agent:builder or *', required: true });
  const permission = h('select', { class: 'select' }, options(['read', 'write', 'supersede'], 'read'));
  const reason = h('input', { class: 'input', placeholder: 'Why grant access?' });
  formDialog(`Share ${m.id}`, 'Grant access', async () => {
    const d = await api('POST', `/api/memory/${encodeURIComponent(m.id)}/grants`, {
      grantee: grantee.value.trim(), permission: permission.value, reason: reason.value.trim(),
    });
    toast(`${d.grant.id} granted ${d.grant.permission} to ${d.grant.grantee}.`);
  }, input('Grantee', grantee), input('Permission', permission), input('Reason', reason));
  grantee.focus();
}

function supersedeMemoryDialog(m) {
  const input = (label, el) => h('label', { class: 'field' }, h('span', { class: 'label' }, label), el);
  const title = h('input', { class: 'input', value: m.title, required: true, maxlength: 200 });
  const reason = h('input', { class: 'input', placeholder: 'Why is this replacing ' + m.id + '?', required: true });
  const body = h('textarea', { class: 'input', rows: 6, required: true }, m.body);
  formDialog(`Supersede ${m.id}`, 'Replace memory', async () => {
    const d = await api('POST', `/api/memory/${encodeURIComponent(m.id)}/supersede`, {
      title: title.value.trim(), reason: reason.value.trim(), body: body.value.trim(),
    });
    loadMemory();
    toast(`${d.memory.id} supersedes ${m.id}.`);
  }, input('Title', title), input('Reason', reason), input('Replacement body', body));
  reason.focus();
}

async function rebuildMemory() {
  try {
    const res = await api('POST', '/api/memory/rebuild', { canonical: true });
    loadMemory();
    toast(`Replayed ${res.replayed_events} events -> ${res.indexed} active memories indexed.`);
  } catch (err) {
    fail(err);
  }
}

// ---- Tabs, live events, boot ----

const setTitle = () => { document.title = `${S.tab[0].toUpperCase() + S.tab.slice(1)} · ${S.project} factory`; };

let studioReady;
function ensureStudio() {
  if (!studioReady) {
    studioReady = import('/static/studio.js').then(() => {
      const studio = $('design-studio');
      if (studio) {
        studio.projectName = S.project;
        studio.agents = S.agents;
        studio.channels = S.channels;
      }
      return studio;
    });
  }
  return studioReady;
}

function switchTab(tab) {
  S.tab = tab;
  setTitle();
  for (const name of TABS) {
    const btn = $('tabbtn-' + name);
    if (name === tab) {
      btn.setAttribute('aria-current', 'page');
      btn.scrollIntoView({ block: 'nearest', inline: 'center' });
    } else {
      btn.removeAttribute('aria-current');
    }
    $('tab-' + name).hidden = name !== tab;
  }
  if (tab === 'chat') $('input').focus();
  if (tab === 'board') loadBoard();
  if (tab === 'agents' && !S.usage) loadUsage();
  if (tab === 'changes') {
    // Until a workspace is picked by hand, follow the open channel's branch.
    if (!S.changeWsPicked) S.changeWs = null;
    renderChangeFiles();
    loadChanges().catch(fail);
  }
  if (tab === 'memory') loadMemory();
  if (tab === 'design') ensureStudio().then(s => {
    s?.refreshFromServer?.(false);
    if (S.designDoc) s?.openDocById?.(S.designDoc);
  }).catch(fail);
  if (tab === 'config') window.FactoryConfig?.load?.(false);
  window.FactoryTerminal?.onTabChange?.(tab === 'terminal');
  if (tab === 'terminal') window.FactoryTerminal?.open?.();
}

function setConn(ok) {
  $('conn').textContent = ok ? 'Live' : 'Reconnecting';
  $('conn').classList.toggle('is-stale', !ok);
}

// A restarted coordinator has a new token, so the stream is refused for good; reload once it is back.
function recover() {
  fetch('/healthz').then(r => (r.ok ? location.reload() : setTimeout(recover, 3000)), () => setTimeout(recover, 3000));
}

function connect() {
  const es = new EventSource('/api/events?token=' + TOKEN);
  es.onopen = () => {
    setConn(true);
    // Catch up on whatever happened while the stream was down.
    loadChannels().then(() => loadMessages(false)).catch(() => {});
    queueAgents();
  };
  es.onerror = () => {
    setConn(false);
    if (es.readyState === EventSource.CLOSED) setTimeout(recover, 3000);
  };
  es.addEventListener('snapshot', () => {
    queueAgents();
    queueChanges();
  });
  es.addEventListener('message', e => {
    loadChannels().catch(() => {});
    if (JSON.parse(e.data).channel_id === S.active) loadMessages(false);
    queueAgents();
    queueChanges();
  });
  es.addEventListener('channels', () => {
    loadChannels().catch(() => {});
    queueAgents();
  });
  es.addEventListener('memory', () => {
    loadMemory();
  });
  es.addEventListener('design', () => {
    $('design-studio')?.refreshFromServer?.(true);
  });
  es.addEventListener('config', () => {
    reloadBootstrap().catch(() => {});
    window.FactoryConfig?.onConfigEvent?.();
  });
}

async function reloadBootstrap() {
  const b = await api('GET', '/api/bootstrap');
  S.project = b.project;
  $('wordmark').textContent = S.project;
  $('wordmark').parentElement.style.setProperty('--chars', S.project.length);
  setTitle();
  // Rebuild roster-dependent chrome cleanly so added/removed/reordered agents take effect immediately.
  lineKey = '';
  for (const k of Object.keys(panels)) delete panels[k];
  S.usage = null;
  setChannels(b.channels || [], false);
  setAgents(b);
  const studio = $('design-studio');
  if (studio) {
    studio.projectName = S.project;
    studio.agents = S.agents;
  }
  loadBoard();
}

async function boot() {
  const scrollbarHide = new WeakMap();
  document.addEventListener('scroll', e => {
    const scroller = e.target.documentElement || e.target;
    scroller.dataset.scrolling = '';
    clearTimeout(scrollbarHide.get(scroller));
    scrollbarHide.set(scroller, setTimeout(() => delete scroller.dataset.scrolling, 1000));
  }, { capture: true, passive: true });
  document.addEventListener('keydown', e => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && TABS[e.key - 1]) {
      e.preventDefault();
      go(TABS[e.key - 1]);
    }
    const step = { j: 1, k: -1 }[e.key];
    if (step && S.tab === 'changes' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.target.closest('input, textarea, select, dialog')) {
      stepChange(step);
    }
  });
  $('change-ws').addEventListener('change', e => { S.changeWsPicked = true; S.changeWs = e.target.value; refreshChanges(); });
  $('change-search').addEventListener('input', refreshChanges);
  $('diff-prev').addEventListener('click', () => stepChange(-1));
  $('diff-next').addEventListener('click', () => stepChange(1));
  $('diff-viewed').addEventListener('click', toggleViewed);
  for (const b of $('diff-mode').children) b.addEventListener('click', () => setDiffMode(b.dataset.mode));
  $('diff-copy').addEventListener('click', () => navigator.clipboard.writeText(S.changeSel.path)
    .then(() => toast('Path copied.'), () => toast('Copy failed.', true)));
  // Agent tabs are one tab stop; the arrow keys move between them.
  $('agent-tabs').addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ' ': 0 }[e.key]; // Space activates a tab; a link alone only takes Enter
    if (step === undefined) return;
    e.preventDefault();
    const tabs = [...e.currentTarget.children];
    const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
    next.focus();
    next.click();
  });

  $('composer').addEventListener('submit', e => { e.preventDefault(); send(); });
  $('input').addEventListener('paste', e => {
    const files = [...e.clipboardData.files];
    // Office apps put a picture of the selection beside the text; keep pasting the text then.
    if (!files.length || (e.clipboardData.getData('text/plain') && files.every(f => f.name === 'image.png'))) return;
    e.preventDefault();
    attach(files);
  });
  $('composer').addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
  $('composer').addEventListener('drop', e => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    attach([...e.dataTransfer.files]);
  });
  $('attach').addEventListener('click', () => $('attach-input').click());
  $('attach-input').addEventListener('change', e => {
    attach([...e.target.files]);
    e.target.value = '';
  });
  // An image that loads late grows the feed; stay at the bottom if the reader was there.
  $('feed').addEventListener('load', () => { if (S.stick) $('feed').scrollTop = $('feed').scrollHeight; }, true);
  $('input').addEventListener('input', updateHint);
  $('input').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send();
    }
  });
  $('feed').addEventListener('scroll', () => { S.stick = nearBottom($('feed'), 80); if (nearBottom($('feed'), 80)) $('jump').hidden = true; });
  $('jump').addEventListener('click', () => { $('feed').scrollTop = $('feed').scrollHeight; });
  $('story-toggle')?.addEventListener('click', e => {
    const story = document.querySelector('#tab-chat .story');
    if (!story) return;
    const open = story.classList.toggle('is-open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  $('board-filter-toggle')?.addEventListener('click', e => {
    const open = $('tab-board').classList.toggle('filters-open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  $('runs-filter-toggle')?.addEventListener('click', e => {
    const open = $('tab-runs').classList.toggle('filters-open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  $('changes-files-toggle')?.addEventListener('click', e => {
    const open = $('tab-changes').classList.toggle('files-open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      document.querySelector('.rail-nav a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
      if (!localStorage.getItem('factory.diffMode')) {
        const nextMode = matchMedia('(max-width: 47.99em)').matches ? 'unified' : 'split';
        if (nextMode !== S.diffMode) {
          S.diffMode = nextMode;
          if (S.tab === 'changes') loadDiff().catch(() => {});
        }
      }
    }, 120);
  });
  $('new-channel').addEventListener('click', newChannelDialog);
  $('edit-branch').addEventListener('click', editBranch);
  $('archive').addEventListener('click', archive);
  $('help').addEventListener('click', openHelp);
  $('theme').addEventListener('click', toggleTheme);
  $('theme-mobile')?.addEventListener('click', toggleTheme);
  applyTheme();
  $('alert-close').addEventListener('click', () => { $('alert').hidden = true; });
  $('modal-close').addEventListener('click', () => $('modal').close());
  // Fallback for browsers without <dialog closedby="any"> light-dismiss support.
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    $('modal').addEventListener('click', e => {
      if (e.target !== $('modal')) return;
      const r = $('modal').getBoundingClientRect();
      if (r.top <= e.clientY && e.clientY <= r.bottom && r.left <= e.clientX && e.clientX <= r.right) return;
      $('modal').close();
    });
  }
  $('reload-board').addEventListener('click', loadBoard);
  $('board-search').addEventListener('input', renderBoard);
  for (const id of ['board-high', 'board-bugs']) {
    $(id).addEventListener('click', e => {
      e.currentTarget.setAttribute('aria-pressed', String(e.currentTarget.getAttribute('aria-pressed') !== 'true'));
      renderBoard();
    });
  }
  $('board-epic').addEventListener('change', e => { S.boardEpic = e.target.value; renderBoard(); });
  $('board-done').addEventListener('click', () => {
    S.doneHidden = !S.doneHidden;
    localStorage.setItem('factory.showDone', S.doneHidden ? '0' : '1');
    renderBoard();
  });
  $('new-issue').addEventListener('click', newIssueDialog);
  $('reload-changes').addEventListener('click', () => loadChanges().catch(fail));
  $('cancel-all').addEventListener('click', stopAll);
  $('refresh-usage').addEventListener('click', loadUsage);
  $('clear-run-filters').addEventListener('click', clearRunFilters);
  $('mem-search').addEventListener('input', loadMemory);
  $('mem-scope').addEventListener('change', loadMemory);
  $('mem-kind').addEventListener('change', loadMemory);
  $('mem-history').addEventListener('change', loadMemory);
  $('rebuild-memory').addEventListener('click', rebuildMemory);
  $('new-memory').addEventListener('click', newMemoryDialog);
  const studio = $('design-studio');
  if (studio) {
    studio.addEventListener('studio-toast', e => toast(e.detail.message, e.detail.error));
    studio.addEventListener('studio-docs-changed', e => setCount('design', e.detail.count || 0));
    studio.addEventListener('studio-doc-selected', e => {
      S.designDoc = e.detail?.docId || '';
      $('tabbtn-design').href = S.designDoc ? '#design/' + encodeURIComponent(S.designDoc) : '#design';
      if (S.tab === 'design') writeHash();
    });
  }
  window.FactoryConfig?.setup?.({ api, h, $, toast, fail, formDialog, setCount, reloadBootstrap, go, writeHash, stop });
  window.FactoryTerminal?.setup?.({ api, h, $, toast, fail, formDialog, setCount, token: TOKEN });

  try {
    const b = await api('GET', '/api/bootstrap');
    S.project = b.project;
    $('wordmark').textContent = S.project;
    $('wordmark').parentElement.style.setProperty('--chars', S.project.length);
    setTitle();
    setChannels(b.channels || [], true);
    setAgents(b);
    if (studio) {
      studio.projectName = S.project;
      studio.agents = S.agents;
      studio.refreshFromServer?.(false);
    }
    route();
    loadBoard();
    loadChanges().catch(fail);
    loadMemory();
    api('GET', '/api/design/docs').then(d => setCount('design', (d.docs || []).length), () => {});
    window.FactoryConfig?.load?.(true);
    window.FactoryTerminal?.init?.();
  } catch (err) {
    fail(err);
  }
  window.addEventListener('hashchange', route);
  connect();
  let boardPoll = false;
  setInterval(async () => {
    if (S.tab !== 'board' || boardPoll || $('modal').open) return;
    boardPoll = true;
    try { await loadBoard(); } finally { boardPoll = false; }
  }, 2000);
  setInterval(() => {
    for (const { meta, snapshot } of S.agents) if (panels[meta.id]) panels[meta.id].elapsed.textContent = elapsed(snapshot);
    renderLive();
  }, 1000);
  $('input').focus();
}

document.addEventListener('DOMContentLoaded', boot);
