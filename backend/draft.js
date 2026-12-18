// Reply drafting: search approved entries, ask the model for a short cited
// answer, then add the sources and the assistant label.
// If nothing fits, return no_match so the email goes to the owner instead.

const { search } = require('./search');

async function draftReply({ question, approved, model, config }) {
  const owner = config.ownerName;
  const hits = search(question, approved, config.maxSources).filter((h) => h.score >= config.minScore);
  const toOwner = { status: 'no_match', note: `No approved answer fits. Forward to ${owner}.` };
  if (!hits.length) return toOwner;

  const sources = hits.map((h, i) => ({ n: i + 1, id: h.entry.id, question: h.entry.question, answer: h.entry.answer }));
  const text = (await model.draftAnswer({ question, sources, owner })).trim();
  if (!text || text.includes('NO_ANSWER')) return toOwner;

  const cited = sources.filter((s) => text.includes(`[${s.n}]`));
  const used = cited.length ? cited : sources;
  const body = [
    'Hi,',
    '',
    text,
    '',
    `Sources (earlier answers approved by ${owner}):`,
    ...used.map((s) => `[${s.n}] Q: ${s.question}\n    A: ${s.answer.replace(/\n/g, '\n       ')}`),
    '',
    `This reply was written by ${owner}'s FAQ assistant from answers ${owner} has approved. ` +
      `If it doesn't answer your question, reply and it will go to ${owner}.`,
  ].join('\n');

  return {
    status: config.mode === 'auto' ? 'ready_to_send' : 'draft_for_owner',
    body,
    sourceIds: used.map((s) => s.id),
  };
}

module.exports = { draftReply };
