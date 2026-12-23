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
  unlock: r(15, 2, 13, 14, 'none', 'stroke-width="3.4"') + r(5, 13, 22, 16, '#8dff5e') + n(14.4, 18, 3.2, 6, '#1b1340'),
  crown: p('3,9 10,16 16,5 22,16 29,9 27,26 5,26', '#ffd23f') + n(7.5, 20.5, 17, 2.6, '#ffa81f') + n(14.6, 10.5, 2.8, 4, '#fff', 0.8),
  cookie: p(OCT, '#d9964a') + n(9, 9, 4, 4, '#5a3413') + n(18.5, 8, 3.4, 3.4, '#5a3413') + n(14, 16.5, 4, 4, '#5a3413') + n(21, 18.5, 3.4, 3.4, '#5a3413') + n(8, 19, 3, 3, '#5a3413'),
  loop: r(4, 4, 24, 24, '#4fc8ff') + r(10, 10, 12, 12, '#fff') + r(14, 14, 4, 4, '#2f8cf0'),
  target: p(OCT, '#fff') + p('12,7 20,7 25,12 25,20 20,25 12,25 7,20 7,12', '#ff4f6a') + r(13, 13, 6, 6, '#fff'),
  ice: r(5, 5, 22, 22, '#9fe8ff') + n(8, 8, 7, 4, '#fff', 0.85) + n(8, 13, 3, 5, '#fff', 0.6),
  flag: r(7, 4, 21, 16, '#fff') + n(8, 5, 5, 4.6, '#1b1340') + n(18, 5, 5, 4.6, '#1b1340') + n(13, 9.6, 5, 4.6, '#1b1340') + n(23, 9.6, 4, 4.6, '#1b1340') + n(8, 14.2, 5, 4.6, '#1b1340') + n(18, 14.2, 5, 4.6, '#1b1340') + r(4, 3, 3.4, 26, '#8a5a2b'),
  donut: p(OCT, '#ff7ab4') + r(12, 12, 8, 8, '#fff8ea') + n(8, 9, 3.6, 2, '#fff') + n(21, 10, 2, 3.6, '#ffd23f') + n(8.5, 20, 2, 3.6, '#6fd6ff') + n(19, 23, 3.6, 2, '#fff'),
  party: p('4,29 11,9 23,21', '#ff4f9a') + n(9, 17, 6, 2.6, '#ffd23f') + n(7.4, 22, 9, 2.6, '#fff') + r(17, 4, 4, 4, '#ffd23f') + r(24, 9, 4, 4, '#6fd6ff') + r(25, 20, 3.6, 3.6, '#8dff5e') + r(9, 2.5, 3.6, 3.6, '#b07aff'),
  jump: p('16,3 27,14 20,14 20,21 12,21 12,14 5,14', '#7be03a') + r(8, 24.5, 16, 4.5, '#ffd23f'),
  heart: p('16,28 4,16 4,9 9,4 14,4 16,7 18,4 23,4 28,9 28,16', '#ff4f9a') + n(8, 8, 4, 4, '#fff', 0.8),
  trick: r(13, 2.5, 6, 6, '#ffd9b0') + r(5, 10.5, 22, 4.6, '#ff4f6a') + r(13, 10.5, 6, 10, '#ff4f6a') + p('13,20.5 7,29 11.5,29 16,23.5 20.5,29 25,29 19,20.5', '#2f8cf0'),
  magnet: p('5,4 12,4 12,17 20,17 20,4 27,4 27,20 21,27 11,27 5,20', '#ff4f6a') + n(6.2, 5.2, 4.6, 4.6, '#fff') + n(21.2, 5.2, 4.6, 4.6, '#fff'),
  gi: p('6,5 13,5 16,9 19,5 26,5 29,14 23.5,15 23.5,28 8.5,28 8.5,15 3,14', '#fff') + r(8.5, 17.5, 15, 4, '#1b1340') + n(18, 19, 3, 6, '#1b1340'),
  wind: r(3, 6, 19, 4.4, '#9fe8ff') + r(10, 13.8, 19, 4.4, '#fff') + r(3, 21.6, 14, 4.4, '#9fe8ff'),
  yum: r(4, 4, 24, 24, '#ffd23f') + n(9, 10, 4, 4.4, '#1b1340') + n(19, 10, 4, 4.4, '#1b1340') + r(9, 17.5, 14, 6.5, '#ff4f6a') + n(13, 20.6, 6, 3, '#ff9fcf'),
  note: r(10, 4, 15, 4.6, '#b07aff') + r(10, 4, 4.4, 18, '#b07aff') + r(20.6, 4, 4.4, 15, '#b07aff') + r(4.5, 19.5, 10, 7.5, '#b07aff') + r(15, 16.5, 10, 7.5, '#b07aff'),
  timer: r(12.5, 1, 7, 4, '#ff4f6a') + p(OCT.replace(/(\d+),(\d+)/g, (m, a, b) => a + ',' + (+b + 1)), '#fff') + n(14.8, 9, 2.6, 9.5, '#1b1340') + n(14.8, 16, 7.5, 2.6, '#1b1340'),
  boom: p('16,2 20,10 29,7 24,15 30,22 21,21 18,30 14,22 4,26 9,17 2,11 12,11', '#ffd23f') + p('16,10 18.5,14 22.5,13.5 20,17 22.5,20.5 18.5,20 17,24 15,20 11,21.5 13,17.5 10,14 14,14', '#ff6a3c', 'stroke-width="1.4"'),
  cart: p('2,5 8,5 11,19 25,19 29,9 9.5,9', '#6fd6ff') + r(10, 22.5, 5.4, 5.4, '#1b1340') + r(20, 22.5, 5.4, 5.4, '#1b1340'),
  stick: r(5, 22, 22, 7, '#3d3180') + r(14, 11, 4, 11.5, '#b9c2d8') + r(11, 3, 10, 9, '#ff4f6a') + n(13, 5, 3, 3, '#fff', 0.8),
  egg: p('12,3 20,3 26,12 26,22 21,29 11,29 6,22 6,12', '#fff8ea') + n(11, 8, 4, 5, '#fff') + n(18, 18, 4.5, 4.5, '#ffd23f', 0.7),
  rocket: p('16,2 23,10 23,22 9,22 9,10', '#fff') + r(13, 11, 6, 6, '#6fd6ff') + p('9,15 3.5,24 9,24', '#ff4f6a') + p('23,15 28.5,24 23,24', '#ff4f6a') + p('12,22 20,22 16,30', '#ffd23f'),
  chili: p('8,8 14,6 24,14 27,24 22,27 12,22 7,14', '#ff3b30') + r(5.5, 3, 6.5, 5, '#3fae2a') + n(11, 10, 3, 5, '#fff', 0.5),
  shroom: p('3.5,16 8,7 14,4 18,4 24,7 28.5,16', '#ff4f6a') + r(11, 16, 10, 12, '#fff8ea') + n(10, 8.5, 4, 4, '#fff') + n(19, 8, 4, 4, '#fff'),
  berry: p('6,9 26,9 26,18 16,29 6,18', '#ff3b5c') + p('8,9 12,3.5 16,7 20,3.5 24,9', '#3fae2a') + n(11, 13.5, 2.4, 2.4, '#ffd23f') + n(18.5, 13.5, 2.4, 2.4, '#ffd23f') + n(14.8, 19, 2.4, 2.4, '#ffd23f'),
  shirt: p('6,5 12,5 16,8.5 20,5 26,5 30,12 25,15.5 24,13.5 24,28 8,28 8,13.5 7,15.5 2,12', '#ff4f6a') + n(11, 16, 10, 2.6, '#ffd23f'),
  horn: p('4,12 12,12 26,5 26,25 12,18 4,18', '#ffd23f') + r(8, 18, 5, 8.5, '#ff4f6a') + n(22, 9, 2.4, 12, '#fff', 0.6),
  pencil: p('21,3 29,11 12,28 4,28 4,20', '#ffd23f') + p('4,28 4,20 12,28', '#ffd9b0', 'stroke-width="1.6"') + p('21,3 29,11 26,14 18,6', '#ff7ab4', 'stroke-width="1.6"'),
  pin: p('16,30 6,15 6,8 11,3 21,3 26,8 26,15', '#ff4f6a') + r(12.6, 8, 6.8, 6.8, '#fff'),
  check: p('3,17 8.5,11.5 13.5,16.5 23.5,5 29,10.5 14,28', '#55c81a'),
  up: p('16,3 28,15 21,15 21,29 11,29 11,15 4,15', '#6fd6ff'),
  down: p('16,29 28,17 21,17 21,3 11,3 11,17 4,17', '#6fd6ff'),
  hand: r(8.5, 12, 15.5, 16, '#ffd9b0') + r(8.5, 6, 3.9, 9, '#ffd9b0') + r(12.4, 3.5, 3.9, 11.5, '#ffd9b0') + r(16.3, 3.5, 3.9, 11.5, '#ffd9b0') + r(20.2, 6, 3.9, 9, '#ffd9b0') + p('8.5,17 4,13.5 4,19 8.5,24', '#ffd9b0'),
  point: r(13, 2, 6.4, 15, '#ffd9b0') + p('7,13 25.5,13 25.5,24 21,29.5 11.5,29.5 7,24', '#ffd9b0') + n(14.6, 4, 3.2, 3, '#fff', 0.7) + n(19.4, 15, 1.6, 6, '#e0a878', 0.8) + n(22.6, 15.6, 1.6, 5.4, '#e0a878', 0.8),
  planet: p(OCT, '#ffb37a') + n(8, 9, 12, 3, '#ffd9b0', 0.9) + p('1,19 31,11 31,14.5 1,22.5', '#ffd23f'),
  no: p(OCT, '#fff') + p('7,10.5 10.5,7 25,21.5 21.5,25', '#ff4f6a'),
  gold: p('8,2 15,2 17,12 11.5,14', '#2f8cf0') + p('24,2 17,2 15,12 20.5,14', '#ff4f6a') + p('12,13 20,13 25,18 25,24 20,29 12,29 7,24 7,18', '#ffd23f') + n(14.6, 17, 2.8, 8.4, '#1b1340'),
  silver: p('8,2 15,2 17,12 11.5,14', '#2f8cf0') + p('24,2 17,2 15,12 20.5,14', '#ff4f6a') + p('12,13 20,13 25,18 25,24 20,29 12,29 7,24 7,18', '#d6dcec') + n(13, 17, 6, 2.4, '#1b1340') + n(16.6, 17, 2.4, 4.6, '#1b1340') + n(13, 20.6, 6, 2.4, '#1b1340') + n(13, 20.6, 2.4, 4.6, '#1b1340') + n(13, 23.6, 6, 2.2, '#1b1340'),
  bronze: p('8,2 15,2 17,12 11.5,14', '#2f8cf0') + p('24,2 17,2 15,12 20.5,14', '#ff4f6a') + p('12,13 20,13 25,18 25,24 20,29 12,29 7,24 7,18', '#ffb37a') + n(13, 17, 6, 2.4, '#1b1340') + n(16.6, 17, 2.4, 8.6, '#1b1340') + n(13, 20.4, 6, 2.2, '#1b1340') + n(13, 23.4, 6, 2.2, '#1b1340'),
  /* the hats, drawn like the ones Chad wears */
  hat_none: p(OCT, '#fff') + p('7,10.5 10.5,7 25,21.5 21.5,25', '#ff4f6a'),
  hat_party: p('16,4 25,27 7,27', '#ff4f9a') + n(12, 17, 8, 2.6, '#ffd23f') + n(10, 22, 12, 2.6, '#6fd6ff') + r(13, 1.5, 6, 5, '#ffd23f'),
  hat_chef: p('6,6 11,3 16,5 21,3 26,6 26,15 6,15', '#fff') + r(9, 15, 14, 12, '#fff') + n(12, 18, 2.4, 7, '#d6dcec') + n(17.6, 18, 2.4, 7, '#d6dcec'),
  hat_tophat: r(8, 4, 16, 19, '#3d3180') + r(8, 16, 16, 4.4, '#ff4f9a') + r(2.5, 22.5, 27, 5.5, '#2b2350') + n(10.5, 6.5, 2.6, 8, '#fff', 0.35),
  hat_cowboy: p('10,7 14,9 18,9 22,7 23,20 9,20', '#b5793a') + p('1.5,18 30.5,18 27,25.5 5,25.5', '#8a5a2b') + n(9.6, 16, 12.8, 2.6, '#ffd23f'),
  hat_cone: p('13,3 19,3 24,24 8,24', '#ff8a3c') + n(11.6, 10, 8.8, 3.2, '#fff') + n(10, 17, 12, 3.2, '#fff') + r(3.5, 24, 25, 5, '#ff8a3c'),
  hat_propeller: p('7,26 7,17 11,13 21,13 25,17 25,26', '#6fd6ff') + n(7.5, 21, 17, 3, '#ffd23f') + r(14.8, 7, 2.6, 6, '#1b1340') + r(4, 4, 24, 3.8, '#ff4f6a'),
  hat_viking: p('7,27 7,15 11,10 21,10 25,15 25,27', '#b9c2d8') + p('7,16 2,5 6.5,4 11,10.5', '#fff8ea') + p('25,16 30,5 25.5,4 21,10.5', '#fff8ea') + n(7.6, 19, 16.8, 3, '#8a93a8'),
  hat_flower: r(12, 2.5, 8, 9, '#fff') + r(12, 20.5, 8, 9, '#fff') + r(2.5, 12, 9, 8, '#fff') + r(20.5, 12, 9, 8, '#fff') + r(11, 11, 10, 10, '#ffd23f'),
  hat_halo: p('7,8 25,8 30,13.5 25,19 7,19 2,13.5', '#ffd23f') + r(9.5, 11.6, 13, 3.8, '#fff8ea') + n(6, 24, 4, 2.4, '#fff', 0.8) + n(22, 24, 4, 2.4, '#fff', 0.8),
  hat_crown: p('3,9 10,16 16,5 22,16 29,9 27,26 5,26', '#ffd23f') + n(7.5, 20.5, 17, 2.6, '#ffa81f') + r(14, 14.5, 4, 4, '#ff4f6a'),
};

const svg = (name) => `<svg class="ic ic-${name}" viewBox="0 0 32 32" aria-hidden="true">${ICON[name]}</svg>`;
export const ic = svg;

// Emoji the game prints in its text that have an icon of our own: swapped wherever they turn up.
const SWAP = { '\u{1FA99}': 'coin', '\u{1F511}': 'key', '\u{1F48E}': 'gem', '\u{1F39F}': 'token', '\u{1F525}': 'flame', '\u2B50': 'star', '\u{1F3C6}': 'coll', '\u{1F512}': 'lock',
  '\u{1F451}': 'crown', '\u{1F36A}': 'cookie', '\u{1F300}': 'loop', '\u{1F3AF}': 'target', '\u{1F9CA}': 'ice', '\u{1F3C1}': 'flag', '\u{1F369}': 'donut', '\u{1F389}': 'party', '\u{1F3C5}': 'records', '\u{1F513}': 'unlock',
  '\u{1F998}': 'jump', '\u{1F497}': 'heart', '\u{1F496}': 'heart', '\u2764': 'heart', '\u{1F938}': 'trick', '\u{1F9F2}': 'magnet', '\u{1F94B}': 'gi', '\u{1F4A8}': 'wind', '\u{1F60B}': 'yum', '\u{1F483}': 'note',
  '\u23F1': 'timer', '\u23F3': 'timer', '\u{1F4A5}': 'boom', '\u{1F6D2}': 'cart', '\u{1F579}': 'stick', '\u{1F95A}': 'egg', '\u{1F680}': 'rocket', '\u{1F336}': 'chili', '\u{1F344}': 'shroom', '\u{1F353}': 'berry', '\u{1F455}': 'shirt',
  '\u{1F4E3}': 'horn', '\u270F': 'pencil', '\u{1F4CD}': 'pin', '\u2714': 'check', '\u2705': 'check', '\u2B06': 'up', '\u2B07': 'down', '\u{1F932}': 'hand', '\u{1F446}': 'point', '\u{1FAF3}': 'hand', '\u{1FA90}': 'planet', '\u{1F6AB}': 'no',
  '\u{1F947}': 'gold', '\u{1F948}': 'silver', '\u{1F949}': 'bronze',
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
