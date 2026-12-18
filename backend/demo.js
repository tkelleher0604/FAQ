// Runs the whole flow offline with sample data, no Outlook needed:
// suggest (with redaction) -> approve -> ask.

const os = require('os');
const path = require('path');
const fs = require('fs');
const { defaults } = require('./config');
const { Store } = require('./store');
const { redact } = require('./redact');
const { draftReply } = require('./draft');
const { getModel } = require('./llm');
const { findClaude } = require('./claude');

const config = { ...defaults, ownerName: '[Owner]', alwaysRedact: ['Acme Holdings'] };
const file = path.join(os.tmpdir(), `faq-demo-${Date.now()}.json`);
const store = new Store(file);
// Uses your own signed-in Claude Code when it is installed; --offline, or no
// Claude Code, falls back to the stub, which just quotes the closest answer.
const useClaude = !process.argv.includes('--offline') && findClaude();
const model = getModel({ provider: useClaude ? 'claude-code' : 'stub' });
console.log(useClaude ? 'Model: your Claude Code.\n' : 'Model: offline stub (quotes the closest answer).\n');

const samples = [
  {
    question: 'Hi Sam,\nCan I get a car home if I stay late? I was here until 10 last night.\nThanks,\nPat',
    answer: "Hi Pat,\nYes, if you're working past 9 pm a taxi or car service home is covered. Put the receipt in your regular expense report and note that it was a late night.\nBest,\nSam",
  },
  {
    question: 'Who do I ask about getting a second monitor? My extension is 212-555-0143.',
    answer: 'Request it through the IT portal under Equipment. It usually arrives within a week.',
  },
  {
    question: 'Do we need to send the Acme Holdings forms to legal before signing?',
    answer: 'Yes. Any signed form for an outside party goes to legal first. Send it to legal-review@example.com with the deadline in the subject line.',
  },
];

(async () => {
  console.log('1. Suggested entries, after redaction:\n');
  for (const s of samples) {
    const e = store.suggest({ question: redact(s.question, config.alwaysRedact), answer: redact(s.answer, config.alwaysRedact) });
    console.log(`Q: ${e.question}\nA: ${e.answer}\n`);
    store.setStatus(e.id, 'approved');
  }
  console.log('2. All three approved by the owner.\n');

  for (const question of ['Is a taxi home covered if I work late?', 'What is the dress code for the holiday party?']) {
    console.log(`3. New question: "${question}"\n`);
    try {
      const result = await draftReply({ question, approved: store.list('approved'), model, config });
      console.log(`Result: ${result.status}\n`);
      console.log((result.body || result.note) + '\n');
    } catch (err) {
      console.log(`The model could not answer: ${err.message}\nTry again with: npm run demo -- --offline\n`);
    }
  }
  fs.rmSync(file, { force: true });
})();
