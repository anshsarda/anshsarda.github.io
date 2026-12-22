// Turns what was typed into the entry file Jekyll expects. The page and the
// service in worker/ both use it, so an entry comes out the same either way.

export const MAX_TITLE = 120;
export const MAX_TEXT = 50_000;

// "Fog, again" becomes fog-again. A title with no plain letters gets its date.
export function slug(title, date) {
  const plain = title.normalize('NFKD').replace(/[\u0300-\u036f'‘’]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '');
  return plain || `musing-${date}`;
}

// Jekyll would run {{ this }} and {% this %} as code, and a stray one stops the
// whole site from building.
const inert = (text) => text.replace(/\{[{%]+/g, '{% raw %}$&{% endraw %}');

// The entry's folder, name and contents, or null if something is missing or odd.
export function musingFile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { topic, date } = raw;
  const title = String(raw.title ?? '').replace(/\s+/g, ' ').trim();
  const text = String(raw.text ?? '').replace(/\r\n?/g, '\n').trim();
  if (!title || title.length > MAX_TITLE || !text || text.length > MAX_TEXT) return null;
  if (typeof topic !== 'string' || !/^[a-z][a-z-]*$/.test(topic)) return null;
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date))) return null;
  return {
    title,
    topic,
    slug: slug(title, date),
    // A JSON string is also a valid YAML one, whatever the title holds.
    contents: `---\ntitle: ${JSON.stringify(title)}\ndate: ${date}\n---\n\n${inert(text)}\n`,
  };
}
