// Parses Amazon review date lines on English-language storefronts, e.g.
//   "Reviewed in the United States on March 3, 2024"
//   "Reviewed in the United Kingdom on 3 March 2024"
//   "Reviewed in India 🇮🇳 on 3 Mar. 2024"
// Returns an ISO date (YYYY-MM-DD) or null. Never guesses.

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function monthNumber(name) {
  const key = name.toLowerCase().replace(/\./g, '');
  if (MONTHS[key]) return MONTHS[key];
  const short = key.slice(0, 3);
  // Only accept full month names that start with a known abbreviation.
  const full = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
    'august', 'september', 'october', 'november', 'december'];
  return full.includes(key) ? MONTHS[short] : null;
}

function iso(y, m, d) {
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

export function parseReviewDate(text) {
  if (!text) return null;
  const t = String(text).replace(/\s+/g, ' ').trim();
  const tail = t.includes(' on ') ? t.slice(t.lastIndexOf(' on ') + 4) : t;

  // Month D, YYYY
  let m = tail.match(/^([A-Za-z]+\.?)\s+(\d{1,2}),?\s+(\d{4})\b/);
  if (m) {
    const mon = monthNumber(m[1]);
    return mon ? iso(Number(m[3]), mon, Number(m[2])) : null;
  }
  // D Month YYYY
  m = tail.match(/^(\d{1,2})\s+([A-Za-z]+\.?)\s+(\d{4})\b/);
  if (m) {
    const mon = monthNumber(m[2]);
    return mon ? iso(Number(m[3]), mon, Number(m[1])) : null;
  }
  return null;
}

export function daysBetween(isoA, isoB) {
  return Math.round((Date.parse(isoB) - Date.parse(isoA)) / 86400000);
}
