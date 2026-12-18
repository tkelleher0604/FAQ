// The demo page: a pretend inbox in front of the real FAQ service.
// Emails are made up (data.json); the library, redaction, search and
// drafting are the real service.

const state = { folder: 'inbox', selected: null, inbox: [], sent: [], queue: [], library: [], drafts: {}, info: {} };

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'onclick') node.onclick = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const kid of kids) if (kid != null) node.append(kid);
  return node;
}

async function call(method, url, body) {
  const res = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function refreshFaq() {
  [state.queue, state.library] = await Promise.all([call('GET', '/api/queue'), call('GET', '/api/library')]);
}

function owner() { return state.info.owner || 'you'; }

// ---------- layout ----------

function render() {
  const open = state.inbox.filter((m) => !m.answered).length;
  const folders = [
    ['inbox', 'Inbox', open],
    ['sent', 'Sent', ''],
    null,
    ['queue', 'FAQ queue', state.queue.length || ''],
    ['library', 'FAQ library', state.library.length],
  ];
  const nav = document.getElementById('folders');
  nav.replaceChildren(...folders.map((f) => f ? el('button', {
    class: state.folder === f[0] ? 'active' : '',
    onclick: () => { state.folder = f[0]; state.selected = null; render(); },
  }, el('span', { text: f[1] }), el('span', { text: String(f[2]) })) : el('hr')));

  const items = {
    inbox: state.inbox.map((m) => ({ id: m.id, from: m.from, sub: m.subject, date: m.date, tag: m.answered ? 'Answered' : '' })),
    sent: state.sent.map((m) => ({ id: m.id, from: `To ${m.to}`, sub: m.subject, date: m.date, tag: m.byAssistant ? 'FAQ assistant' : (m.inFaq ? 'In FAQ' : '') })),
    queue: state.queue.map((e) => ({ id: e.id, from: 'Suggested', sub: e.question })),
    library: state.library.map((e) => ({ id: e.id, from: 'Approved', sub: e.question })),
  }[state.folder];
  const list = document.getElementById('list');
  list.replaceChildren(...items.map((it) => el('li', {
    class: state.selected === it.id ? 'active' : '',
    onclick: () => { state.selected = it.id; render(); },
  }, el('div', { class: 'from', text: it.from }), el('div', { class: 'sub', text: it.sub }),
  it.date ? el('div', { class: 'date', text: it.date }) : null, it.tag ? el('div', { class: 'tag', text: it.tag }) : null)));
  if (!items.length) list.append(el('li', { class: 'muted', text: 'Nothing here.' }));

  const pane = document.getElementById('pane');
  const view = { inbox: inboxPane, sent: sentPane, queue: queuePane, library: libraryPane }[state.folder];
  pane.replaceChildren(...(state.selected ? view(state.selected) : [el('p', { class: 'muted', text: 'Pick an item.' })]));
}

function say(text) { alert(text); }

// ---------- inbox: an incoming question ----------

function inboxPane(id) {
  const m = state.inbox.find((x) => x.id === id);
  const out = [el('h2', { text: m.subject }), el('div', { class: 'meta', text: `From ${m.from} · ${m.date}` }), el('div', { class: 'body', text: m.body })];
  if (m.answered) return [...out, el('p', { class: 'note', text: 'Answered. The reply is in Sent.' })];

  const draft = state.drafts[id];
  if (!draft) {
    out.push(el('div', {},
      el('button', { class: 'act primary', onclick: (e) => draftFaq(m, e.target) }, 'Draft FAQ reply'),
      el('button', { class: 'act', onclick: () => { state.drafts[id] = { status: 'manual' }; render(); } }, 'Reply myself')));
  } else if (draft.status === 'no_match' || draft.status === 'manual') {
    if (draft.status === 'no_match') out.push(el('div', { class: 'card' }, el('h3', { text: 'No approved answer fits' }),
      el('div', { text: `So the assistant doesn't guess. In real use this email stays with ${owner()} as normal.` })));
    out.push(replyBox(m));
  } else {
    out.push(el('div', { class: 'card' },
      el('h3', { text: 'Draft from the FAQ assistant (shadow mode: you review before it goes)' }),
      el('pre', { text: draft.body }),
      el('button', { class: 'act primary', onclick: () => sendReply(m, draft.body, true) }, 'Send'),
      el('button', { class: 'act', onclick: () => { delete state.drafts[id]; render(); } }, 'Discard')));
  }
  return out;
}

async function draftFaq(m, button) {
  button.disabled = true;
  button.textContent = state.info.provider === 'claude-code' ? 'Drafting with Claude Code…' : 'Drafting…';
  try {
    state.drafts[m.id] = await call('POST', '/api/ask', { question: `${m.subject}\n${m.body}` });
  } catch (err) {
    say(`The model could not answer: ${err.message}`);
  }
  render();
}

function replyBox(m) {
  const text = el('textarea', { placeholder: 'Your reply' });
  return el('div', { class: 'card' }, el('h3', { text: `Reply to ${m.from}` }), text,
    el('button', { class: 'act', onclick: () => text.value.trim() && sendReply(m, text.value, false) }, 'Send'),
    el('button', { class: 'act primary', onclick: async () => {
      if (!text.value.trim()) return;
      await call('POST', '/api/suggest', { question: m.body, answer: text.value, source: 'send' });
      sendReply(m, text.value, false, true);
    } }, 'Send and add to FAQ'),
    el('div', { class: 'note', text: 'Send and add to FAQ puts the question and your answer, redacted, in your FAQ queue for approval.' }));
}

async function sendReply(m, answer, byAssistant, inFaq = false) {
  m.answered = true;
  state.sent.unshift({ id: `r-${m.id}`, to: m.from, subject: `RE: ${m.subject}`, date: 'Just now', question: m.body, answer, byAssistant, inFaq });
  delete state.drafts[m.id];
  await refreshFaq();
  render();
}

// ---------- sent: earlier replies, which can be added to the FAQ ----------

function sentPane(id) {
  const m = state.sent.find((x) => x.id === id);
  const out = [el('h2', { text: m.subject }), el('div', { class: 'meta', text: `To ${m.to} · ${m.date}` }),
    el('div', { class: 'body', text: m.answer }), el('div', { class: 'quote', text: m.question })];
  if (m.byAssistant) return out;
  if (m.inFaq) return [...out, el('p', { class: 'note', text: 'Added to your FAQ queue.' })];
  const q = el('textarea'); const a = el('textarea');
  q.value = m.question; a.value = m.answer;
  out.push(el('div', { class: 'card' }, el('h3', { text: 'Add to FAQ' }),
    el('label', { text: 'Question' }), q, el('label', { text: 'Your answer' }), a,
    el('button', { class: 'act', onclick: async () => {
      const r = await call('POST', '/api/redact', { question: q.value, answer: a.value });
      q.value = r.question; a.value = r.answer;
    } }, 'Preview redaction'),
    el('button', { class: 'act primary', onclick: async () => {
      try {
        await call('POST', '/api/suggest', { question: q.value, answer: a.value, source: 'sent' });
        m.inFaq = true; await refreshFaq(); render();
      } catch (err) { say(err.message); }
    } }, 'Add to queue')));
  return out;
}

// ---------- the FAQ queue and library ----------

function queuePane(id) {
  const e = state.queue.find((x) => x.id === id);
  if (!e) return [el('p', { class: 'muted', text: 'Done.' })];
  const q = el('textarea'); const a = el('textarea');
  q.value = e.question; a.value = e.answer;
  const act = (path, body) => async () => { await call('POST', path, body()); state.selected = null; await refreshFaq(); render(); };
  return [el('h2', { text: 'Suggested FAQ entry' }),
    el('p', { class: 'note', text: 'Already redacted. Edit if needed. Only approved entries are ever used.' }),
    el('label', { text: 'Question' }), q, el('label', { text: 'Answer' }), a,
    el('button', { class: 'act primary', onclick: act('/api/approve', () => ({ id, question: q.value, answer: a.value })) }, 'Approve'),
    el('button', { class: 'act', onclick: act('/api/reject', () => ({ id })) }, 'Reject')];
}

function libraryPane(id) {
  const e = state.library.find((x) => x.id === id);
  if (!e) return [el('p', { class: 'muted', text: 'Removed.' })];
  return [el('h2', { text: 'Approved FAQ entry' }),
    el('label', { text: 'Question' }), el('div', { class: 'body', text: e.question }),
    el('label', { text: 'Answer' }), el('div', { class: 'body', text: e.answer }),
    el('button', { class: 'act', onclick: async () => { await call('POST', '/api/remove', { id }); state.selected = null; await refreshFaq(); render(); } }, 'Remove')];
}

// ---------- start ----------

(async () => {
  const [data, info] = await Promise.all([fetch('data.json').then((r) => r.json()), call('GET', '/api/info')]);
  state.info = info;
  state.inbox = data.inbox.map((m) => ({ ...m }));
  state.sent = data.sent.map((m) => ({ ...m }));
  await refreshFaq();
  document.getElementById('banner').textContent =
    `Signed in as ${info.owner} · Shadow mode: drafts come to you, nothing is sent · Model: ${info.provider === 'claude-code' ? 'your Claude Code' : 'offline stub'}`;
  render();
})();
