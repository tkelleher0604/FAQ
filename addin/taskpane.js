// Side panel logic. Talks to the FAQ service that serves this page.

const $ = (id) => document.getElementById(id);
const say = (text) => ($('message').textContent = text);

async function call(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Splits an email body into the owner's reply (above) and the quoted
// question (below the first quote marker). The owner can fix the result.
function splitReply(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const marker = /^\s*(From:|-----Original Message-----|_{10,}|On .+ wrote:)/;
  const header = /^\s*(From|Sent|Date|To|Cc|Subject):/;
  const i = lines.findIndex((l) => marker.test(l));
  if (i === -1) return { answer: text.trim(), question: '' };
  const quoted = lines.slice(i + 1).filter((l, j, all) => !(header.test(l) && all.slice(0, j).every((p) => header.test(p) || !p.trim())));
  return {
    answer: lines.slice(0, i).join('\n').trim(),
    question: quoted.map((l) => l.replace(/^>\s?/, '')).join('\n').trim(),
  };
}

function loadOpenEmail() {
  const item = Office.context && Office.context.mailbox && Office.context.mailbox.item;
  if (!item) return;
  item.body.getAsync(Office.CoercionType.Text, (r) => {
    if (r.status !== Office.AsyncResultStatus.Succeeded) return say('Could not read this email.');
    const { question, answer } = splitReply(r.value);
    $('question').value = question;
    $('answer').value = answer;
    say('Trim both boxes to the useful part, then preview the redaction.');
  });
}

function renderEntries(container, entries, buttons) {
  container.innerHTML = '';
  if (!entries.length) container.textContent = 'Nothing here yet.';
  for (const e of entries) {
    const div = document.createElement('div');
    div.className = 'entry';
    const q = document.createElement('textarea');
    const a = document.createElement('textarea');
    q.value = e.question;
    a.value = e.answer;
    div.append(q, a);
    for (const [label, action] of buttons) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => action(e, q.value, a.value).catch((err) => say(err.message));
      div.append(b);
    }
    container.append(div);
  }
}

async function showQueue() {
  renderEntries($('queueList'), await call('GET', '/api/queue'), [
    ['Approve', async (e, question, answer) => { await call('POST', '/api/approve', { id: e.id, question, answer }); say('Approved.'); showQueue(); }],
    ['Reject', async (e) => { await call('POST', '/api/reject', { id: e.id }); say('Rejected.'); showQueue(); }],
  ]);
}

async function showLibrary() {
  renderEntries($('libraryList'), await call('GET', '/api/library'), [
    ['Remove', async (e) => { await call('POST', '/api/remove', { id: e.id }); say('Removed. It will not be cited again.'); showLibrary(); }],
  ]);
}

function setUp() {
  document.querySelectorAll('nav button').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('nav button, section').forEach((el) => el.classList.remove('active'));
      b.classList.add('active');
      $(b.dataset.tab).classList.add('active');
      say('');
      if (b.dataset.tab === 'queue') showQueue().catch((err) => say(err.message));
      if (b.dataset.tab === 'library') showLibrary().catch((err) => say(err.message));
    };
  });

  $('preview').onclick = async () => {
    try {
      const r = await call('POST', '/api/redact', { question: $('question').value, answer: $('answer').value });
      $('question').value = r.question;
      $('answer').value = r.answer;
      say('Redacted. Check nothing private is left, then add to your queue.');
    } catch (err) { say(err.message); }
  };

  $('suggest').onclick = async () => {
    try {
      await call('POST', '/api/suggest', { question: $('question').value, answer: $('answer').value, source: 'add-in' });
      say('Added to your queue. Approve it in the Queue tab.');
    } catch (err) { say(err.message); }
  };

  $('ask').onclick = async () => {
    try {
      const r = await call('POST', '/api/ask', { question: $('tryQuestion').value });
      $('draft').textContent = r.body || r.note;
      say(r.status === 'no_match' ? 'No approved answer fits.' : 'Draft below. In shadow mode you would review and send this yourself.');
    } catch (err) { say(err.message); }
  };

  loadOpenEmail();
}

Office.onReady(setUp);
