// Papers live in publications.json, service activities in specials.json.
// A paper's "topic" picks its sticker color: quality, ml, fairness, human or other.
const TOPICS = {
  all: 'All papers',
  quality: 'Software quality',
  ml: 'ML-enabled systems',
  fairness: 'Fairness',
  human: 'Human factors',
  other: 'Other topics',
};
const $ = (s) => document.querySelector(s);

// Small DOM helper: text is always inserted as text, never as markup
function el(tag, props = {}, ...children) {
  const { data, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  Object.assign(node.dataset, data);
  node.append(...children);
  return node;
}

async function getJSON(url) {
  const resp = await fetch(url, { cache: 'no-store' });
  if (!resp.ok) throw new Error('HTTP ' + resp.status);
  return resp.json();
}

// ===== Papers =====
const topicOf = (p) => (p.topic in TOPICS ? p.topic : 'other');
const fileCode = (p) => (p.pdf || '').match(/([^/]+)\.pdf$/i)?.[1] || p.code || '';

// Same order as the CV: year, then journals before conferences, then newest number first
function sortKey(p) {
  const m = String(p.code || fileCode(p)).match(/([JC])(\d+)/i);
  return [Number(p.year) || 0, m?.[1].toUpperCase() === 'J' ? 1 : 0, m ? Number(m[2]) : -1];
}
function comparePapers(a, b) {
  const ka = sortKey(a), kb = sortKey(b);
  return kb[0] - ka[0] || kb[1] - ka[1] || kb[2] - ka[2];
}

function authorLine(authors) {
  const me = 'Giammaria Giordano';
  const parts = String(authors || '').replace(/\.$/, '').split(me);
  const line = el('p');
  parts.forEach((part, i) => {
    if (i) line.append(el('strong', { textContent: me }));
    line.append(part);
  });
  return line;
}

function paperItem(p) {
  const text = el('div', {},
    el('h4', { textContent: p.title }),
    authorLine(p.authors),
    el('p', { textContent: p.venue || '' }));
  if (p.best_paper) text.append(el('span', { className: 'award', textContent: 'Best Paper Award' }));
  const item = el('li', { className: 'paper', id: 'paper-' + fileCode(p), data: { topic: topicOf(p) } }, text);
  if (p.pdf) {
    const link = el('a', { href: p.pdf, textContent: 'PDF' });
    link.setAttribute('aria-label', 'PDF of ' + p.title);
    item.append(link);
  }
  return item;
}

async function loadPublications() {
  const list = $('#publications-list');
  try {
    const papers = (await getJSON('publications.json')).sort(comparePapers);
    const years = [...new Set(papers.map((p) => String(p.year)))];
    const count = (t) => (t === 'all' ? papers.length : papers.filter((p) => topicOf(p) === t).length);

    for (const [topic, label] of Object.entries(TOPICS)) {
      if (!count(topic)) continue;
      $('#topics').append(el('button', { type: 'button', data: { topic }, textContent: `${label} (${count(topic)})` }));
    }

    list.replaceChildren();
    for (const year of years) {
      const group = papers.filter((p) => String(p.year) === year);
      list.append(el('section', { className: 'year' },
        el('h3', { textContent: year }), el('ol', {}, ...group.map(paperItem))));

      const stickers = group.map((p) => {
        const s = el('a', { href: '#paper-' + fileCode(p), title: p.title, data: { topic: topicOf(p) } });
        s.setAttribute('aria-label', p.title);
        return s;
      });
      $('#wall').prepend(el('div', { className: 'face' },
        el('div', { className: 'stickers' }, ...stickers), el('h3', { textContent: year })));
    }

    const show = (topic) => {
      const match = (n) => topic === 'all' || n.dataset.topic === topic;
      $('#topics').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.topic === topic));
      $('#wall').querySelectorAll('a').forEach((a) => a.classList.toggle('off', !match(a)));
      list.querySelectorAll('.paper').forEach((p) => { p.hidden = !match(p); });
      list.querySelectorAll('.year').forEach((y) => { y.hidden = !y.querySelector('.paper:not([hidden])'); });
      const n = count(topic);
      $('#pub-status').textContent = topic === 'all' ? `${n} papers` : `${n} of ${papers.length} papers: ${TOPICS[topic]}`;
    };
    show('all');

    $('#topics').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) show(b.dataset.topic);
    });
    // A dimmed sticker points to a hidden paper: bring the full list back first
    $('#wall').addEventListener('click', (e) => {
      if (e.target.closest('a.off')) show('all');
    });
    document.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => {
      show(b.dataset.show);
      $('#publications').scrollIntoView();
    }));
  } catch (err) {
    list.replaceChildren(el('p', { textContent: 'The papers could not be loaded. Reload the page, or find them on Google Scholar.' }));
    console.error('Publications load error:', err);
  }
}

// ===== Service =====
async function loadService() {
  const host = $('#specials-list');
  try {
    const items = (await getJSON('specials.json')).sort((a, b) => Number(b.year) - Number(a.year));
    const column = (title, role) => el('div', {}, el('h3', { textContent: title }),
      el('ul', {}, ...items.filter((i) => i.role === role).map((i) => el('li', {},
        el('span', { textContent: i.year }),
        el('div', {},
          el('strong', {}, i.url ? el('a', { href: i.url, target: '_blank', rel: 'noopener noreferrer', textContent: i.title }) : i.title),
          el('span', { textContent: `${i.role_label || i.role}, ${i.venue}` }))))));
    host.replaceChildren(column('Events', 'organizer'), column('Journals', 'editor'));
  } catch (err) {
    host.replaceChildren(el('p', { textContent: 'The activities could not be loaded. Reload the page to try again.' }));
    console.error('Service load error:', err);
  }
}

// ===== Cube: three visible faces, 27 stickers =====
function setupCube() {
  const svg = $('#cube'), button = $('#solve');
  const colors = ['#ffffff', '#ee5a50', '#5b95f5'];
  const S = 50, H = S * 0.577; // isometric unit
  // Each face: origin, then the two directions its stickers run along
  const faces = [
    [[0, 0], [S, H], [-S, H]],
    [[-3 * S, 3 * H], [S, H], [0, 2 * H]],
    [[0, 6 * H], [S, -H], [0, 2 * H]],
  ];
  const path = (d, fill) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', fill);
    svg.append(p);
    return p;
  };
  const quad = ([o, u, v], a, b, size, pad) => {
    const at = (i, j) => [0, 1].map((k) => (o[k] + u[k] * i + v[k] * j).toFixed(1)).join(' ');
    const [a0, a1, b0, b1] = [a + pad, a + size - pad, b + pad, b + size - pad];
    return `M${at(a0, b0)}L${at(a1, b0)}L${at(a1, b1)}L${at(a0, b1)}Z`;
  };
  faces.forEach((f) => path(quad(f, 0, 0, 3, 0), '#172023'));
  const stickers = faces.flatMap((f, face) => Array.from({ length: 9 }, (_, i) => ({
    face, node: path(quad(f, i % 3, Math.floor(i / 3), 1, 0.07), colors[face]),
  })));
  const extra = ['#35b26f', '#f58f35', ...colors];
  const scramble = () => stickers.forEach((s, i) => s.node.setAttribute('fill', extra[(i * 7 + (i >> 2)) % extra.length]));
  scramble();

  let solved = false;
  button.addEventListener('click', () => {
    solved = !solved;
    button.textContent = solved ? 'Scramble it again' : 'Solve this one';
    if (!solved) return scramble();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    stickers.forEach((s, i) => setTimeout(() => {
      if (solved) s.node.setAttribute('fill', colors[s.face]);
    }, still ? 0 : i * 45));
  });
}

// ===== Email (kept out of the HTML to limit spam) =====
function setupEmail() {
  const email = atob('Z2lhbW1hcmlhLmdpb3JkYW5vQHVuaXBlZ2Fzby5pdA==');
  for (const id of ['#btn-contact', '#footer-contact']) {
    $(id).href = `mailto:${email}?subject=${encodeURIComponent('Hello Giammaria')}`;
  }
}

setupEmail();
setupCube();
loadPublications();
loadService();
