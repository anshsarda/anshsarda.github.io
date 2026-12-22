// The star chart on the musings page: one star per entry, older to the left, each
// topic its own constellation. It is drawn from the list below it, which stays the
// real way in for keyboards and screen readers.

const chart = document.getElementById('chart');
const DAY = 24 * 60 * 60 * 1000;

const known = [...document.querySelectorAll('.topics a')].map((link) => link.textContent.trim());
const entries = [...document.querySelectorAll('.entry')].filter((row) => known.includes(row.dataset.topic)).map((row) => ({
  row,
  link: row.querySelector('a'),
  topic: row.dataset.topic,
  title: row.querySelector('.entry-title').textContent,
  date: row.querySelector('.entry-date').textContent,
  at: Date.parse(row.dataset.date),
}));
const topics = known.filter((topic) => entries.some((entry) => entry.topic === topic));

// The same small wobble for an entry every time, from -1 to 1.
function wobble(text) {
  let hash = 2166136261;
  for (const letter of text) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  hash ^= hash >>> 15;
  return ((hash >>> 0) % 2001) / 1000 - 1;
}

if (entries.length > 2) {
  const first = Math.min(...entries.map((entry) => entry.at));
  const last = Math.max(...entries.map((entry) => entry.at));
  const span = Math.max(last - first, DAY);
  const month = (time) => new Date(time).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).toLowerCase();

  const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lines.setAttribute('aria-hidden', 'true');
  const field = document.createElement('div');
  field.className = 'chart-field';
  field.setAttribute('aria-hidden', 'true');
  field.append(lines);

  const caption = document.createElement('p');
  caption.className = 'chart-caption';
  caption.setAttribute('aria-hidden', 'true');
  const reading = document.createElement('span');
  const [from, to] = [first, last].map((time) => Object.assign(document.createElement('span'), { textContent: month(time) }));
  caption.append(from, reading, to);

  const rowOf = (topic) => ((topics.indexOf(topic) + 0.5) / topics.length) * 100;

  function point(entry) {
    chart.classList.toggle('reading', Boolean(entry));
    for (const other of entries) {
      other.star.classList.toggle('on', other === entry);
      other.row.classList.toggle('on', other === entry);
    }
    for (const line of lines.children) line.classList.toggle('on', line.dataset.topic === entry?.topic);
    reading.textContent = entry ? `${entry.topic}: ${entry.title.toLowerCase()}` : '';
  }

  for (const entry of entries) {
    entry.x = 3 + ((entry.at - first) / span) * 94;
    entry.y = rowOf(entry.topic) + (wobble(entry.link.pathname) * 32) / topics.length;
    entry.star = Object.assign(document.createElement('a'), { className: 'star', href: entry.link.href, tabIndex: -1 });
    entry.star.style.left = `${entry.x}%`;
    entry.star.style.top = `${entry.y}%`;
    field.append(entry.star);
    for (const part of [entry.star, entry.row]) {
      part.addEventListener('pointerenter', () => point(entry));
      part.addEventListener('pointerleave', () => point(null));
    }
    entry.link.addEventListener('focus', () => point(entry));
    entry.link.addEventListener('blur', () => point(null));
  }

  for (const topic of topics) {
    const own = entries.filter((entry) => entry.topic === topic).sort((a, b) => a.at - b.at);
    own.slice(1).forEach((entry, i) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      const ends = { x1: own[i].x, y1: own[i].y, x2: entry.x, y2: entry.y };
      for (const [name, value] of Object.entries(ends)) line.setAttribute(name, `${value}%`);
      line.dataset.topic = topic;
      lines.append(line);
    });
  }

  chart.append(field, caption);
  chart.hidden = false;
}
