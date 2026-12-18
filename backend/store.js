// The library: one JSON file per owner. No database.
// Each entry is a question paired with its answer, with a status:
// suggested -> approved | rejected, and approved -> removed.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class Store {
  constructor(file) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.entries = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  }

  save() {
    fs.writeFileSync(this.file, JSON.stringify(this.entries, null, 2));
  }

  suggest({ question, answer, source }) {
    if (!question || !question.trim() || !answer || !answer.trim()) {
      throw new Error('An entry needs both a question and an answer.');
    }
    const entry = {
      id: crypto.randomUUID(),
      question: question.trim(),
      answer: answer.trim(),
      status: 'suggested',
      source: source || 'add-in',
      createdAt: new Date().toISOString(),
    };
    this.entries.push(entry);
    this.save();
    return entry;
  }

  setStatus(id, status, changes = {}) {
    const entry = this.entries.find((e) => e.id === id);
    if (!entry) throw new Error('No entry with that id.');
    Object.assign(entry, changes, { status, [`${status}At`]: new Date().toISOString() });
    this.save();
    return entry;
  }

  list(status) {
    return this.entries.filter((e) => e.status === status);
  }
}

module.exports = { Store };
