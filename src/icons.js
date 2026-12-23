// The game's own icon set: blocky, flat-faced, dark outline, like Chad and the Clankers. No emoji on the menus.
// Every icon is drawn on a 32 x 32 grid from boxes and straight-edged shapes.
const S = 'stroke="#1b1340" stroke-width="2.4" stroke-linejoin="miter"';
const r = (x, y, w, h, f, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${extra} ${S}/>`;
const p = (pts, f, extra = '') => `<polygon points="${pts}" fill="${f}" ${extra} ${S}/>`;
const n = (x, y, w, h, f, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" opacity="${o}"/>`; /* a plate with no outline: shine and small details */
const OCT = '11,3 21,3 29,11 29,21 21,29 11,29 3,21 3,11';

export const ICON = {
  garden: r(5, 24, 22, 5, '#8a5a2b') + r(14.5, 12, 3, 12, '#3fae2a') + p('15,15 5,15 5,7 11,7 15,11', '#7be03a') + p('17,12 27,12 27,4 21,4 17,8', '#a6f03c'),
  games: p('3,10 29,10 29,24 24,24 21,20 11,20 8,24 3,24', '#6a5cf0') + n(7, 14, 6, 2.4, '#fff') + n(8.8, 12.2, 2.4, 6, '#fff') + r(20, 15, 3.4, 3.4, '#ff4f9a') + r(24.4, 12, 3.4, 3.4, '#ffd23f'),
  power: p('19,2 6,18 14,18 11,30 26,13 18,13', '#ffd23f') + n(15.5, 6.5, 2.4, 5, '#fff', 0.7),
  coll: r(3.5, 6, 6, 7, 'none') + r(22.5, 6, 6, 7, 'none') + p('8,3 24,3 24,13 20,18 12,18 8,13', '#ffd23f') + r(14, 18, 4, 5, '#ffb020') + r(8, 23, 16, 5.5, '#ffd23f') + n(11, 5.5, 3, 7, '#fff', 0.7),
  more: r(4, 4, 10, 10, '#6fd6ff') + r(18, 4, 10, 10, '#ffd23f') + r(4, 18, 10, 10, '#ff7ab4') + r(18, 18, 10, 10, '#c8ff4d'),
  daily: p('16,9 8,3 8,9', '#ffd23f') + p('16,9 24,3 24,9', '#ffd23f') + r(5, 14, 22, 15, '#ff4f9a') + r(3, 8, 26, 6.5, '#ff7ab4') + r(13.6, 8, 4.8, 21, '#ffd23f'),
  balls: p(OCT, '#6fe0ff') + n(8, 8, 6, 4.5, '#fff', 0.85) + n(8, 13.5, 3, 3, '#fff', 0.6) + n(18, 21, 7, 4, '#2f8cf0', 0.45),
  hats: r(8, 4, 16, 19, '#3d3180') + r(8, 16, 16, 4.4, '#ff4f9a') + r(2.5, 22.5, 27, 5.5, '#2b2350') + n(10.5, 6.5, 2.6, 8, '#fff', 0.35),
  album: r(5, 4, 22, 24, '#55c81a') + r(5, 4, 5.5, 24, '#2f8c14') + n(13, 9, 11, 3, '#fff') + n(13, 14.5, 11, 3, '#fff') + n(13, 20, 7, 3, '#fff', 0.8),
  cards: r(3, 7, 26, 18, '#fff') + r(20, 10, 6, 6, '#ff6a3c') + n(6, 11, 10, 2.4, '#1b1340') + n(6, 15.5, 10, 2.4, '#1b1340') + n(6, 20, 7, 2.4, '#1b1340'),
  star: p('16,2 20,11 30,11 22.5,18 25.5,29 16,22.5 6.5,29 9.5,18 2,11 12,11', '#ffd23f') + n(14.4, 8, 2.6, 5, '#fff', 0.75),
  map: p('3,7 11,4 21,7 29,4 29,25 21,28 11,25 3,28', '#b6f07a') + p('11,4 21,7 21,28 11,25', '#8fdc55') + r(13.5, 11, 5, 5, '#ff4f6a') + n(5.5, 15, 3.5, 2.4, '#2f8cf0') + n(23, 13, 3.5, 2.4, '#2f8cf0'),
  records: p('8,2 15,2 17,12 11.5,14', '#2f8cf0') + p('24,2 17,2 15,12 20.5,14', '#ff4f6a') + p('12,13 20,13 25,18 25,24 20,29 12,29 7,24 7,18', '#ffd23f') + n(15, 17, 2.8, 8.4, '#1b1340') + n(13, 18.4, 2.4, 2.4, '#1b1340'),
  story: r(4, 4, 24, 24, '#fff') + r(4, 4, 13, 12, '#6fd6ff') + r(17, 4, 11, 12, '#ffd23f') + r(4, 16, 24, 12, '#ff9fcf') + n(8, 20, 9, 2.4, '#1b1340') + n(8, 23.4, 6, 2.2, '#1b1340'),
  roam: p(OCT, '#3f9bff') + p('8,8 16,8 16,13 12,16 8,13', '#55c81a') + p('18,15 25,15 25,22 21,25 18,21', '#55c81a') + n(20, 6, 4, 2.6, '#fff', 0.7),
  settings: r(13, 2.5, 6, 6, '#b9c2d8') + r(13, 23.5, 6, 6, '#b9c2d8') + r(2.5, 13, 6, 6, '#b9c2d8') + r(23.5, 13, 6, 6, '#b9c2d8') + r(8, 8, 16, 16, '#d6dcec') + r(13, 13, 6, 6, '#1b1340'),
  coin: p(OCT, '#ffd23f') + n(13.4, 9, 5.2, 14, '#ffa81f') + n(8, 8, 3, 6, '#fff', 0.8),
  key: r(3, 9, 13, 14, '#ffd23f') + n(7.4, 13.6, 4.2, 4.8, '#1b1340') + r(16, 13.6, 13, 4.8, '#ffd23f') + r(21, 18.4, 3.2, 4.6, '#ffd23f') + r(25.8, 18.4, 3.2, 6, '#ffd23f'),
  flame: p('16,2 22,9 27,16 27,24 21,30 11,30 5,24 5,16 10,12 11,6', '#ff6a3c') + p('16,15 20.5,20 20.5,26 17.5,29 14.5,29 11.5,26 11.5,20', '#ffd23f', 'stroke-width="1.6"'),
  gem: p('9,5 23,5 29,13 16,29 3,13', '#6fe0ff') + p('9,5 16,13 23,5', '#b9f4ff', 'stroke-width="1.6"') + n(3.8, 12.2, 24.4, 1.8, '#1b1340'),
  token: p('3,8 29,8 29,13 26.5,13 26.5,19 29,19 29,24 3,24 3,19 5.5,19 5.5,13 3,13', '#ff4f9a') + p('16,10.5 17.8,14.2 21.5,14.2 18.6,16.8 19.8,21 16,18.6 12.2,21 13.4,16.8 10.5,14.2 14.2,14.2', '#ffd23f', 'stroke-width="1.4"'),
  pause: r(7, 5, 7, 22, '#1b1340') + r(18, 5, 7, 22, '#1b1340'),
  rec: p(OCT, '#ff4f6a') + n(9, 9, 5, 4, '#fff', 0.75),
  lock: r(9, 4, 14, 14, 'none', 'stroke-width="3.4"') + r(5, 13, 22, 16, '#ffd23f') + n(14.4, 18, 3.2, 6, '#1b1340'),
};

const svg = (name) => `<svg class="ic ic-${name}" viewBox="0 0 32 32" aria-hidden="true">${ICON[name]}</svg>`;
export const ic = svg;

// Emoji the game prints in its text that have an icon of our own: swapped wherever they turn up.
const SWAP = { '\u{1FA99}': 'coin', '\u{1F511}': 'key', '\u{1F48E}': 'gem', '\u{1F39F}': 'token', '\u{1F525}': 'flame', '\u2B50': 'star', '\u{1F3C6}': 'coll', '\u{1F512}': 'lock',
  '\u{1F381}': 'daily', '\u{1F331}': 'garden', '\u26A1': 'power', '\u{1F3AE}': 'games', '\u{1F30D}': 'roam', '\u{1F52E}': 'balls', '\u{1F3A9}': 'hats', '\u{1F4D6}': 'album', '\u23FA': 'rec', '\u23F8': 'pause' };
const RX = new RegExp('(' + Object.keys(SWAP).join('|') + ')\uFE0F?', 'u'), RXG = new RegExp(RX.source, 'gu');
const tpl = {};
function node(name) { if (!tpl[name]) { const t = document.createElement('template'); t.innerHTML = svg(name); tpl[name] = t.content.firstChild; } return tpl[name].cloneNode(true); }
function swapText(t) {
  const s = t.nodeValue; if (!s || !RX.test(s)) return;
  const par = t.parentNode; if (!par || par.nodeName === 'SCRIPT' || par.nodeName === 'STYLE' || par.nodeName === 'TEXTAREA' || par.nodeName === 'INPUT') return;
  const f = document.createDocumentFragment(); let last = 0; RXG.lastIndex = 0;
  for (let m; (m = RXG.exec(s));) { if (m.index > last) f.appendChild(document.createTextNode(s.slice(last, m.index))); f.appendChild(node(SWAP[m[1]])); last = m.index + m[0].length; }
  if (last < s.length) f.appendChild(document.createTextNode(s.slice(last)));
  par.replaceChild(f, t);
}
function sweep(root) {
  if (root.nodeType === 3) { swapText(root); return; }
  if (root.nodeType !== 1 || root.nodeName === 'svg' || root.nodeName === 'CANVAS') return;
  if (root.dataset && root.dataset.ic && ICON[root.dataset.ic] && !root.firstElementChild) root.innerHTML = svg(root.dataset.ic);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = []; for (let x; (x = w.nextNode());) if (RX.test(x.nodeValue)) list.push(x);
  list.forEach(swapText);
  if (root.querySelectorAll) root.querySelectorAll('[data-ic]').forEach((el) => { if (ICON[el.dataset.ic] && !el.firstElementChild) el.innerHTML = svg(el.dataset.ic); });
}

/** Put the icons in, and keep putting them in as the game writes new text. */
export function initIcons(root = document.getElementById('app')) {
  if (!root) return;
  sweep(root);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') swapText(m.target);
      else for (const x of m.addedNodes) sweep(x);
    }
  }).observe(root, { childList: true, subtree: true, characterData: true });
}
