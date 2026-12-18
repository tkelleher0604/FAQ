// Redaction: a safety net before the owner approves an entry.
// The owner's approval is the real check; this only catches the obvious.

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const PHONE = /(\+\d{1,3}[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g;
const LONG_NUMBER = /\b\d{6,}\b/g;
const GREETING = /^\s*(hi|hello|hey|dear|good (morning|afternoon))\b[^\n]{0,40}\n+/i;
const SIGN_OFF = /\n\s*(thanks|thank you|many thanks|best|best regards|regards|kind regards|cheers)[,!.]?\s*(\n[\s\S]*)?$/i;

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// terms: the owner's always-redact list (names of clients, colleagues, etc.)
function redact(text, terms = []) {
  let t = '\n' + String(text || '').trim() + '\n';
  t = t.replace(/^\n/, '').replace(GREETING, '').replace(SIGN_OFF, '\n');
  for (const term of terms) {
    if (term && term.trim()) t = t.replace(new RegExp(escapeRegExp(term.trim()), 'gi'), '[redacted]');
  }
  t = t.replace(EMAIL, '[email]').replace(PHONE, '[phone]').replace(LONG_NUMBER, '[number]');
  return t.trim();
}

module.exports = { redact };
