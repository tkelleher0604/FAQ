// Search: finds approved entries that match a question.
// Word-based for now, which is enough for a few hundred entries.
// Meaning-based (embedding) search can replace this function later
// without changing anything that calls it.

const STOP = new Set(('the and for are but not you your can with have this that from what when where which ' +
  'who how does did was were will would should could about into our out any all get got its it\'s just ' +
  'there their them they then than also been being some more most other only same such too very').split(' '));

function words(text) {
  return (String(text).toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w));
}

// Returns up to k entries as { entry, score }, score from 0 (no overlap) to 1.
function search(question, entries, k = 3) {
  const docs = entries.map((e) => new Set(words(e.question + ' ' + e.answer)));
  const idf = (w) => Math.log((1 + docs.length) / (1 + docs.filter((d) => d.has(w)).length)) + 1;
  const qWords = [...new Set(words(question))];
  const total = qWords.reduce((s, w) => s + idf(w), 0) || 1;
  return entries
    .map((entry, i) => ({
      entry,
      score: qWords.filter((w) => docs[i].has(w)).reduce((s, w) => s + idf(w), 0) / total,
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

module.exports = { search };
