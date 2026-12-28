// Authenticated HTTP client for the Beltwright Design Studio API.

function token() {
  return document.querySelector('meta[name="factory-token"]')?.content || '';
}

async function req(method, path, body) {
  const headers = { 'X-Factory-Token': token() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(path, {
    method,
    headers,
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

export const studioApi = {
  listDocs: () => req('GET', '/api/studio/docs'),
  createDoc: (id, name, starter) => req('POST', '/api/studio/docs', { id, name, starter }),
  getDoc: id => req('GET', `/api/studio/docs/${encodeURIComponent(id)}`),
  saveDoc: (id, doc, expectedVersion) =>
    req('PUT', `/api/studio/docs/${encodeURIComponent(id)}`, { document: doc, expected_version: expectedVersion }),
  deleteDoc: id => req('DELETE', `/api/studio/docs/${encodeURIComponent(id)}`),
  exportCode: (id, target) =>
    req('GET', `/api/studio/docs/${encodeURIComponent(id)}/export${target ? `?target=${encodeURIComponent(target)}` : ''}`),
  auditDoc: (id, frame) =>
    req('GET', `/api/studio/docs/${encodeURIComponent(id)}/audit${frame ? `?frame=${encodeURIComponent(frame)}` : ''}`),
  addComment: (id, payload) => req('POST', `/api/studio/docs/${encodeURIComponent(id)}/comments`, payload),
  replyComment: (id, cid, body) =>
    req('POST', `/api/studio/docs/${encodeURIComponent(id)}/comments/${encodeURIComponent(cid)}/reply`, { body }),
  resolveComment: (id, cid, resolved) =>
    req('POST', `/api/studio/docs/${encodeURIComponent(id)}/comments/${encodeURIComponent(cid)}/resolve`, { resolved }),
  tokens: () => req('GET', '/api/studio/tokens'),
  getBlocks: () => req('GET', '/api/studio/blocks'),
  saveBlocks: lib => req('PUT', '/api/studio/blocks', lib),
  setContext: ctx => req('PUT', '/api/studio/context', ctx),
  listChannels: () => req('GET', '/api/channels'),
};
