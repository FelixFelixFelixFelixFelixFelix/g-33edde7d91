// Static game data: flavours, foods, creature forms, hats, worlds and levels.
import { THINGS } from './things.js';

export const FLAVORS = {
  plain:  { name: 'Hearty', color: 0xf2b84b, css: '#f2b84b', icon: '🍔', power: 'BELLY FLOP',   blurb: 'Slams down with double weight' },
  spicy:  { name: 'Spicy',  color: 0xff4b2b, css: '#ff4b2b', icon: '🌶️', power: 'FIRE BELCH',   blurb: 'Explodes on command' },
  sweet:  { name: 'Sweet',  color: 0xff6fc3, css: '#ff6fc3', icon: '🍩', power: 'SUGAR RUSH',   blurb: 'Splits into three' },
  frosty: { name: 'Frosty', color: 0x4fc8ff, css: '#4fc8ff', icon: '🧊', power: 'BRAIN FREEZE', blurb: 'Freezes blocks so they shatter' },
  yuck:   { name: 'Yuck',   color: 0x7d8f2f, css: '#7d8f2f', icon: '🧦', power: 'BLEH',         blurb: 'Too queasy to do anything' },
};

// v = chonk gained (negative = lost)
export const FOODS = {
  bun:    { flavor: 'plain',  v: 1 },
  burger: { flavor: 'plain',  v: 3 },
  pepper: { flavor: 'spicy',  v: 1 },
  wing:   { flavor: 'spicy',  v: 3 },
  donut:  { flavor: 'sweet',  v: 1 },
  cake:   { flavor: 'sweet',  v: 3 },
  pop:    { flavor: 'frosty', v: 1 },
  sundae: { flavor: 'frosty', v: 3 },
  sock:   { flavor: 'yuck',   v: -2 },
};
export const SMALL = { plain: 'bun', spicy: 'pepper', sweet: 'donut', frosty: 'pop' };
export const BIG   = { plain: 'burger', spicy: 'wing', sweet: 'cake', frosty: 'sundae' };

// Creature forms. stage 1 -> 2 -> 3, branch chosen by the diet since the last evolution.
export const FORMS = {
  gobling:    { name: 'Gobling',    stage: 1, flavor: null,     body: 0x8fe03a, belly: 0xd9f79a, ear: 'point', extra: null,     scale: 1.0,  desc: 'Small, round, permanently hungry.' },
  chonkus:    { name: 'Chonkus',    stage: 2, flavor: 'plain',  body: 0xe0a24a, belly: 0xffe2a8, ear: 'round', extra: 'cheeks', scale: 1.08, desc: 'Raised on burgers. Lands like a sofa.' },
  scorchling: { name: 'Scorchling', stage: 2, flavor: 'spicy',  body: 0xff6a3a, belly: 0xffd27a, ear: 'horn',  extra: 'flame',  scale: 1.0,  desc: 'Breath like a bonfire. Bigger belches.' },
  fluffnug:   { name: 'Fluffnug',   stage: 2, flavor: 'sweet',  body: 0xff8ed1, belly: 0xfff0fa, ear: 'round', extra: 'fluff',  scale: 1.0,  desc: 'Ninety percent frosting by volume.' },
  brrbit:     { name: 'Brrbit',     stage: 2, flavor: 'frosty', body: 0x6fd6ff, belly: 0xe6fbff, ear: 'spike', extra: 'frost',  scale: 1.0,  desc: 'Never met a brain freeze it did not like.' },
  megachonk:  { name: 'Megachonk',  stage: 3, flavor: 'plain',  body: 0xb5722a, belly: 0xffd58a, ear: 'round', extra: 'cheeks', scale: 1.2,  desc: 'A geological event with feet.' },
  blazebelly: { name: 'Blazebelly', stage: 3, flavor: 'spicy',  body: 0xe0261c, belly: 0xffb347, ear: 'horn',  extra: 'flame',  scale: 1.1,  desc: 'Do not stand in front of it. Or behind.' },
  sprinklord: { name: 'Sprinklord', stage: 3, flavor: 'sweet',  body: 0xf74fb5, belly: 0xffffff, ear: 'round', extra: 'fluff',  scale: 1.1,  desc: 'Ruler of everything with sprinkles on.' },
  glacigulp:  { name: 'Glaciglug',  stage: 3, flavor: 'frosty', body: 0x2f9bff, belly: 0xd6f4ff, ear: 'spike', extra: 'frost',  scale: 1.1,  desc: 'Swallows winters whole.' },
  goldgob:    { name: 'Goldgob',    stage: 4, flavor: null,     body: 0xffc928, belly: 0xfff3a8, ear: 'point', extra: 'shine',  scale: 1.1,  desc: 'Found every Golden Snack. Legend.' },
};
export const FORM_ORDER = ['gobling', 'chonkus', 'scorchling', 'fluffnug', 'brrbit', 'megachonk', 'blazebelly', 'sprinklord', 'glacigulp', 'goldgob'];
export const STAGE2 = { plain: 'chonkus', spicy: 'scorchling', sweet: 'fluffnug', frosty: 'brrbit' };
export const STAGE3 = { plain: 'megachonk', spicy: 'blazebelly', sweet: 'sprinklord', frosty: 'glacigulp' };
export const EVOLVE_XP = { 1: 90, 2: 480 }; // growth needed to leave stage 1 / stage 2

export const HATS = [
  { id: 'none',      name: 'No hat',        cost: 0,    how: 'free' },
  { id: 'party',     name: 'Party Cone',    cost: 150,  how: 'shop' },
  { id: 'chef',      name: 'Chef Puff',     cost: 300,  how: 'shop' },
  { id: 'tophat',    name: 'Fancy Topper',  cost: 500,  how: 'shop' },
  { id: 'cowboy',    name: 'Yeehaw',        cost: 700,  how: 'shop' },
  { id: 'cone',      name: 'Road Cone',     cost: 900,  how: 'shop' },
  { id: 'propeller', name: 'Whirlybeanie',  cost: 1200, how: 'shop' },
  { id: 'viking',    name: 'Snack Raider',  cost: 1600, how: 'shop' },
  { id: 'flower',    name: 'Daisy',         cost: 0,    how: 'fridge' },
  { id: 'halo',      name: 'Good Boy Halo', cost: 0,    how: 'daily' },
  { id: 'crown',     name: 'Golden Crown',  cost: 0,    how: 'secret' },
];

// Balls: each has its own colour and one small power. City balls unlock by finishing that city's last level;
// gift balls unlock by claiming daily gifts (the count never resets, so a missed day costs nothing).
export const BALLS = [
  { id: 'glass',   name: 'Magic Ball',     color: 0x9ff5e6, perk: 'The classic',             power: {} },
  { id: 'sunset',  name: 'Sunset Ball',    color: 0xff8a3c, perk: 'Rolls 8% faster',         power: { speed: 1.08 },  city: 'Los Angeles' },
  { id: 'apple',   name: 'Big Apple Ball', color: 0xff4040, perk: 'Starts 12% bigger',       power: { start: 1.12 },  city: 'New York' },
  { id: 'neon',    name: 'Neon Ball',      color: 0xff5ce0, perk: 'Pulls gems in',           power: { magnet: true }, city: 'Tokyo' },
  { id: 'fiesta',  name: 'Fiesta Ball',    color: 0x4cd964, perk: 'Jumps 25% higher',        power: { jump: 1.25 },   city: 'Mexico City' },
  { id: 'jackpot', name: 'Jackpot Ball',   color: 0xffd23c, perk: '25% more coins',          power: { coins: 1.25 },  city: 'Las Vegas' },
  { id: 'wave',    name: 'Wave Ball',      color: 0x3cb8ff, perk: 'Falling never shrinks you', power: { noFall: true }, city: 'Honolulu' },
  { id: 'royal',   name: 'Royal Ball',     color: 0x8a5cff, perk: 'Bonus round +10 seconds', power: { bonus: 10 },    city: 'London' },
  { id: 'rose',    name: 'Rose Ball',      color: 0xff9ac0, perk: 'Grows 10% faster',        power: { grow: 1.1 },    city: 'Paris' },
  { id: 'sand',    name: 'Sand Ball',      color: 0xe0b060, perk: 'Squashes blockers on the first bump', power: { squash: true }, city: 'Cairo' },
  { id: 'lucky',   name: 'Lucky Ball',     color: 0x7dffb0, perk: '15% more coins, starts 8% bigger', power: { coins: 1.15, start: 1.08 }, gifts: 3 },
  { id: 'star',    name: 'Star Ball',      color: 0xfff27a, perk: 'Faster, and grows faster', power: { speed: 1.06, grow: 1.1 }, gifts: 10 },
  /* token balls are bought with tokens (earned with B, A and S ranks and Clanker race wins); cup balls are prizes for winning Clanker race cups */
  { id: 'bubble',  name: 'Bubblegum Ball', color: 0xff7ad1, perk: 'Starts 20% bigger',        power: { start: 1.2 }, tokens: 8 },
  { id: 'comet',   name: 'Comet Ball',     color: 0x6fe8ff, perk: '12% faster, jumps 15% higher', power: { speed: 1.12, jump: 1.15 }, tokens: 14 },
  { id: 'midas',   name: 'Midas Ball',     color: 0xffc21a, perk: '50% more coins',           power: { coins: 1.5 }, tokens: 22 },
  { id: 'galaxy',  name: 'Galaxy Ball',    color: 0x8a4dff, perk: 'Pulls gems in, faster, grows faster', power: { magnet: true, speed: 1.1, grow: 1.1 }, tokens: 32 },
  { id: 'clanker', name: 'Clanker Ball',   color: 0xb8c2d4, perk: 'Pulls gems in, 15% more coins', power: { magnet: true, coins: 1.15 }, cup: 1 },
  { id: 'trophy',  name: 'Trophy Ball',    color: 0xffe9a0, perk: 'Faster, bigger, more coins', power: { speed: 1.1, start: 1.12, coins: 1.2 }, cup: 3 },
  { id: 'cosmic',  name: 'Cosmic Ball',    color: 0x5a6cff, perk: 'Faster, bigger, higher',  power: { speed: 1.06, start: 1.1, jump: 1.15, grow: 1.08 }, city: 'The Universe' },
];

// Outfits: Chad's shirt, trousers, shoes and trim in new colours (his face and hair stay his own). They are won as the game goes on:
// by finishing a place, winning Clanker race cups, or bought with coins or tokens. dots = small squares on the shirt.
export const OUTFITS = [
  { id: 'classic', name: 'Classic Red',   shirt: 0xe8201c, pants: 0x1a1a1e, shoes: 0xe8201c, trim: 0xffd23c },
  { id: 'sunset',  name: 'Sunset Tee',    shirt: 0xff8a2a, pants: 0x4a2c1a, shoes: 0xfff2d8, trim: 0xffe45c, city: 'Los Angeles' },
  { id: 'mint',    name: 'Minty Fresh',   shirt: 0x58e0b0, pants: 0x1f2f5c, shoes: 0xffffff, trim: 0xffffff, coins: 600 },
  { id: 'roller',  name: 'High Roller',   shirt: 0x7a3cff, pants: 0x17131f, shoes: 0xffd23c, trim: 0xffd23c, city: 'Las Vegas' },
  { id: 'bubble',  name: 'Bubblegum',     shirt: 0xff7ac8, pants: 0x7b46d8, shoes: 0xff7ac8, trim: 0xffffff, dots: 0xffffff, coins: 900 },
  { id: 'beach',   name: 'Beach Day',     shirt: 0x2fc4e8, pants: 0xe8cf9a, shoes: 0xffffff, trim: 0xffe45c, dots: 0xfff27a, city: 'Honolulu' },
  { id: 'ninja',   name: 'Night Roller',  shirt: 0x3a3a48, pants: 0x121218, shoes: 0x3a3a48, trim: 0xff3e4e, coins: 1500 },
  { id: 'chic',    name: 'Very Chic',     shirt: 0x24357a, pants: 0xefe6d2, shoes: 0xe8201c, trim: 0xffffff, city: 'Paris' },
  { id: 'neon',    name: 'Neon Racer',    shirt: 0x9dff2e, pants: 0x15151c, shoes: 0xff3ed0, trim: 0xff3ed0, city: 'Tokyo' },
  { id: 'royal',   name: 'Royal Robes',   shirt: 0xb0162c, pants: 0x3a1a6e, shoes: 0xffd23c, trim: 0xffd23c, dots: 0xffd23c, city: 'London' },
  { id: 'clank',   name: 'Clanker Fan',   shirt: 0xaab4c6, pants: 0x48506a, shoes: 0x4fe8ff, trim: 0x4fe8ff, cup: 2 },
  { id: 'astro',   name: 'Astro Suit',    shirt: 0xf4f4f8, pants: 0xdcdce6, shoes: 0xff7a1a, trim: 0xff7a1a, city: 'Space' },
  { id: 'jungle',  name: 'Jungle Scout',  shirt: 0x5c9a3a, pants: 0x6a4a2a, shoes: 0x3a2a1a, trim: 0xf2e2a0, tokens: 6 },
  { id: 'champ',   name: 'Gold Champion', shirt: 0xffc21a, pants: 0xffffff, shoes: 0xffc21a, trim: 0xffffff, tokens: 18 },
  { id: 'cosmic',  name: 'Cosmic Kid',    shirt: 0x2a1f6e, pants: 0x100c2c, shoes: 0x6fe8ff, trim: 0x6fe8ff, dots: 0xfff27a, city: 'The Universe' },
];

export const DAILY = [
  { coins: 100 }, { coins: 150 }, { keys: 1 }, { coins: 250 }, { coins: 350 }, { keys: 2 }, { coins: 500, hat: 'halo' },
];

export const WORLDS = [
  { id: 0, name: 'Kyoto',          sky: [0x6cc4ff, 0xffe1f0], fog: 0xf3e6f5, track: [0x6b7280, 0x737b89], edge: 0xf4f1ea, walk: 0xe8dccb, ground2: 0x8fd16a, line: 0xfff3b0, cloud: 0xffffff, decor: ['block', 'sakura', 'sakura', 'pine', 'block'] },
  { id: 1, name: 'Hong Kong',      sky: [0x2a1b5e, 0xff7eb6], fog: 0x6a3f8f, track: [0x3d3f52, 0x44475c], edge: 0xff4fd8, walk: 0x8d8aa6, ground2: 0x4c4a6b, line: 0x5ff6ff, cloud: 0xc9a7ff, decor: ['neon', 'block', 'neon', 'block'] },
  { id: 2, name: 'Cape Town',      sky: [0x3fa3ff, 0xffd7a1], fog: 0xffe3c4, track: [0x6e6a66, 0x77736e], edge: 0xffffff, walk: 0xf1e3c6, ground2: 0x6cc7a0, line: 0xffffff, cloud: 0xffffff, decor: ['block', 'pine', 'hill', 'block', 'sakura'] },
  // World Tour: one look per city, then space
  { id: 3, name: 'Los Angeles', sky: [0x4fb6ff, 0xffc98a], fog: 0xffe0c0, track: [0x6b7280, 0x737b89], edge: 0xffd23f, walk: 0xe8dccb, ground2: 0xd8c58a, line: 0xffffff, cloud: 0xffffff, decor: ['pine', 'block', 'cottage', 'block'] },
  { id: 4, name: 'New York', sky: [0x3f8fe0, 0xcfe6ff], fog: 0xdfeaf5, track: [0x6b7280, 0x737b89], edge: 0xffd23f, walk: 0xe8dccb, ground2: 0x7f8a99, line: 0xffe66b, cloud: 0xffffff, decor: ['skyscraper', 'block', 'skyscraper', 'neon'] },
  { id: 5, name: 'Toronto', sky: [0x7cc4ff, 0xf4fbff], fog: 0xeef6ff, track: [0x6b7280, 0x737b89], edge: 0xff4040, walk: 0xe8dccb, ground2: 0x9fd4a0, line: 0xffffff, cloud: 0xffffff, decor: ['pine', 'skyscraper', 'pine', 'block'] },
  { id: 6, name: 'Mexico City', sky: [0x35a7ff, 0xffd36b], fog: 0xffe6b0, track: [0x6b7280, 0x737b89], edge: 0x2fbf71, walk: 0xe8dccb, ground2: 0xd9a55a, line: 0xff5c8a, cloud: 0xffffff, decor: ['block', 'cottage', 'block', 'pine'] },
  { id: 7, name: 'Rio', sky: [0x1fa2ff, 0xa6ffd8], fog: 0xd8fff0, track: [0x6b7280, 0x737b89], edge: 0xffdf2e, walk: 0xe8dccb, ground2: 0x35b86b, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'pine', 'block', 'hill'] },
  { id: 8, name: 'London', sky: [0x8aa4c2, 0xdfe6ee], fog: 0xd5dde6, track: [0x6b7280, 0x737b89], edge: 0xd12f2f, walk: 0xe8dccb, ground2: 0x6f9a6a, line: 0xffffff, cloud: 0xffffff, decor: ['block', 'cottage', 'block', 'skyscraper'] },
  { id: 9, name: 'Paris', sky: [0x7fb7ff, 0xffd9e8], fog: 0xf6e3ee, track: [0x6b7280, 0x737b89], edge: 0x2f5fd1, walk: 0xe8dccb, ground2: 0x9ccf8a, line: 0xfff3b0, cloud: 0xffffff, decor: ['block', 'sakura', 'block', 'cottage'] },
  { id: 10, name: 'Cairo', sky: [0x58b4ff, 0xffe2a0], fog: 0xffe9c0, track: [0x6b7280, 0x737b89], edge: 0xe0a030, walk: 0xe8dccb, ground2: 0xe3c27a, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'block', 'hill', 'cottage'] },
  { id: 11, name: 'Tokyo', sky: [0x2a1b5e, 0xff7eb6], fog: 0x6a3f8f, track: [0x2c2f45, 0x34374f], edge: 0xff4fd8, walk: 0x8d8aa6, ground2: 0x4c4a6b, line: 0x5ff6ff, cloud: 0xffffff, decor: ['neon', 'sakura', 'neon', 'block'] },
  { id: 12, name: 'Beijing', sky: [0x6fb8ff, 0xffc7a8], fog: 0xffe0d0, track: [0x6b7280, 0x737b89], edge: 0xe03a2f, walk: 0xe8dccb, ground2: 0x9bc27a, line: 0xffd23f, cloud: 0xffffff, decor: ['cottage', 'block', 'hill', 'pine'] },
  { id: 13, name: 'Sydney', sky: [0x2aa8ff, 0xc8f4ff], fog: 0xe0f8ff, track: [0x6b7280, 0x737b89], edge: 0xffffff, walk: 0xe8dccb, ground2: 0x6cc7a0, line: 0xffffff, cloud: 0xffffff, decor: ['pine', 'block', 'hill', 'skyscraper'] },
  { id: 14, name: 'Dubai', sky: [0x49b0ff, 0xffe7b8], fog: 0xfff0d0, track: [0x6b7280, 0x737b89], edge: 0x30d0c0, walk: 0xe8dccb, ground2: 0xe6cf90, line: 0xffffff, cloud: 0xffffff, decor: ['skyscraper', 'skyscraper', 'block', 'hill'] },
  { id: 15, name: 'Space', sky: [0x05051a, 0x1b1450], fog: 0x0c0a2a, track: [0x2c2f45, 0x34374f], edge: 0x5ff6ff, walk: 0x8d8aa6, ground2: 0x1a1a3a, line: 0x9ff5e6, cloud: 0xffffff, decor: ['neon', 'hill', 'neon', 'hill'] },
  { id: 16, name: 'The Galaxy', sky: [0x0a0220, 0x5a1a8a], fog: 0x220a44, track: [0x2c2f45, 0x34374f], edge: 0xff5ce0, walk: 0x8d8aa6, ground2: 0x241040, line: 0xffe45c, cloud: 0xffffff, decor: ['neon', 'hill', 'skyscraper', 'neon'] },
  { id: 17, name: 'The Universe', sky: [0x000008, 0x3a0a5a], fog: 0x10052a, track: [0x2c2f45, 0x34374f], edge: 0xffd23f, walk: 0x8d8aa6, ground2: 0x12082a, line: 0xffffff, cloud: 0xffffff, decor: ['neon', 'neon', 'hill', 'skyscraper'] },
  { id: 0, name: 'Las Vegas', sky: [0x1a1040, 0xff8a3c], fog: 0x5a2a5a, track: [0x2c2f45, 0x34374f], edge: 0xffd23f, walk: 0x8d8aa6, ground2: 0x4a3a5a, line: 0xff5ce0, cloud: 0xffffff, decor: ['neon', 'skyscraper', 'neon', 'block'] },
  { id: 18, name: 'Miami', sky: [0x33b5ff, 0xffb3d9], fog: 0xffe3f0, track: [0x6b7280, 0x737b89], edge: 0xff5fb0, walk: 0xf2e6d2, ground2: 0x6fd08c, line: 0xffffff, cloud: 0xffffff, decor: ['palm', 'block', 'palm', 'block'] },
  { id: 19, name: 'Nairobi', sky: [0x5fb8ff, 0xffd98a], fog: 0xffe8b8, track: [0x6b7280, 0x737b89], edge: 0xd9a441, walk: 0xe0c898, ground2: 0xd8b860, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'pine', 'cottage', 'hill'] },
  { id: 20, name: 'Manaus', sky: [0x2aa8e0, 0xb8f0c8], fog: 0xd0f5dc, track: [0x6b7280, 0x737b89], edge: 0x2e8b57, walk: 0xd8cfa8, ground2: 0x2f9e4f, line: 0xffffff, cloud: 0xffffff, decor: ['palm', 'palm', 'hill', 'palm'] },
  { id: 0, name: 'Mercury', sky: [0x1a0a05, 0xff8a2a], fog: 0x5a2a10, track: [0x2c2f45, 0x34374f], edge: 0xffb04a, walk: 0x8d8aa6, ground2: 0x8a7a6a, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'neon', 'hill', 'neon'] },
  { id: 0, name: 'Venus', sky: [0xc86a1a, 0xffe08a], fog: 0xffc060, track: [0x2c2f45, 0x34374f], edge: 0xffe08a, walk: 0x8d8aa6, ground2: 0xd8a040, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'neon', 'hill', 'neon'] },
  { id: 0, name: 'Mars', sky: [0x8a3a1a, 0xffb48a], fog: 0xe89868, track: [0x2c2f45, 0x34374f], edge: 0xff7a4a, walk: 0x8d8aa6, ground2: 0xc8643a, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'neon', 'hill', 'neon'] },
  { id: 0, name: 'Jupiter', sky: [0x6a3a1a, 0xffd8a8], fog: 0xe8c090, track: [0x2c2f45, 0x34374f], edge: 0xff9a5a, walk: 0x8d8aa6, ground2: 0xd8a870, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'neon', 'hill', 'neon'] },
  { id: 0, name: 'Saturn', sky: [0x3a2a1a, 0xffe8b0], fog: 0xf0dca0, track: [0x2c2f45, 0x34374f], edge: 0xffe45c, walk: 0x8d8aa6, ground2: 0xe0c070, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'neon', 'hill', 'neon'] },
  { id: 0, name: 'Uranus', sky: [0x0a3a4a, 0x9ff5e6], fog: 0xa0e8e0, track: [0x2c2f45, 0x34374f], edge: 0x5ff6ff, walk: 0x8d8aa6, ground2: 0x70c8c8, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'neon', 'hill', 'neon'] },
  { id: 0, name: 'Neptune', sky: [0x05103a, 0x4a7aff], fog: 0x3050c0, track: [0x2c2f45, 0x34374f], edge: 0x5c9cff, walk: 0x8d8aa6, ground2: 0x2a4ab0, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'neon', 'hill', 'neon'] },
  { id: 0, name: 'San Francisco', sky: [0x6fb8ff, 0xffd9c0], fog: 0xf0e6e0, track: [0x6b7280, 0x737b89], edge: 0xe0452f, walk: 0xe8dccb, ground2: 0x8fc48a, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'cottage', 'block', 'hill'] },
  { id: 0, name: 'Honolulu', sky: [0x18b0ff, 0x9fffe0], fog: 0xd0fff4, track: [0x6b7280, 0x737b89], edge: 0xff7ab0, walk: 0xe8dccb, ground2: 0x2fbf71, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'pine', 'cottage', 'hill'] },
  { id: 0, name: 'Vancouver', sky: [0x6aa8d8, 0xe8f4ff], fog: 0xe0ecf5, track: [0x6b7280, 0x737b89], edge: 0x2f9f6f, walk: 0xe8dccb, ground2: 0x3f8f5f, line: 0xffffff, cloud: 0xffffff, decor: ['pine', 'pine', 'skyscraper', 'hill'] },
  { id: 0, name: 'Santiago', sky: [0x4fa8ff, 0xffe0c8], fog: 0xf5e8e0, track: [0x6b7280, 0x737b89], edge: 0xd12f2f, walk: 0xe8dccb, ground2: 0xb8a070, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'block', 'hill', 'cottage'] },
  { id: 0, name: 'Jerusalem', sky: [0x5ab8ff, 0xffe9b8], fog: 0xfff0d0, track: [0x6b7280, 0x737b89], edge: 0xe0b040, walk: 0xe8dccb, ground2: 0xdcc890, line: 0xffffff, cloud: 0xffffff, decor: ['cottage', 'hill', 'block', 'pine'] },
  { id: 0, name: 'Seoul', sky: [0x3a2a7e, 0xff9ec0], fog: 0x7a4f9f, track: [0x2c2f45, 0x34374f], edge: 0x5ff6ff, walk: 0x8d8aa6, ground2: 0x54527a, line: 0xff5ce0, cloud: 0xffffff, decor: ['neon', 'block', 'skyscraper', 'sakura'] },
  { id: 0, name: 'Amsterdam', sky: [0x7fc0ff, 0xfff0d8], fog: 0xf0f0e8, track: [0x6b7280, 0x737b89], edge: 0xff7a1f, walk: 0xe8dccb, ground2: 0x7fc47a, line: 0xffffff, cloud: 0xffffff, decor: ['cottage', 'cottage', 'block', 'pine'] },
  { id: 0, name: 'Berlin', sky: [0x8ab0d0, 0xe8eef4], fog: 0xdde4ea, track: [0x6b7280, 0x737b89], edge: 0xffd23f, walk: 0xe8dccb, ground2: 0x7a9a72, line: 0xffffff, cloud: 0xffffff, decor: ['block', 'block', 'skyscraper', 'pine'] },
  { id: 0, name: 'Edinburgh', sky: [0x7f98b8, 0xdfe8f0], fog: 0xd0dae4, track: [0x6b7280, 0x737b89], edge: 0x3f6fd1, walk: 0xe8dccb, ground2: 0x4f9a5a, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'cottage', 'pine', 'hill'] },
  { id: 0, name: 'Dublin', sky: [0x80b8e0, 0xe8fff0], fog: 0xdcf5e4, track: [0x6b7280, 0x737b89], edge: 0x2fbf4f, walk: 0xe8dccb, ground2: 0x3fae4f, line: 0xffd23f, cloud: 0xffffff, decor: ['cottage', 'pine', 'cottage', 'block'] },
  { id: 0, name: 'Moscow', sky: [0x6aa8e8, 0xf4e8ff], fog: 0xe8e4f0, track: [0x6b7280, 0x737b89], edge: 0xd8302f, walk: 0xd8d4cc, ground2: 0x9ec27a, line: 0xffffff, cloud: 0xffffff, decor: ['haussmann', 'dome', 'block', 'stonehouse'] },
  { id: 0, name: 'Rome', sky: [0x5aa8f0, 0xffe2b8], fog: 0xf5e2c8, track: [0x6b7280, 0x737b89], edge: 0xd1452f, walk: 0xe8dccb, ground2: 0xc8b070, line: 0xffffff, cloud: 0xffffff, decor: ['stonehouse', 'pine', 'dome', 'haussmann', 'stonehouse', 'pine'] },
  { id: 0, name: 'Athens', sky: [0x4aa8ff, 0xfff0d0], fog: 0xf5ecd8, track: [0x6b7280, 0x737b89], edge: 0x2f6fd1, walk: 0xe8dccb, ground2: 0xd8c890, line: 0xffffff, cloud: 0xffffff, decor: ['stonehouse', 'palm', 'stonehouse', 'hill', 'dome', 'pine'] },
  { id: 0, name: 'Barcelona', sky: [0x3fa3ff, 0xffd7a1], fog: 0xffe3c4, track: [0x6b7280, 0x737b89], edge: 0xffc83a, walk: 0xe8dccb, ground2: 0x6cc7a0, line: 0xffffff, cloud: 0xffffff, decor: ['haussmann', 'palm', 'artdeco', 'haussmann', 'palm', 'block'] },
  { id: 0, name: 'Istanbul', sky: [0x4f9ae0, 0xffd8b0], fog: 0xf0dcc8, track: [0x6b7280, 0x737b89], edge: 0xd12f4f, walk: 0xe8dccb, ground2: 0xb8a880, line: 0xffffff, cloud: 0xffffff, decor: ['minaret', 'dome', 'stonehouse', 'minaret', 'dome', 'palm'] },
  { id: 0, name: 'Petra', sky: [0x5ab0f0, 0xffc8a0], fog: 0xf0c0a0, track: [0x6b7280, 0x737b89], edge: 0xd86a4a, walk: 0xe8dccb, ground2: 0xd89a70, line: 0xffffff, cloud: 0xffffff, decor: ['cactus', 'hill', 'stonehouse', 'hill', 'palm'] },
  { id: 0, name: 'Agra', sky: [0x6ab8f0, 0xffd8c0], fog: 0xf5e0d8, track: [0x6b7280, 0x737b89], edge: 0xff7a2a, walk: 0xe8dccb, ground2: 0x8fc070, line: 0xffffff, cloud: 0xffffff, decor: ['dome', 'palm', 'stonehouse', 'minaret', 'dome', 'palm'] },
  { id: 0, name: 'Siem Reap', sky: [0x3aa8e0, 0xc8f0c8], fog: 0xd8f0dc, track: [0x6b7280, 0x737b89], edge: 0x2e8b57, walk: 0xe8dccb, ground2: 0x3fa050, line: 0xffffff, cloud: 0xffffff, decor: ['jungletree', 'palm', 'stilthouse', 'fern', 'jungletree', 'pagoda'] },
  { id: 0, name: 'Cusco', sky: [0x4fa8ff, 0xe0f0ff], fog: 0xe4ecf0, track: [0x6b7280, 0x737b89], edge: 0xd12f2f, walk: 0xe8dccb, ground2: 0x7aa860, line: 0xffffff, cloud: 0xffffff, decor: ['adobe', 'hill', 'adobe', 'hill', 'pine', 'stonehouse'] },
  { id: 0, name: 'Yucatán', sky: [0x3fb0ff, 0xfff0b0], fog: 0xf0f0c8, track: [0x6b7280, 0x737b89], edge: 0x2fbf71, walk: 0xe8dccb, ground2: 0x5aa850, line: 0xffffff, cloud: 0xffffff, decor: ['jungletree', 'adobe', 'palm', 'fern', 'adobe', 'cactus'] },
  { id: 0, name: 'Stonehenge', sky: [0x8ab8e0, 0xe8f4e8], fog: 0xdcecdc, track: [0x6b7280, 0x737b89], edge: 0x4f9a5a, walk: 0xe8dccb, ground2: 0x5aa850, line: 0xffffff, cloud: 0xffffff, decor: ['cottage', 'pine', 'hill', 'pub', 'cottage', 'hill'] },
  { id: 0, name: 'Grand Canyon', sky: [0x4aa8ff, 0xffd0a0], fog: 0xf0c8a0, track: [0x6b7280, 0x737b89], edge: 0xd8643a, walk: 0xe8dccb, ground2: 0xc8784a, line: 0xffffff, cloud: 0xffffff, decor: ['cactus', 'hill', 'cactus', 'hill', 'adobe'] },
  { id: 0, name: 'Niagara Falls', sky: [0x6aa8d8, 0xe8f4ff], fog: 0xe0ecf5, track: [0x6b7280, 0x737b89], edge: 0x2f9f6f, walk: 0xe8dccb, ground2: 0x3f8f5f, line: 0xffffff, cloud: 0xffffff, decor: ['pine', 'cabin', 'maple', 'pine', 'cottage', 'maple'] },
  { id: 0, name: 'Mount Fuji', sky: [0x8ac8ff, 0xffe0f0], fog: 0xf5e8f0, track: [0x6b7280, 0x737b89], edge: 0xff6fa8, walk: 0xe8dccb, ground2: 0x8fd16a, line: 0xffffff, cloud: 0xffffff, decor: ['sakura', 'pagoda', 'sakura', 'hill', 'chinahouse', 'sakura'] },
  { id: 0, name: 'Mount Everest', sky: [0x3a8ae0, 0xe8f4ff], fog: 0xe4eef8, track: [0x6b7280, 0x737b89], edge: 0xff3e4e, walk: 0xe8dccb, ground2: 0xd8dce4, line: 0xffffff, cloud: 0xffffff, decor: ['hill', 'cabin', 'pine', 'hill', 'stonehouse', 'hill'] },
  { id: 0, name: 'Victoria Falls', sky: [0x5fb8ff, 0xffd98a], fog: 0xffe8b8, track: [0x6b7280, 0x737b89], edge: 0xd9a441, walk: 0xe8dccb, ground2: 0x6aa850, line: 0xffffff, cloud: 0xffffff, decor: ['acacia', 'hut', 'baobab', 'acacia', 'jungletree', 'hut'] },
  { id: 0, name: 'Great Barrier Reef', sky: [0x18b0ff, 0x9fffe0], fog: 0xd0fff4, track: [0x6b7280, 0x737b89], edge: 0xff7ab0, walk: 0xe8dccb, ground2: 0xe6d1a2, line: 0xffffff, cloud: 0xffffff, decor: ['palm', 'tikihut', 'palm', 'hill', 'palm'] },
];

// Chunk vocabulary for the city (see city-level.js):
//   zone:T      a district for an orb of tier T (0 pocket things ... 6 skyline); the street widens to fit
//   crowd:id    a street full of one kind of thing     traffic:T  things crossing back and forth
//   hill        steep downhill with a zoom pad          ramp       jump a canal
//   turn:L/R, sbend, steps, waves, key, magnet, boost, hint:TEXT
//   landmark:id the giant thing at the end. Glug it for the third star.
// start = orb radius at the start; goal = orb diameter (m) for the second star.
const L = (world, name, chunks, opts = {}) => ({ world, name, chunks, ...opts });
export const LEVELS = [
  // World 1 — Blossom Hills
  L(0, 'First Roll',      ['hint:ROLL OVER LITTLE THINGS!', 'zone:0', 'hint:GROW BIG. GLUG BIGGER!', 'zone:0', 'zone:1', 'landmark:beachball'], { goal: 2.8, launchGap: 0 }),
  L(0, 'Cat Street',      ['zone:0', 'turn:L', 'zone:1', 'hint:CATS RUN AWAY. CHASE!', 'crowd:cat', 'zone:1', 'turn:R', 'landmark:dog'], { goal: 4 }),
  L(0, 'Down the Hill',   ['zone:0', 'zone:1', 'hint:DOWNHILL!', 'hill', 'zone:1', 'spiral:L', 'zone:1', 'ramp', 'zone:2', 'landmark:vending'], { goal: 5.5 }),
  L(0, 'Market Day',      ['zone:0', 'zone:1', 'sbend', 'zone:2', 'hint:PEOPLE TOO!', 'crowd:person', 'key', 'zone:2', 'landmark:kiosk'], { goal: 9 }),
  L(0, 'Blossom Park',    ['zone:1', 'zone:2', 'turn:L', 'zone:2', 'spiral:R', 'zone:2', 'ramp', 'zone:3', 'crowd:sakura', 'key', 'zone:3', 'landmark:elephant'], { goal: 18, start: 0.7 }),
  // World 2 — Neon Downtown
  L(1, 'Rush Hour',       ['zone:1', 'zone:2', 'hint:TRAFFIC!', 'traffic:2', 'zone:2', 'zone:3', 'traffic:3', 'landmark:bus'], { goal: 14, start: 0.6 }),
  L(1, 'Neon Nights',     ['zone:1', 'zone:2', 'turn:R', 'zone:3', 'crowd:taxi', 'hill', 'zone:3', 'spiral:L', 'zone:3', 'key', 'zone:4', 'landmark:house'], { goal: 30, start: 0.6 }),
  L(1, 'Big Parade',      ['zone:2', 'crowd:person', 'zone:2', 'crowd:mascot', 'zone:3', 'sbend', 'zone:3', 'ramp', 'zone:4', 'landmark:shop'], { goal: 25, start: 0.8 }),
  L(1, 'Downhill Dash',   ['zone:2', 'hill', 'zone:3', 'traffic:3', 'turn:L', 'zone:4', 'hill', 'key', 'zone:4', 'landmark:shrine'], { goal: 40, start: 0.9 }),
  // the long one: a tiny village, then town, then the city, then downtown's skyscrapers and a sky road over them
  L(2, 'Village to Skyline', ['hint:A SLEEPY LITTLE VILLAGE...', 'zone:0', 'turn:L', 'zone:1', 'crowd:cat', 'zone:1', 'spiral:R', 'zone:2', 'hint:WELCOME TO TOWN!', 'crowd:person', 'zone:2', 'sbend', 'zone:3', 'hint:THE BIG CITY!', 'zone:3', 'turn:R', 'zone:4', 'crowd:house', 'zone:4', 'hint:DOWNTOWN!', 'zone:5', 'skyway', 'zone:5', 'turn:L', 'zone:6', 'landmark:tower'], { goal: 100, start: 0.4, town: true }),
  // World 3
  L(2, 'Harbor Run',      ['zone:3', 'ramp', 'zone:3', 'zone:4', 'crowd:whale', 'zone:4', 'landmark:lighthouse'], { goal: 50, start: 1.6 }),
  L(2, 'Lighthouse Hill', ['zone:3', 'hill', 'zone:4', 'turn:L', 'zone:4', 'traffic:4', 'zone:5', 'key', 'landmark:ship'], { goal: 70, start: 1.8 }),
  L(2, 'Big Wheel',       ['zone:3', 'zone:4', 'sbend', 'zone:4', 'ramp', 'zone:5', 'crowd:apartment', 'zone:5', 'landmark:ferris'], { goal: 90, start: 2 }),
  L(2, 'Skyline',         ['zone:4', 'hill', 'zone:4', 'zone:5', 'turn:R', 'zone:5', 'traffic:5', 'zone:6', 'key', 'landmark:stadium'], { goal: 160, start: 2.6 }),
  // More Chad: five extra courses before the big finish
  L(0, 'Duck Pond Dash',   ['zone:0', 'crowd:duck', 'zone:1', 'sbend', 'zone:1', 'ramp', 'zone:2', 'crowd:cat', 'key', 'zone:2', 'landmark:cow'], { goal: 8 }),
  L(1, 'Taxi Tango',       ['zone:2', 'traffic:2', 'turn:L', 'zone:2', 'crowd:taxi', 'zone:3', 'spiral:R', 'zone:3', 'traffic:3', 'key', 'zone:4', 'landmark:apartment'], { goal: 40, start: 0.8 }),
  L(1, 'Mascot Mayhem',    ['zone:1', 'crowd:mascot', 'zone:2', 'hill', 'zone:3', 'crowd:mascot', 'ramp', 'zone:3', 'sbend', 'zone:4', 'landmark:castle'], { goal: 45, start: 0.6 }),
  L(2, 'Whale Watch',      ['zone:3', 'crowd:whale', 'zone:4', 'spiral:L', 'zone:4', 'hill', 'zone:5', 'crowd:ship', 'key', 'zone:5', 'landmark:lighthouse'], { goal: 140, start: 1.8 }),
  L(2, 'Mountain Muncher', ['zone:4', 'hill', 'zone:5', 'crowd:apartment', 'turn:L', 'zone:5', 'ramp', 'zone:6', 'crowd:mountain', 'zone:6', 'landmark:mountain'], { goal: 180, start: 2.6 }),
  L(2, 'Swallow the World', ['zone:4', 'zone:5', 'crowd:apartment', 'zone:5', 'hill', 'zone:6', 'crowd:mountain', 'zone:6', 'hill', 'zone:6', 'landmark:world'], { goal: 700, start: 3 }),
];

// Past the hand-made levels: generated "Free Roll" levels from the same words.
const LANDMARKS = ['mascot', 'cow', 'kiosk', 'elephant', 'bus', 'house', 'shop', 'shrine', 'apartment', 'lighthouse', 'ship', 'ferris', 'stadium', 'castle', 'mountain'];
export const TOUR = [
  { city: 'Los Angeles', country: 'USA', landmark: 'chadsign', sight: 'THE HOLLYWOOD SIGN' },
  { city: 'Las Vegas', country: 'USA', landmark: 'ferris', sight: 'THE HIGH ROLLER' },
  { city: 'San Francisco', country: 'USA', landmark: 'redbridge', sight: 'THE GOLDEN GATE BRIDGE' },
  { city: 'Honolulu', country: 'Hawaii', landmark: 'diamondhead', sight: 'DIAMOND HEAD' },
  { city: 'Vancouver', country: 'Canada', landmark: 'grouse', sight: 'GROUSE MOUNTAIN' },
  { city: 'Toronto', country: 'Canada', landmark: 'cntower', sight: 'THE CN TOWER' },
  { city: 'New York', country: 'USA', landmark: 'liberty', sight: 'THE STATUE OF LIBERTY' },
  { city: 'Mexico City', country: 'Mexico', landmark: 'angel', sight: 'THE ANGEL OF INDEPENDENCE' },
  { city: 'Rio', country: 'Brazil', landmark: 'redeemer', sight: 'CHRIST THE REDEEMER' },
  { city: 'Santiago', country: 'Chile', landmark: 'andes', sight: 'THE ANDES' },
  { city: 'Dublin', country: 'Ireland', landmark: 'poolbeg', sight: 'POOLBEG LIGHTHOUSE' },
  { city: 'Edinburgh', country: 'Scotland', landmark: 'castle', sight: 'EDINBURGH CASTLE' },
  { city: 'London', country: 'England', landmark: 'clocktower', sight: 'BIG BEN' },
  { city: 'Amsterdam', country: 'Netherlands', landmark: 'windmill', sight: 'THE DE GOOYER WINDMILL' },
  { city: 'Paris', country: 'France', landmark: 'irontower', sight: 'THE EIFFEL TOWER' },
  { city: 'Berlin', country: 'Germany', landmark: 'tvtower', sight: 'THE BERLIN TV TOWER' },
  { city: 'Cairo', country: 'Egypt', landmark: 'pyramid', sight: 'THE GREAT PYRAMID OF GIZA' },
  { city: 'Jerusalem', country: 'Holy Land', landmark: 'citywalls', sight: 'THE OLD CITY WALLS' },
  { city: 'Dubai', country: 'UAE', landmark: 'burj', sight: 'THE BURJ KHALIFA' },
  { city: 'Beijing', country: 'China', landmark: 'greatwall', sight: 'THE GREAT WALL OF CHINA' },
  { city: 'Seoul', country: 'Korea', landmark: 'seoultower', sight: 'N SEOUL TOWER' },
  { city: 'Tokyo', country: 'Japan', landmark: 'redtower', sight: 'TOKYO TOWER' },
  { city: 'Sydney', country: 'Australia', landmark: 'operasails', sight: 'THE SYDNEY OPERA HOUSE' },
  { city: 'Miami', country: 'USA', landmark: 'cruiseship', sight: 'THE PORTMIAMI CRUISE SHIP' },
  { city: 'Nairobi', country: 'Kenya', landmark: 'mtkenya', sight: 'MOUNT KENYA' },
  { city: 'Manaus', country: 'Brazil', landmark: 'operahouse', sight: 'THE AMAZON THEATRE' },
  { city: 'Rome', country: 'Italy', landmark: 'colosseum', sight: 'THE COLOSSEUM' },
  { city: 'Moscow', country: 'Russia', landmark: 'basils', sight: "SAINT BASIL'S CATHEDRAL" },
  { city: 'Athens', country: 'Greece', landmark: 'parthenon', sight: 'THE PARTHENON' },
  { city: 'Barcelona', country: 'Spain', landmark: 'sagrada', sight: 'THE SAGRADA FAMÍLIA' },
  { city: 'Istanbul', country: 'Turkey', landmark: 'hagiasophia', sight: 'HAGIA SOPHIA' },
  { city: 'Petra', country: 'Jordan', landmark: 'petra', sight: 'THE TREASURY OF PETRA' },
  { city: 'Agra', country: 'India', landmark: 'tajmahal', sight: 'THE TAJ MAHAL' },
  { city: 'Siem Reap', country: 'Cambodia', landmark: 'angkor', sight: 'ANGKOR WAT' },
  { city: 'Cusco', country: 'Peru', landmark: 'machupicchu', sight: 'MACHU PICCHU' },
  { city: 'Yucatán', country: 'Mexico', landmark: 'steppyramid', sight: 'CHICHÉN ITZÁ' },
  { city: 'Stonehenge', country: 'England', landmark: 'stonehenge', sight: 'STONEHENGE' },
  { city: 'Grand Canyon', country: 'USA', landmark: 'canyon', sight: 'THE GRAND CANYON' },
  { city: 'Niagara Falls', country: 'Canada', landmark: 'waterfall', sight: 'NIAGARA FALLS' },
  { city: 'Mount Fuji', country: 'Japan', landmark: 'fuji', sight: 'MOUNT FUJI' },
  { city: 'Mount Everest', country: 'Nepal', landmark: 'everest', sight: 'MOUNT EVEREST' },
  { city: 'Victoria Falls', country: 'Zambia', landmark: 'victoriafalls', sight: 'VICTORIA FALLS' },
  { city: 'Great Barrier Reef', country: 'Australia', landmark: 'reef', sight: 'THE GREAT BARRIER REEF' },
  { city: 'Space', country: 'Space', landmark: 'moonrock', sight: 'THE MOON ROCK' },
  { city: 'Mercury', country: 'Space', landmark: 'suncrystal', sight: 'THE SUN CRYSTAL' },
  { city: 'Venus', country: 'Space', landmark: 'maatmons', sight: 'MAAT MONS' },
  { city: 'Mars', country: 'Space', landmark: 'olympus', sight: 'OLYMPUS MONS' },
  { city: 'Jupiter', country: 'Space', landmark: 'redspot', sight: 'THE GREAT RED SPOT' },
  { city: 'Saturn', country: 'Space', landmark: 'ringworld', sight: 'THE RINGS OF SATURN' },
  { city: 'Uranus', country: 'Space', landmark: 'icespire', sight: 'THE ICE SPIRE' },
  { city: 'Neptune', country: 'Space', landmark: 'stormcrystal', sight: 'THE STORM CRYSTAL' },
  { city: 'The Galaxy', country: 'Space', landmark: 'starring', sight: 'THE STAR RING' },
  { city: 'The Universe', country: 'Space', landmark: 'world', sight: 'EVERYTHING' },
];
// what stands beside the street in each city, so each one reads as itself
const LOOK = {
  'Los Angeles': ['palm', 'artdeco', 'palm', 'artdeco', 'signhill', 'palm', 'artdeco', 'cottage'], 'Las Vegas': ['neon', 'palm', 'neon', 'pyramid', 'neon'],
  'San Francisco': ['gabled', 'gabled', 'hill', 'gabled', 'block'], 'Honolulu': ['palm', 'tikihut', 'hill', 'palm', 'artdeco', 'palm', 'tikihut'],
  'New York': ['skyscraper', 'brownstone', 'watertower', 'skyscraper', 'brownstone', 'watertower', 'skyscraper'], 'Mexico City': ['adobe', 'cactus', 'adobe', 'dome', 'adobe', 'cactus'],
  'Rio': ['palm', 'favela', 'hill', 'favela', 'palm', 'block'], 'Santiago': ['hill', 'adobe', 'cactus', 'hill', 'block', 'adobe'], 'Dublin': ['pub', 'gabled', 'pine', 'pub', 'cottage', 'brownstone'],
  'Vancouver': ['pine', 'cabin', 'maple', 'hill', 'pine', 'skyscraper', 'pine'], 'Toronto': ['maple', 'skyscraper', 'brownstone', 'maple', 'block', 'cabin'],
  'Edinburgh': ['hill', 'brownstone', 'pub', 'pine', 'clocktower', 'cottage'], 'London': ['brownstone', 'pub', 'clocktower', 'block', 'brownstone', 'pub'],
  'Amsterdam': ['gabled', 'gabled', 'windmill', 'gabled', 'pine'], 'Paris': ['haussmann', 'sakura', 'haussmann', 'gabled', 'dome', 'haussmann'], 'Berlin': ['block', 'brownstone', 'skyscraper', 'pine'],
  'Moscow': ['haussmann', 'dome', 'block', 'stalintower', 'haussmann', 'pine'],
  'Cairo': ['pyramid', 'palm', 'minaret', 'dome', 'pyramid', 'palm', 'stonehouse'], 'Jerusalem': ['stonehouse', 'dome', 'minaret', 'palm', 'stonehouse', 'dome'], 'Dubai': ['sailtower', 'palm', 'skyscraper', 'minaret', 'dome', 'palm', 'skyscraper'],
  'Beijing': ['chinahouse', 'pagoda', 'chinahouse', 'paifang', 'chinahouse', 'pine', 'pagoda'], 'Seoul': ['neon', 'pagoda', 'skyscraper', 'sakura'], 'Tokyo': ['neon', 'pagoda', 'sakura', 'neon', 'pagoda'],
  'Sydney': ['palm', 'sails', 'block', 'hill', 'skyscraper', 'palm'],
  'Mercury': ['crater', 'crater', 'moonbase', 'rocket'],
  'Venus': ['crater', 'hill', 'moonbase', 'hill'],
  'Mars': ['crater', 'moonbase', 'rocket', 'crater', 'hill'],
  'Jupiter': ['hill', 'rocket', 'moonbase', 'hill'],
  'Saturn': ['rocket', 'crater', 'moonbase', 'hill'],
  'Uranus': ['crater', 'hill', 'moonbase', 'rocket'],
  'Neptune': ['hill', 'crater', 'rocket', 'moonbase'],
  'Space': ['crater', 'moonbase', 'rocket', 'crater', 'hill'], 'The Galaxy': ['rocket', 'crater', 'neon', 'moonbase', 'crater'], 'The Universe': ['crater', 'neon', 'rocket', 'moonbase', 'neon'],
  'Miami': ['palm', 'artdeco', 'palm', 'artdeco', 'neon', 'palm'], 'Nairobi': ['acacia', 'hut', 'baobab', 'acacia', 'kopje', 'block', 'hut', 'acacia'], 'Manaus': ['jungletree', 'palm', 'stilthouse', 'fern', 'jungletree', 'palm', 'fern', 'stilthouse'],
  'Rome': ['stonehouse', 'pine', 'dome', 'haussmann', 'stonehouse', 'pine'],
  'Athens': ['stonehouse', 'palm', 'stonehouse', 'hill', 'dome', 'pine'],
  'Barcelona': ['haussmann', 'palm', 'artdeco', 'haussmann', 'palm', 'block'],
  'Istanbul': ['minaret', 'dome', 'stonehouse', 'minaret', 'dome', 'palm'],
  'Petra': ['cactus', 'hill', 'stonehouse', 'hill', 'palm'],
  'Agra': ['dome', 'palm', 'stonehouse', 'minaret', 'dome', 'palm'],
  'Siem Reap': ['jungletree', 'palm', 'stilthouse', 'fern', 'jungletree', 'pagoda'],
  'Cusco': ['adobe', 'hill', 'adobe', 'hill', 'pine', 'stonehouse'],
  'Yucatán': ['jungletree', 'adobe', 'palm', 'fern', 'adobe', 'cactus'],
  'Stonehenge': ['cottage', 'pine', 'hill', 'pub', 'cottage', 'hill'],
  'Grand Canyon': ['cactus', 'hill', 'cactus', 'hill', 'adobe'],
  'Niagara Falls': ['pine', 'cabin', 'maple', 'pine', 'cottage', 'maple'],
  'Mount Fuji': ['sakura', 'pagoda', 'sakura', 'hill', 'chinahouse', 'sakura'],
  'Mount Everest': ['hill', 'cabin', 'pine', 'hill', 'stonehouse', 'hill'],
  'Victoria Falls': ['acacia', 'hut', 'baobab', 'acacia', 'jungletree', 'hut'],
  'Great Barrier Reef': ['palm', 'tikihut', 'palm', 'hill', 'palm'],
};
// cities by the sea: sand and surf down one side of the street
const BEACH = new Set(['Miami', 'Los Angeles', 'Honolulu', 'Rio', 'Sydney', 'Dubai']);
WORLDS.forEach((w, i) => { w.id = i; if (LOOK[w.name]) w.decor = LOOK[w.name]; w.beach = BEACH.has(w.name); }); TOUR.forEach((c) => { c.world = WORLDS.findIndex((w) => w.name === c.city); });
// each city's own people, animals and things, mixed onto its streets beside the everyday ones
// new things only found in one place (added on top of each place's own list)
export const EXTRA_LOCAL = {
  'Los Angeles': ['filmcamera', 'rollerskater', 'convertible'], London: ['teapot', 'postbox', 'blackcab'], Berlin: ['bratwurst', 'beerstein', 'boxcar'],
  Moscow: ['furhat', 'samovar', 'bear', 'horse'], Beijing: ['mooncake', 'dragonkite', 'liondancer', 'teapot'], Tokyo: ['ramen', 'kokeshi', 'bullettrain'],
  Honolulu: ['ukulele', 'tikimask', 'huladancer', 'fish', 'dolphin', 'manta', 'shark'], 'Mexico City': ['sombrero', 'maracas', 'luchador', 'pig', 'horse'], Miami: ['lifebuoy', 'flamingofloat', 'speedboat', 'dolphin', 'shark', 'fish'],
  'San Francisco': ['sourdough', 'robotaxi', 'fogblob'], 'New York': ['bagel', 'bigapple', 'subwaycar'], Toronto: ['pancakes', 'hockeyplayer', 'canoe'],
  'Las Vegas': ['pokerchip', 'showgirl', 'limo'], Cairo: ['scarab', 'mummy', 'felucca'], Agra: ['samosa', 'peacock', 'sitar'],
  Rome: ['gelato', 'gladiator', 'chariot'], Paris: ['macaron', 'accordion', 'mime'], Sydney: ['boomerang', 'platypus', 'emu', 'shark', 'dolphin'],
};
export const LOCAL = {
  'Los Angeles': ['surfer', 'flamingo', 'surfboard', 'umbrella', 'coconut'], 'Las Vegas': ['cowboy', 'flamingo', 'slot', 'dice'],
  'San Francisco': ['techie', 'sealion', 'cablecar'], 'Honolulu': ['surfer', 'turtle', 'pineapple', 'surfboard', 'umbrella'],
  'Vancouver': ['lumberjack', 'moose', 'maple', 'raccoon'], 'Toronto': ['lumberjack', 'raccoon', 'maple', 'moose'],
  'New York': ['hotdogguy', 'squirrel', 'pizza', 'hotdog'], 'Mexico City': ['mariachi', 'chihuahua', 'taco', 'pinata'],
  'Rio': ['samba', 'toucan', 'football', 'coconut', 'umbrella'], 'Santiago': ['huaso', 'llama', 'empanada'],
  'Dublin': ['fiddler', 'sheep', 'shamrock'], 'Edinburgh': ['piper', 'sheep', 'thistle'],
  'London': ['guard', 'corgi', 'squirrel', 'phonebox', 'doubledecker'], 'Amsterdam': ['cyclist', 'cow', 'tulip', 'bicycle'],
  'Paris': ['painter', 'poodle', 'croissant', 'baguette'], 'Berlin': ['dj', 'dachshund', 'pretzel'],
  'Moscow': ['matryoshka', 'guard', 'person'], 'Cairo': ['desertguide', 'camel', 'urn'], 'Jerusalem': ['marketseller', 'camel', 'urn'], 'Dubai': ['emirati', 'camel', 'magiclamp', 'umbrella'],
  'Beijing': ['taichi', 'panda', 'dumpling', 'lantern', 'rickshaw'], 'Seoul': ['hanbok', 'magpie', 'bibimbap', 'lantern'],
  'Tokyo': ['salaryman', 'deer', 'sushi', 'luckycat'], 'Sydney': ['surfer', 'kangaroo', 'koala', 'surfboard', 'umbrella'],
  'Miami': ['surfer', 'flamingo', 'alligator', 'umbrella', 'coconut'], 'Nairobi': ['zebra', 'lion', 'giraffe', 'elephant', 'monkey'], 'Manaus': ['monkey', 'parrot', 'toucan', 'alligator', 'coconut'],
  'Mercury': ['astronaut', 'robot', 'spacerock'],
  'Venus': ['alien', 'robot', 'ufo'],
  'Mars': ['astronaut', 'rover', 'alien', 'robot'],
  'Jupiter': ['ufo', 'alien', 'spacerock', 'robot'],
  'Saturn': ['ufo', 'astronaut', 'spacerock', 'alien'],
  'Uranus': ['alien', 'robot', 'ufo'],
  'Neptune': ['ufo', 'alien', 'spacerock', 'astronaut'],
  'Space': ['astronaut', 'alien', 'ufo', 'spacerock'], 'The Galaxy': ['astronaut', 'alien'], 'The Universe': ['astronaut', 'alien'],
  'Rome': ['pizza', 'painter', 'urn', 'cyclist'],
  'Athens': ['urn', 'painter', 'sheep', 'football'],
  'Barcelona': ['football', 'painter', 'cyclist', 'umbrella'],
  'Istanbul': ['magiclamp', 'marketseller', 'urn', 'lantern'],
  'Petra': ['camel', 'desertguide', 'urn', 'magiclamp'],
  'Agra': ['elephant', 'marketseller', 'rickshaw', 'monkey', 'lantern'],
  'Siem Reap': ['monkey', 'elephant', 'parrot', 'lantern'],
  'Cusco': ['llama', 'huaso', 'empanada', 'marketseller'],
  'Yucatán': ['mariachi', 'taco', 'pinata', 'parrot', 'toucan'],
  'Stonehenge': ['sheep', 'corgi', 'cyclist', 'phonebox'],
  'Grand Canyon': ['cowboy', 'camel', 'desertguide', 'llama'],
  'Niagara Falls': ['lumberjack', 'moose', 'maple', 'raccoon'],
  'Mount Fuji': ['sushi', 'luckycat', 'lantern', 'deer', 'onigiri'],
  'Mount Everest': ['sheep', 'lantern', 'marketseller', 'llama'],
  'Victoria Falls': ['zebra', 'elephant', 'giraffe', 'monkey', 'lion'],
  'Great Barrier Reef': ['surfer', 'turtle', 'kangaroo', 'koala', 'surfboard'],
};
export const TOUR_LEN = 4; // levels in each city before the tour moves on
const SMALL_LM = ['kiosk', 'bus', 'house', 'shop', 'apartment', 'lighthouse', 'ferris'];
// Which city the player picked to start in (-1 = not picked: the tour simply follows the home levels).
let FC = -1;
export const FIRST_CITIES = ['Los Angeles', 'New York', 'Tokyo', 'Mexico City'];
export function setFirstCity(name) { FC = TOUR.findIndex((c) => c.city === name); }
export const firstCity = () => (FC >= 0 ? TOUR[FC].city : null);
// the tour, for now: the big famous places, then out into space (more cities can come back later)
const GRAV = { Venus: 0.85, Mars: 0.4, Jupiter: 2.2, Mercury: 0.4, Space: 0.17 }; // each planet pulls differently: floaty Mars, heavy Jupiter
// chapter 1: Earth, the big famous places, picked in any order on the globe; chapter 2: a rocket to Mars, then any planet;
// chapter 3: back to Earth for new places; chapter 4: the Moon, the galaxy and the universe (far down the line)
export const CHAPTERS = [['Los Angeles', 'Las Vegas', 'London', 'Berlin', 'Moscow', 'Beijing', 'Tokyo', 'Honolulu', 'Mexico City', 'Miami'],
  ['Mars', 'Venus', 'Mercury', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
  ['San Francisco', 'New York', 'Toronto', 'Cairo', 'Agra', 'Rome', 'Paris', 'Sydney'], ['Space', 'The Galaxy', 'The Universe']];
// what each place is called on the globe (some places are several cities)
// the planets: their own colours, open ground with no road paint, space scenery, and creatures you only meet there
export const PLANET_LOOK = {
  Mars:    { tex: 'ground054', road: 0xb5532e, ground: 0xc8643a, rock: 0x8a3a20, decor: ['boulders', 'boulders', 'pods', 'rocket'], local: ['martian', 'martian', 'rover', 'spacerock', 'martianship', 'astronaut'] },
  Venus:   { tex: 'lava004', road: 0xd09838, ground: 0xe0b050, rock: 0xa86a20, decor: ['boulders', 'spires', 'pods', 'boulders'], local: ['cloudling', 'cloudling', 'spacerock', 'ufo', 'robot'] },
  Mercury: { tex: 'rock064', road: 0x8a8580, ground: 0x9e9890, rock: 0x6a6560, decor: ['boulders', 'spires', 'pods', 'boulders'], local: ['spacerock', 'astronaut', 'robot', 'icecrystal'] },
  Jupiter: { tex: 'ground080', road: 0xc89060, ground: 0xe0b080, rock: 0x9a5a30, decor: ['boulders', 'spires', 'pods', 'boulders'], local: ['stormling', 'stormling', 'ufo', 'spacerock', 'alien'] },
  Saturn:  { tex: 'ground080', road: 0xd0b878, ground: 0xe8d098, rock: 0xa08850, decor: ['boulders', 'spires', 'pods', 'boulders'], local: ['ringrock', 'ringrock', 'ufo', 'astronaut', 'alien'] },
  Uranus:  { tex: 'snow015', road: 0x6ac8d0, ground: 0x8ae0e0, rock: 0x3a8a9a, decor: ['boulders', 'spires', 'pods', 'boulders'], local: ['icecrystal', 'icecrystal', 'alien', 'ufo', 'robot'] },
  Neptune: { tex: 'snow015', road: 0x3a68c8, ground: 0x4a80e0, rock: 0x203a8a, decor: ['boulders', 'spires', 'pods', 'boulders'], local: ['icecrystal', 'stormling', 'alien', 'ufo'] },
  Space:   { tex: 'rock064', road: 0x9a9ca6, ground: 0xb4b6c0, rock: 0x6a6c76, decor: ['boulders', 'rocket', 'moonbase'], local: ['astronaut', 'rover', 'spacerock', 'alien'] },
};
export const PLACE_NAME = { London: 'United Kingdom', Berlin: 'Europe', Moscow: 'Russia', Beijing: 'China', Tokyo: 'Japan', Honolulu: 'Hawaii', 'Mexico City': 'Latin America', Miami: 'Florida', Space: 'The Moon' };
export const placeName = (city) => PLACE_NAME[city] || city;
export const ACTIVE = CHAPTERS.flat();
const activeIdx = () => ACTIVE.map((n) => TOUR.findIndex((c) => c.city === n)).filter((i) => i >= 0);
const tourOrder = () => { const a = activeIdx(); return FC >= 0 && a.includes(FC) ? [FC, ...a.filter((i) => i !== FC)] : a; };
/** index of the last hand-made level (the one that plays the ending) */
// a city can have its own run of stages instead of the usual four (Los Angeles has five, in the order a visitor would see it)
const CITY_PLAN = {
  // the United Kingdom: Big Ben first, then Scotland, then Ireland
  'London': [{ from: 'London', r: 1, lm: 'clocktower', hint: 'GLUG BIG BEN!' }, { from: 'London', r: 2, lm: 'towerbridge' }, { from: 'Edinburgh', r: 0, lm: 'castle', hint: 'SCOTLAND!' },
    { from: 'Dublin', hunt: { main: 'poolbeg', extras: ['castle', 'clocktower'], sight: 'IRELAND', easy: true } }],
  // Europe: the Dutch canals, the German Autobahn, then all of Berlin
  'Berlin': [{ from: 'Amsterdam', r: 1, hint: 'THE NETHERLANDS!' }, { from: 'Amsterdam', r: 3, lm: 'windmill' }, { from: 'Berlin', r: 2, hint: 'GERMANY! THE AUTOBAHN!' },
    { from: 'Berlin', hunt: { main: 'tvtower', extras: ['gate', 'windmill'], sight: 'THE BERLIN TV TOWER' } }],
  // China: down the Great Wall, into the cities, then back to swallow the whole wall
  'Beijing': [{ from: 'Beijing', street: 'The Great Wall', feel: 'winding', road: 'stone', lm: 'templeheaven', hint: 'ROLL DOWN THE GREAT WALL!', local: ['person', 'kid', 'pigeon'] }, { from: 'Beijing', r: 1 },
    { from: 'Beijing', street: 'Shanghai: The Bund', feel: 'downtown', lm: 'pagoda', hint: 'SHANGHAI! THE BIGGEST CITY IN CHINA!' },
    { from: 'Beijing', hunt: { main: 'greatwall', extras: ['templeheaven', 'pagoda'], sight: 'THE GREAT WALL OF CHINA' } }],
  // Japan: Shibuya, Shinjuku, a giant monster stomping through the city, then Mount Fuji
  // Hawaii: Waikiki, then THE GIANT SURF on the North Shore (a monster wave chases Chad), the jungle road, then Diamond Head
  'Honolulu': [{ from: 'Honolulu', r: 0, hint: 'ALOHA! WAIKIKI BEACH!' },
    { from: 'Honolulu', street: 'Banzai Pipeline, North Shore', feel: 'surf', road: 'wave', wave: true, ground: 0x1fb4e8, steep: 0.12, hint: '🏄 THE GIANT SURF! RIDE THE WAVE!',
      local: ['surfer', 'surfboard', 'turtle', 'surfer', 'whale', 'umbrella'], decor: ['palm', 'tikihut'],
      seq: ['@0', 'rail', 'hill', 'loop', 'twoway:2', 'hill', 'rail', 'sbend:L', '@0', 'loop', 'hill', 'rail', 'hill', '@1', 'loop', 'sbend:R', 'rail', 'hill', 'loop', '@1', 'hill', 'rail', 'loop', 'level'] },
    { from: 'Honolulu', r: 2 }, { from: 'Honolulu', hunt: { main: 'diamondhead', extras: ['tikihut', 'surfboard'], sight: 'DIAMOND HEAD' } }],
  'Tokyo': [{ from: 'Tokyo', r: 1, hint: 'SHIBUYA!' }, { from: 'Tokyo', street: 'Shinjuku', feel: 'downtown', lm: 'redtower', hint: 'A GIANT MONSTER IS LOOSE IN SHINJUKU!' },
    { from: 'Tokyo', hunt: { main: 'kaiju', extras: ['redtower', 'pagoda'], sight: 'THE GIANT KAIJU', easy: true } },
    { from: 'Mount Fuji', hunt: { main: 'fuji', extras: ['torii', 'pagoda'], sight: 'MOUNT FUJI' } }],
  // Latin America: Mexico City, then Brazil
  'Mexico City': [{ from: 'Mexico City', r: 1 }, { from: 'Mexico City', r: 3, lm: 'steppyramid' }, { from: 'Rio', street: 'Avenida Paulista, Sao Paulo', feel: 'downtown', hint: 'SAO PAULO, BRAZIL!' },
    { from: 'Rio', hunt: { main: 'redeemer', extras: ['stadium'], sight: 'CHRIST THE REDEEMER' } }],
  // Mars: just two, then pick any planet
  'Mars': [{ from: 'Mars', r: 0 }, { from: 'Mars', hunt: { main: 'olympus', extras: [], sight: 'OLYMPUS MONS' } }],
  'Los Angeles': [
    { street: 'Venice Beach Boulevard', feel: 'beach', lm: 'ferris', hint: 'RAILS, JUMPS AND LOOPS TO THE PIER!', mid: ['ramp', 'rail'], end: ['ramp', 'rail'] },
    { street: 'Hollywood Boulevard', feel: 'downtown', lm: 'dinosaur', ground: 0x8fc46a, hint: 'GLUG THE STARS!', local: ['moviestar', 'filmcamera', 'person', 'lamppost', 'car', 'mascot'],
      decor: ['chinesetheater', 'artdeco', 'palm', 'artdeco', 'signhill', 'palm'], mid: ['crowd:moviestar', 'rail', 'ramp'], end: ['crowd:filmcamera', 'ramp', 'hint:NEXT STOP: THE HOLLYWOOD SIGN!'] },
    { hunt: { main: 'chadsign', extras: ['observatory', 'cityhall'], sight: 'THE HOLLYWOOD SIGN', center: true }, sign: true },
    { street: 'The 101 to the 110 to the 10', feel: 'raceway', lm: 'policehq', steep: 0.16, ground: 0x7fb85a, chase: 'THE COPS ARE ON YOUR TAIL! RUN!', rollIn: 'ROLLING INTO DOWNTOWN L.A.!',
      local: ['policecar', 'cop', 'worker', 'bus', 'car', 'taxi'], seq: ['hint:THE 101 FREEWAY! DOWNHILL!', '@0', 'rail', 'sbend:L', 'twoway:2', 'loop', 'hill', 'rail', 'turn:R', '@0', 'twoway:3', 'sbend:R', 'loop', 'hill',
        'hint:FREEWAY CHANGE AHEAD! GRIND THE LEFT RAIL TO THE 110!', 'fork:L|THE 110', '@1', 'chase', 'twoway:3', 'hill', 'sbend:R', 'loop', 'crowd:worker', 'turn:L', 'hill', '@1', 'twoway:3', 'sbend:L', 'loop', 'rail', 'hill', 'turn:R',
        'hint:FREEWAY CHANGE AHEAD! GRIND THE RIGHT RAIL TO THE 10!', 'fork:R|THE 10', 'level', '@2', 'twoway:4', 'sbend:L', 'loop', 'turn:R',
        'hint:ROADBLOCK! GLUG THE COPS AND THE ARMY!', 'crowd:policecar', 'crowd:cop', 'crowd:soldier', 'crowd:tank', 'crowd:policecar', 'crowd:tank'] },
    { hunt: { main: 'usbank', extras: ['bonaventure', 'cityhall'], sight: 'DOWNTOWN LOS ANGELES', easy: true }, last: true },
  ],
};
export const cityLen = (ci) => (CITY_PLAN[TOUR[ci].city] || []).length || TOUR_LEN;
const tourSpan = () => tourOrder().reduce((a, ci) => a + cityLen(ci), 0);
/** level n of the tour -> { pos, ci, k, len } */
function tourAt(n) { const order = tourOrder(); let p = 0; for (const ci of order) { const len = cityLen(ci); if (n < len) return { pos: p, ci, k: n, len }; n -= len; p++; } return null; }
export const cityStart = (city) => { let n = 0; for (const ci of tourOrder()) { if (TOUR[ci].city === city) return n; n += cityLen(ci); } return -1; };
export const homeEnd = () => tourSpan() - 1; // the old made-up starter streets are gone: the tour is the whole game
export const totalLevels = () => tourSpan();
// Every city level is a real, famous street or road of that city, with the terrain that goes with it:
// [street, feel, road surface]. The feel picks what the road does (hills, freeway flyovers, bridges, markets, beach...).
export const ROUTES = {
  'Los Angeles': [['Santa Monica Pier', 'beach', null, 'ferris'], ['The 101 Freeway', 'freeway'], ['Mulholland Drive', 'hills', null, 'observatory'], ['Sunset Boulevard', 'downtown']],
  'Las Vegas': [['Fremont Street', 'market'], ['Desert Highway 15', 'desert', 'dirt'], ['Red Rock Canyon', 'hills', 'dirt'], ['The Strip', 'downtown']],
  'San Francisco': [["Fisherman's Wharf", 'market'], ['Lombard Street', 'downhill'], ['The Red Bridge', 'bridge'], ['Market Street Hills', 'downhill']],
  'Honolulu': [['Waikiki Beach', 'beach'], ['Kalakaua Avenue', 'market'], ['Pali Jungle Highway', 'jungle'], ['Diamond Head Crater Road', 'winding', 'dirt']],
  'Vancouver': [['Stanley Park Seawall', 'park'], ['Lions Gate Bridge', 'bridge'], ['Granville Street', 'downtown'], ['Sea to Sky Highway', 'hills']],
  'Toronto': [['Kensington Market', 'market'], ['Yonge Street', 'downtown'], ['The Gardiner Expressway', 'freeway'], ['Harbourfront', 'park']],
  'New York': [['Central Park', 'park'], ['Broadway', 'downtown'], ['Brooklyn Bridge', 'bridge'], ['Fifth Avenue', 'downtown']],
  'Mexico City': [['Coyoacan Market', 'market'], ['Paseo de la Reforma', 'downtown'], ['Chapultepec Hill', 'hills'], ['The Zocalo', 'market', 'stone']],
  'Rio': [['Copacabana Beach', 'beach'], ['Santa Teresa Hill', 'winding', 'stone'], ['Tijuca Jungle Road', 'jungle', 'dirt'], ['Sugar Mountain Road', 'hills']],
  'Santiago': [['Mercado Central', 'market'], ['Alameda Avenue', 'downtown'], ['San Cristobal Hill', 'hills'], ['Road to the Andes', 'winding', 'dirt']],
  'Dublin': [['Grafton Street', 'market', 'stone'], ["Ha'penny Bridge", 'bridge'], ['Phoenix Park', 'park'], ['Coast Road to Howth', 'winding']],
  'Edinburgh': [['The Royal Mile', 'downhill', 'stone'], ['Princes Street', 'downtown'], ["Arthur's Seat", 'hills', 'dirt'], ['Castle Rock', 'winding', 'stone']],
  'London': [['Hyde Park', 'park'], ['Oxford Street', 'downtown'], ['Tower Bridge', 'bridge'], ['The Mall', 'downtown']],
  'Amsterdam': [['The Flower Market', 'market', 'stone'], ['Canal Bridges', 'bridge'], ['Vondelpark', 'park'], ['Dam Square', 'downtown', 'stone']],
  'Paris': [['Montmartre Hill', 'downhill', 'stone'], ['Champs-Elysees', 'downtown'], ['Bridges of the Seine', 'bridge'], ['Champ de Mars', 'park']],
  'Berlin': [['Tiergarten', 'park'], ['Unter den Linden', 'downtown'], ['The Autobahn', 'freeway'], ['Alexanderplatz', 'downtown']],
  'Moscow': [['Tverskaya Street', 'downtown'], ['Arbat Street', 'market', 'stone'], ['Sparrow Hills', 'hills'], ['Red Square', 'downtown', 'stone']],
  'Cairo': [['Khan el-Khalili Bazaar', 'market', 'dirt'], ['Nile Corniche', 'downtown'], ['The Desert Road', 'desert', 'dirt'], ['Giza Plateau', 'desert', 'sand']],
  'Jerusalem': [['The Old City Market', 'market', 'stone'], ['Jaffa Road', 'downtown'], ['Mount of Olives', 'hills', 'dirt'], ['The City Walls', 'winding', 'stone']],
  'Dubai': [['The Gold Souk', 'market'], ['Jumeirah Beach', 'beach'], ['Sheikh Zayed Road', 'freeway'], ['The Desert Dunes', 'desert', 'sand']],
  'Beijing': [['The Hutong Lanes', 'market', 'stone'], ["Chang'an Avenue", 'downtown'], ['The Great Wall Road', 'hills', 'stone'], ['Tiananmen Square', 'park', 'stone']],
  'Seoul': [['Myeongdong Market', 'market'], ['Gangnam Boulevard', 'downtown'], ['Han River Bridge', 'bridge'], ['Namsan Hill', 'hills']],
  'Tokyo': [['Asakusa Market', 'market'], ['Shibuya Crossing', 'downtown'], ['The Shuto Expressway', 'freeway'], ['Rainbow Bridge', 'bridge']],
  'Sydney': [['Bondi Beach', 'beach'], ['George Street', 'downtown'], ['Harbour Bridge', 'bridge'], ['Blue Mountains Road', 'hills']],
  'Miami': [['Ocean Drive', 'beach'], ['Calle Ocho', 'market'], ['Everglades Road', 'jungle', 'dirt'], ['MacArthur Causeway', 'bridge']],
  'Nairobi': [['Maasai Market', 'market', 'dirt'], ['Uhuru Highway', 'downtown'], ['The Safari Track', 'savanna', 'dirt'], ['Road to Mount Kenya', 'hills', 'dirt']],
  'Manaus': [['The Floating Port', 'market'], ['Amazon River Road', 'jungle', 'dirt'], ['Deep Jungle Trail', 'jungle', 'dirt'], ['Opera House Square', 'park', 'stone']],
  'Mercury': [['Scorch Flats', 'desert', 'moon'], ['Sunrise Ridge', 'hills', 'moon'], ['Molten Mile', 'freeway', 'moon'], ['The Hot Side', 'winding', 'moon']],
  'Venus': [['Yellow Cloud Road', 'desert', 'moon'], ['Acid Rain Alley', 'hills', 'moon'], ['Lava Lake Loop', 'freeway', 'moon'], ['The Greenhouse', 'winding', 'moon']],
  'Mars': [['Rover Road', 'desert', 'moon'], ['Red Dust Canyon', 'hills', 'moon'], ['Olympus Climb', 'freeway', 'moon'], ['The Polar Cap', 'winding', 'moon']],
  'Jupiter': [['Cloud Belt Boulevard', 'desert', 'moon'], ['Storm Chaser Strip', 'hills', 'moon'], ['Moon Hop Highway', 'freeway', 'moon'], ['The Great Red Spot', 'winding', 'moon']],
  'Saturn': [['Ring Road', 'desert', 'moon'], ['Ice Chunk Chase', 'hills', 'moon'], ['Titan Turnpike', 'freeway', 'moon'], ['The Cassini Gap', 'winding', 'moon']],
  'Uranus': [['Sideways Street', 'desert', 'moon'], ['Teal Tundra', 'hills', 'moon'], ['Diamond Rain Drive', 'freeway', 'moon'], ['The Frozen Moon', 'winding', 'moon']],
  'Neptune': [['Blue Gale Road', 'desert', 'moon'], ['Windy Way', 'hills', 'moon'], ['Triton Trail', 'freeway', 'moon'], ['The Edge of the Sun\'s Light', 'winding', 'moon']],
  'Space': [['Moon Base Road', 'desert', 'moon'], ['Crater Rim', 'hills', 'moon'], ['Rocket Runway', 'freeway'], ['The Dark Side', 'winding', 'moon']],
  'The Galaxy': [['Star Dust Lane', 'winding', 'moon'], ['Comet Highway', 'freeway'], ['Nebula Hills', 'hills', 'moon'], ['The Star Ring Road', 'bridge']],
  'The Universe': [['Big Bang Boulevard', 'freeway'], ['Black Hole Bend', 'winding', 'moon'], ['The Milky Way', 'hills', 'moon'], ['Everything', 'freeway']],
  'Rome': [['Via del Corso', 'market', 'stone'], ['The Appian Way', 'winding', 'stone'], ['Seven Hills Road', 'hills'], ['Via dei Fori Imperiali', 'downtown', 'stone']],
  'Athens': [['Plaka Old Town', 'market', 'stone'], ['Athens Riviera Road', 'beach'], ['Lycabettus Hill', 'hills'], ['Road to the Acropolis', 'winding', 'stone']],
  'Barcelona': [['La Rambla', 'market'], ['Barceloneta Beach', 'beach'], ['Montjuïc Hill', 'hills'], ['Passeig de Gràcia', 'downtown']],
  'Istanbul': [['The Grand Bazaar', 'market', 'stone'], ['Bosphorus Bridge', 'bridge'], ['Galata Hill', 'hills', 'stone'], ['Sultanahmet Square', 'downtown', 'stone']],
  'Petra': [['The Desert Highway', 'desert', 'dirt'], ['The King\'s Highway', 'winding', 'dirt'], ['Wadi Rum Sands', 'desert', 'sand'], ['The Siq Canyon', 'winding', 'sand']],
  'Agra': [['Kinari Bazaar', 'market'], ['Yamuna River Road', 'park'], ['Road to the Red Fort', 'winding', 'stone'], ['The Taj Gardens', 'park', 'stone']],
  'Siem Reap': [['The Old Market', 'market'], ['Tonlé Sap Road', 'jungle', 'dirt'], ['Jungle Temple Trail', 'jungle', 'dirt'], ['The Great Causeway', 'park', 'stone']],
  'Cusco': [['San Pedro Market', 'market', 'stone'], ['The Sacred Valley', 'winding', 'dirt'], ['The Inca Trail', 'hills', 'dirt'], ['Road to the Lost City', 'winding', 'stone']],
  'Yucatán': [['Mérida Market', 'market'], ['Jungle Road', 'jungle', 'dirt'], ['The White Road', 'park', 'stone'], ['Avenue of the Serpent', 'downtown', 'stone']],
  'Stonehenge': [['Salisbury Market', 'market', 'stone'], ['The Old Drove Road', 'winding', 'dirt'], ['Salisbury Plain', 'park'], ['The Avenue', 'park']],
  'Grand Canyon': [['Route 66', 'desert'], ['Desert View Drive', 'winding', 'dirt'], ['Bright Angel Trail', 'downhill', 'dirt'], ['The South Rim', 'hills', 'dirt']],
  'Niagara Falls': [['Clifton Hill', 'market'], ['Niagara Parkway', 'park'], ['Rainbow Bridge', 'bridge'], ['The Gorge Road', 'winding']],
  'Mount Fuji': [['Tea Field Road', 'park'], ['Five Lakes Road', 'winding'], ['Cherry Blossom Lane', 'park'], ['The Climbing Trail', 'hills', 'dirt']],
  'Mount Everest': [['Kathmandu Bazaar', 'market', 'stone'], ['The Valley Road', 'winding', 'dirt'], ['Khumbu Trail', 'hills', 'dirt'], ['Base Camp Road', 'hills', 'stone']],
  'Victoria Falls': [['Livingstone Market', 'market'], ['Zambezi River Road', 'savanna', 'dirt'], ['The Rainforest Path', 'jungle', 'dirt'], ['Knife\'s Edge Bridge', 'bridge']],
  'Great Barrier Reef': [['Cairns Esplanade', 'beach'], ['Captain Cook Highway', 'winding'], ['Daintree Rainforest Road', 'jungle', 'dirt'], ['Reef Jetty', 'beach', 'sand']],
};
// what the road does after each district, by feel (taken in turn); ^ and v are a turn one way and the other
const FEEL = {
  beach: ['crowd', 'sbend', 'crowd', '^'], freeway: ['traffic', 'skyway', 'traffic', 'ramp'], hills: ['hill', '^', 'spiral', 'hill'],
  downhill: ['hill', 'hill', 'sbend', 'hill'], raceway: ['hill', 'traffic', 'hill', 'traffic'], bridge: ['skyway', 'traffic', 'skyway', 'ramp'], downtown: ['traffic', '^', 'crowd', 'v'],
  winding: ['sbend', '^', 'sbend', 'v'], market: ['crowd', '^', 'crowd', 'crowd'], desert: ['hill', 'sbend', 'crowd', 'ramp'], savanna: ['crowd', 'sbend', 'crowd', 'hill'],
  park: ['crowd', 'sbend', 'hill', 'crowd'], jungle: ['sbend', 'hill', 'crowd', 'sbend'],
};
const SIGNATURE = { raceway: 'hill', savanna: 'crowd', beach: 'crowd', freeway: 'skyway', hills: 'hill', downhill: 'hill', bridge: 'skyway', downtown: 'traffic', winding: 'sbend', market: 'crowd', desert: 'hill', park: 'crowd', jungle: 'sbend' };
// scenery that goes with the feel, mixed with the city's own
const FEEL_DECOR = { raceway: ['skyscraper', 'palm', 'skyscraper'], hills: ['hill', 'hill'], downhill: ['hill'], winding: ['hill', 'pine'], downtown: ['skyscraper', 'block'], park: ['pine', 'sakura', 'pine'], beach: ['palm', 'palm'], desert: ['cactus', 'hill', 'cactus'], jungle: ['jungletree', 'palm', 'fern', 'jungletree', 'stilthouse', 'palm', 'fern'], savanna: ['acacia', 'baobab', 'kopje', 'acacia', 'hut', 'acacia'] };
const SURFACE = { dirt: [0xb9895a, 0xc49562], sand: [0xdcc594, 0xe6d1a2], stone: [0x9a958c, 0xa6a198], moon: [0x8d8f99, 0x999ca6], wave: [0x2aa8ec, 0x36b6f2] };
// the other famous sights of each city: they stand in its landmark hunt (the last level there), smaller than the main one
const SIGHTS = { 'Los Angeles': ['observatory', 'cityhall'], 'Las Vegas': ['welcomesign'], 'San Francisco': ['lighthouse'], 'Vancouver': ['totem'], 'Toronto': ['stadium'], 'New York': ['empire', 'brooklyn'],
  'Mexico City': ['steppyramid'], 'Rio': ['stadium'], 'Santiago': ['radiotower'], 'Dublin': ['castle'], 'London': ['towerbridge', 'londoneye'], 'Amsterdam': ['tallship'], 'Paris': ['arch'], 'Berlin': ['gate'],
  'Cairo': ['sphinx'], 'Beijing': ['templeheaven'], 'Seoul': ['gyeongbok'], 'Tokyo': ['torii', 'pagoda'], 'Sydney': ['archbridge'], 'Miami': ['lighthouse'], 'Rome': ['arch', 'david'], 'Moscow': ['stalintower', 'matryoshkabig'], 'Siem Reap': ['bayon'], 'Mount Fuji': ['torii', 'pagoda'], };
// the real names of each city's smaller sights, shown when one is glugged at the end of a street
const SIGHT_NAMES = {
  'Los Angeles': { ferris: 'THE SANTA MONICA PIER FERRIS WHEEL', observatory: 'GRIFFITH OBSERVATORY', cityhall: 'CITY HALL', dinosaur: "THE T. REX AT RIPLEY'S", policehq: 'LAPD HEADQUARTERS', usbank: 'THE U.S. BANK TOWER', bonaventure: 'THE BONAVENTURE HOTEL' }, 'Las Vegas': { welcomesign: 'THE WELCOME TO FABULOUS LAS VEGAS SIGN' },
  'San Francisco': { lighthouse: 'THE ALCATRAZ LIGHTHOUSE' }, 'Vancouver': { totem: 'THE STANLEY PARK TOTEM POLES' }, 'Toronto': { stadium: 'THE ROGERS CENTRE' },
  'New York': { empire: 'THE EMPIRE STATE BUILDING', brooklyn: 'THE BROOKLYN BRIDGE' }, 'Mexico City': { steppyramid: 'THE PYRAMID OF THE SUN' }, 'Rio': { stadium: 'THE MARACANA STADIUM' },
  'Santiago': { radiotower: 'TORRE ENTEL' }, 'Dublin': { castle: 'DUBLIN CASTLE' }, 'London': { towerbridge: 'TOWER BRIDGE', londoneye: 'THE LONDON EYE' }, 'Amsterdam': { tallship: 'THE TALL SHIP AMSTERDAM' },
  'Paris': { arch: 'THE ARC DE TRIOMPHE' }, 'Berlin': { gate: 'THE BRANDENBURG GATE' }, 'Cairo': { sphinx: 'THE GREAT SPHINX' }, 'Beijing': { templeheaven: 'THE TEMPLE OF HEAVEN' },
  'Seoul': { gyeongbok: 'GYEONGBOKGUNG PALACE' }, 'Tokyo': { torii: 'THE MEIJI SHRINE GATE', pagoda: 'THE SENSO-JI PAGODA' }, 'Sydney': { archbridge: 'THE SYDNEY HARBOUR BRIDGE' },
  'Miami': { lighthouse: 'THE CAPE FLORIDA LIGHTHOUSE' }, 'Rome': { arch: 'THE ARCH OF CONSTANTINE', david: "MICHELANGELO'S DAVID" }, 'Moscow': { stalintower: 'MOSCOW STATE UNIVERSITY', matryoshkabig: 'THE GIANT NESTING DOLL' }, 'Siem Reap': { bayon: 'BAYON TEMPLE' }, 'Mount Fuji': { torii: 'THE SENGEN SHRINE GATE', pagoda: 'THE CHUREITO PAGODA' },
};
export const sightName = (city, id) => (SIGHT_NAMES[city] || {})[id] || (TOUR.find((c) => c.city === city && c.landmark === id) || {}).sight || (THINGS[id] ? 'THE ' + THINGS[id].name.toUpperCase() : '');
// the space set-pieces each planet is built from (see city-level.js: pads, rings, vortex, drift, rain, portal)
const BIG_SET = ['tunnel', 'decks', 'train', 'megadrop', 'rail', 'skyjump', 'decks', 'tunnel', 'megadrop', 'train'];
const SPACE_GIG = {
  Space: ['pads:crater', 'drift', 'skyway:high', 'rain', 'pads:crater', 'portal'],
  Mercury: ['pads:flare', 'rings:sun', 'skyjump', 'rain', 'pads:flare', 'rings:sun'],
  Venus: ['pads:geyser', 'drift', 'pads:geyser', 'bighill', 'portal', 'pads:geyser'],
  Mars: ['pads:devil', 'drift', 'skyjump', 'pads:devil', 'rain', 'loop'],
  Jupiter: ['vortex:storm', 'pads:cloud', 'rings:sun', 'vortex:storm', 'pads:cloud', 'skyway:high'],
  Saturn: ['ringride', 'islands', 'rings:star', 'drift', 'pads:crater', 'rings:star', 'portal', 'drift'],
  Uranus: ['islands', 'pads:mushroom', 'rain', 'rings:star', 'pads:mushroom', 'portal', 'drift'],
  Neptune: ['vortex:dark', 'islands', 'rain', 'pads:cloud', 'vortex:dark', 'portal', 'rings:star'],
  'The Galaxy': ['islands', 'rings:star', 'portal', 'vortex:hole', 'rain', 'pads:flare', 'portal'],
  'The Universe': ['islands', 'vortex:hole', 'portal', 'rings:star', 'pads:mushroom', 'vortex:hole', 'rain'],
};
function tourLevel(n) {
  if (n === tourSpan() - 1) return { ...LEVELS[LEVELS.length - 1], chunks: ['hint:GLUG THE WHOLE UNIVERSE!', ...LEVELS[LEVELS.length - 1].chunks], world: TOUR[TOUR.length - 1].world, name: 'Glug the Universe', tour: TOUR.length - 1, grav: 1 };
  const at = tourAt(n), pos = at.pos, ci = at.ci, k = at.k, LEN = at.len, c = TOUR[ci], space = c.country === 'Space', last = k === LEN - 1;
  const plan = (CITY_PLAN[c.city] || [])[k], src = (plan && plan.from && TOUR.find((t) => t.city === plan.from)) || c, hunt = plan ? plan.hunt : last ? { main: c.landmark, extras: SIGHTS[c.city] || [], sight: c.sight } : undefined;
  const first = Math.min(4, (space ? 2 : Math.min(2, Math.floor(pos / 8))) + (k > 1 ? k - 1 : 0)), top = Math.min(6, first + 2);
  const pool = ['pigeon', 'cat', 'person', 'taxi', 'house', 'apartment', 'tower'], d = (pos + k) % 2 ? 'L' : 'R', e = d === 'L' ? 'R' : 'L';
  const route = plan ? (plan.street ? [plan.street, plan.feel, plan.road || null, plan.lm] : plan.r != null && ROUTES[src.city] ? [...ROUTES[src.city][plan.r].slice(0, 3), plan.lm || ROUTES[src.city][plan.r][3]] : null) : (ROUTES[c.city] || [])[k];
  const chunks = [`hint:${k === 0 ? 'WELCOME TO ' + c.city.toUpperCase() + '!' : hunt ? 'GLUG ' + hunt.sight + '!' : route ? route[0].toUpperCase() : c.city.toUpperCase() + ' ' + (k + 1) + ' OF ' + LEN}`];
  if (plan && plan.hint) chunks.push(`hint:${plan.hint}`);
  if (plan && plan.seq) for (const c of plan.seq) chunks.push(c[0] === '@' ? `zone:${Math.min(6, first + +c.slice(1))}` : c); // a stage laid out by hand, piece by piece
  else for (let T = first; T <= top; T++) {
    chunks.push(`zone:${T}`);
    if (n === 0 && T === first) chunks.push('hint:ROLL OVER LITTLE THINGS!', `zone:${T}`, 'hint:GROW BIG. GLUG BIGGER!');
    if (route && !space) { // this street's own terrain
      let f = FEEL[route[1]][(T - first + k) % 4]; if (T === 0 && !['crowd', '^', 'v'].includes(f)) f = '^'; // nothing rough while the ball is tiny
      const one = (f) => f === '^' ? `turn:${d}` : f === 'v' ? `turn:${e}` : f === 'crowd' ? `crowd:${pool[Math.max(0, T - 1)]}` : f === 'traffic' ? (T >= 2 ? `traffic:${Math.min(5, T)}` : `crowd:${pool[Math.max(0, T - 1)]}`) : f === 'spiral' ? (T <= 3 ? `spiral:${d}` : 'skyway') : f === 'sbend' ? `sbend:${d}` : f;
      chunks.push(one(f));
      if ((T + k) % 3 === 0) chunks.push('key');
      // the street's signature piece, once more in the middle: a second hill on a hill road, a second flyover on a freeway...
      if (T === Math.max(2, first + 1)) chunks.push(one(SIGNATURE[route[1]]));
      if (plan && plan.mid && T === Math.max(2, first + 1)) chunks.push(...plan.mid);
      if (T > 0 && T < top) chunks.push(BIG_SET[(pos + k * 2 + T) % BIG_SET.length]); // a big set-piece every district: tunnels, trains, mega drops, rails, sky jumps
      continue;
    }
    let x = (pos * 3 + k * 5 + T + (pos === 6 ? 1 : 0)) % 6; if (T === 0) x = x % 2 ? 2 : 0; else if (T === 1 && x === 5) x = 4; // nothing rough while the ball is tiny
    chunks.push(x === 0 ? `turn:${d}` : x === 1 ? 'hill' : x === 2 ? `crowd:${pool[Math.max(0, T - 1)]}` : x === 3 ? 'ramp' : x === 4 ? `turn:${e}` : `traffic:${Math.max(2, Math.min(5, T))}`);
    if ((T + k) % 3 === 0) chunks.push('key');
    // every city level gets a jump and a freeway-style flyover or corkscrew down
    if (space) { // every planet plays differently: its own set-pieces, a new one each stage
      const G = SPACE_GIG[c.city] || SPACE_GIG.Space, step = T - first, pick = (i) => G[(i + k * 2) % G.length];
      chunks.push(...[].concat(pick(step * 2)), ...[].concat(pick(step * 2 + 1)));
    }
    if (!space && T > 0 && T < top) chunks.push(BIG_SET[(pos + k * 2 + T) % BIG_SET.length]);
    if (!space && T === first + 1) chunks.push('ramp');
    if (!space && T === first + 2) chunks.push(T <= 3 && (pos + k) % 2 ? `spiral:${d}` : 'skyway');
  }
  if (!(plan && plan.seq) && (top < 6 || space)) chunks.push(`zone:${top}`);
  if (plan && plan.end) chunks.push(...plan.end);
  let miniSight;
  { // every street ends at a landmark: one of the city's own smaller sights, built to this street's size; the city's big one waits in the last stage
    const gen = SMALL_LM[Math.min(6, top + k - 2)], pool = SIGHTS[src.city] && SIGHTS[src.city].length ? SIGHTS[src.city] : [src.landmark], own = (route && route[3]) || pool[k % pool.length];
    chunks.push(hunt ? `landmark:${hunt.main}` : own && THINGS[own] ? `landmark:${own}@${THINGS[gen].r}` : `landmark:${gen}`);
    miniSight = !hunt && own && THINGS[own] ? sightName(src.city, own) : undefined;
  }
  const def = { street: route && route[0], feel: route && route[1], grav: GRAV[c.city] || 1, highway: !!route && !space && (route[1] === 'freeway' || route[1] === 'raceway') && route[2] !== 'moon', steep: plan && plan.steep, ground2: plan && plan.ground, wild: !!route && (route[1] === 'jungle' || route[1] === 'savanna'), road: route && SURFACE[route[2]], decor: (plan && plan.decor) || (route && FEEL_DECOR[route[1]]), chaseText: plan && plan.chase, planet: space ? (PLANET_LOOK[c.city] || PLANET_LOOK.Space) : null, wave: !!(plan && plan.wave), rollIn: plan && plan.rollIn, beach: route ? route[1] === 'beach' : undefined,
    intro: k === 0 ? ci : undefined, world: src.world, name: `${placeName(c.city)} ${k + 1}/${LEN}`, place: c.city, chunks, lmCity: last ? c.city : undefined, signScene: !!(plan && plan.sign), local: [...new Set([...((plan && plan.local) || []), ...(LOCAL[c.city] || LOCAL[src.city] || []), ...(EXTRA_LOCAL[c.city] || [])])], lmSight: hunt ? hunt.sight : miniSight, hunt, start: [0.44, 0.6, 1, 1.6, 2.6][first], goal: Math.round([1, 2, 3.8, 7.2, 14, 28, 56][top] * (n === 0 ? 1.2 : 2.2)), tour: ci };
  if (def.planet) { const P = def.planet; def.local = P.local; def.decor = P.decor; def.road = [P.road, P.road]; def.ground2 = P.ground; def.highway = false; def.beach = false; } // a planet: open ground, its own colours and creatures
  return def;
}
/** cities whose last level sits before level index `upTo` in the current play order */
export function citiesCleared(upTo) {
  const done = [], N = Math.min(upTo, totalLevels());
  for (let i = 0; i < N; i++) { const at = tourAt(i); if (at && at.k === at.len - 1) done.push(TOUR[at.ci].city); }
  return done;
}
export function getLevel(i) {
  if (i < tourSpan()) return tourLevel(i); // real cities only, in tour order
  let seed = i * 9973 + 17;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const top = 3 + Math.floor(rnd() * 4), start = [0.4, 0.6, 1, 1.6][Math.max(0, top - 3)];
  const chunks = [];
  let head = 0;
  const side = () => { const d = head > 0 ? 'R' : head < 0 ? 'L' : rnd() < 0.5 ? 'L' : 'R'; head += d === 'L' ? 1 : -1; return d; };
  const first = Math.max(0, top - 3);
  for (let T = first; T <= top; T++) {
    chunks.push(`zone:${T}`);
    const extra = ['hill', 'ramp', 'turn', 'sbend', 'traffic', 'crowd', 'zone'][Math.floor(rnd() * 7)];
    if (extra === 'turn') chunks.push(`turn:${side()}`);
    else if (extra === 'traffic' && T >= 1) chunks.push(`traffic:${Math.min(5, T)}`);
    else if (extra === 'crowd') { const pool = { 0: 'pigeon', 1: 'cat', 2: 'person', 3: 'car', 4: 'house', 5: 'apartment', 6: 'tower' }; chunks.push(`crowd:${pool[Math.max(0, T - 1)]}`); }
    else if (extra === 'zone') chunks.push(`zone:${T}`);
    else chunks.push(extra);
    if (rnd() < 0.3) chunks.push('key');
  }
  if (head !== 0) chunks.push(`turn:${head > 0 ? 'R' : 'L'}`);
  const lm = LANDMARKS[Math.min(LANDMARKS.length - 1, Math.max(0, top * 2 + Math.floor(rnd() * 3) - 3))];
  chunks.push(`landmark:${lm}`);
  return { world: i % 3, name: `Free Roll #${i + 1 - tourSpan()}`, chunks, start, goal: Math.round([1, 2, 3.8, 7.2, 14, 28, 56][top] * 2.5) };
}

// Secrets — Golden Snacks. Hidden in levels, in menus, and earned by mastery.
export const SECRETS = [
  { id: 'logo',    name: 'Golden Gumdrop',  where: 'Poke the title until it gives up' },
  { id: 'credits', name: 'Golden Crumb',    where: 'Somebody should read the credits' },
  { id: 'pet',     name: 'Golden High Five', where: 'Chad likes attention. A lot of it' },
  { id: 'stars1',  name: 'Golden Blossom',  where: 'Three stars on all of Kyoto' },
  { id: 'splat',   name: 'Golden Bandage',  where: 'Fall off 25 times. It builds character' },
  { id: 'gulp500', name: 'Golden Belly',    where: 'Glug 500 things in total' },
  { id: 'all',     name: 'Golden Orb',      where: 'Fill every page of the Glugpedia' },
];

// A few story slides before each city: [emoji, slide 1, slide 2]. A third slide (the goal) is added for every city.
const CITY_STORY = {
  'Los Angeles': ['🌴', 'Chad rolled into Los Angeles. Palm trees, sunshine, movie stars everywhere.', 'High on the hill, giant white letters spelled HOLLYWOOD. "Hmm," said Chad. "That should say MY name. And it looks DELICIOUS."'],
  'Las Vegas': ['🎰', 'Night fell and the desert lit up. Las Vegas! Lights so bright the ball glowed pink.', 'A man at a slot machine yelled "JACKPOT!" Chad yelled it louder, and glugged the slot machine.'],
  'San Francisco': ['🌉', 'San Francisco: hills so steep the ball rolled itself.', 'Fog rolled in. Chad rolled faster. Somewhere in the bay a very big ship was minding its own business.'],
  'Honolulu': ['🌺', 'Aloha! Chad landed in Honolulu with sand in his sneakers and a flower on the ball.', 'The volcano rumbled. Chad\'s tummy rumbled back. Only one of them was going to win.'],
  'Vancouver': ['🌲', 'Vancouver: tall trees, taller mountains, and rain that bounced right off the glass.', 'A snowy peak poked through the clouds. "That," said Chad, "looks like ice cream."'],
  'Toronto': ['🍁', 'Toronto! Everyone was SO polite. "Sorry," they said, as Chad glugged them.', 'One tower stood above the rest like a giant needle. Chad wanted to see what was at the top. From the inside.'],
  'New York': ['🗽', 'New York City! Yellow taxis honked. Pigeons stared. Nobody had time for a boy on a ball.', '"Hey, I\'m rollin\' here!" said Chad. Above it all stood the Empire Tower, the tallest snack in town.'],
  'Mexico City': ['🌮', '¡Hola, Mexico City! Music in the streets, colour on every wall, tacos on every corner.', 'Chad glugged the tacos first. Then he looked up at the Grand Palace and got a much bigger idea.'],
  'Rio': ['🎉', 'Rio! Drums, feathers and a carnival that never stopped.', 'Chad joined the parade. Then the parade joined Chad. Sugar Mountain was next on the menu.'],
  'Santiago': ['🏔️', 'Santiago sat in a bowl of mountains so big they wore snow all summer.', 'Chad looked at the Andes. The Andes looked at Chad. "Dessert," he decided.'],
  'Dublin': ['☘️', 'Dublin! Green hills, cosy houses and a fiddle playing somewhere.', 'Out on the harbour a lighthouse blinked. To Chad it looked like a very tall candle on a very wet cake.'],
  'Edinburgh': ['🏰', 'Edinburgh: cobbled streets, bagpipes, and a castle sitting on a rock like it owned the place.', '"Nobody has ever taken this castle!" said the guard. Chad had not come to take it. He had come to glug it.'],
  'London': ['💂', 'London! Red buses, black cabs and a very big clock.', 'It was tea time. Chad glugged the tea, the cup, the table, and went looking for the Giant Wheel.'],
  'Amsterdam': ['🌷', 'Amsterdam: skinny houses, a million bicycles and windmills waving hello.', 'Chad glugged one bicycle. Then nine hundred more. The canal boat started rowing faster.'],
  'Paris': ['🥐', 'Paris! Chad started with one croissant. Then the bakery. Then the street the bakery was on.', 'Over the rooftops stood the Iron Tower. "Ooh la la," said Chad. "Le snack."'],
  'Berlin': ['🥨', 'Berlin: giant pretzels, loud music and a TV tower like a ball on a stick.', 'A ball on a stick! Chad felt it was basically family. He was going to glug it anyway.'],
  'Moscow': ['🪆', 'Moscow! Snow on the onion domes, nesting dolls in every shop window, and buildings as big as mountains.', 'In Red Square stood a church that looked like a box of giant candy swirls. Chad licked his lips.'],
  'Cairo': ['🐪', 'Cairo. Sand to the edge of the sky, and at the edge of the sky, triangles.', 'The Great Pyramid had stood for four thousand years. It had never met Chad.'],
  'Jerusalem': ['🕊️', 'Jerusalem: golden stone, golden domes and walls older than anything Chad had ever rolled past.', 'He rolled in quietly, for once. Then his tummy growled, and the quiet was over.'],
  'Dubai': ['🏙️', 'Dubai rose out of the desert like somebody had planted skyscrapers and watered them.', 'The Tallest Tower in the world scratched the clouds. Chad cracked his knuckles.'],
  'Beijing': ['🐉', 'Beijing! Red lanterns, curly roofs and a dragon dancing down the street.', 'Chad glugged the dragon (it was paper) and rolled on toward the Forbidden Palace. Forbidden? We\'ll see.'],
  'Seoul': ['🎤', 'Seoul: neon signs, pop songs and fried chicken on every corner.', 'Chad learned one dance move. It was rolling. Seoul Tower watched nervously from its hill.'],
  'Tokyo': ['🗼', 'Tokyo! Neon everywhere, vending machines on every corner, cherry blossoms in the air.', 'Chad had never seen so many small, round, gluggable things. And above them all: the Sky Shrine.'],
  'Sydney': ['🦘', 'G\'day, Sydney! Sunshine, surfboards and a harbour full of boats.', 'A kangaroo hopped past. Chad hopped after it. The Harbour Ship blew its horn, which was a mistake.'],
  'Miami': ['🦩', 'Miami! Pink hotels, blue water and music spilling out of every doorway.', 'A flamingo stood on one leg and stared at Chad. Out in the bay, a cruise ship the size of a town blew its horn.'],
  'Nairobi': ['🦁', 'Nairobi: a big busy city with lions living right next door.', 'A giraffe looked down at Chad. Chad looked up at the giraffe. Behind it, far away, a mountain wore a hat of snow.'],
  'Manaus': ['🐒', 'Manaus: a city in the very middle of the biggest jungle on Earth.', 'Monkeys threw fruit at the ball. Chad glugged the fruit. Then he noticed a grand pink opera house, in the jungle, for no reason at all.'],
  'Rome': ['🍕', 'Rome! Scooters buzzed, fountains splashed and every street smelled of pizza.', 'Chad ate the pizza. Then he saw the Colosseum, a stadium two thousand years old, and felt like a gladiator.'],
  'Athens': ['🏛️', 'Athens! White marble, blue sky, and a rocky hill right in the middle of town.', 'On top of the hill stood the Parthenon. Chad climbed. The marble columns looked a lot like breadsticks.'],
  'Barcelona': ['⚽', 'Barcelona! Wavy buildings, a football on every corner and the sea at the end of the street.', 'Above the rooftops rose a church with spires like dripping sandcastles. Chad had never wanted a sandcastle so much.'],
  'Istanbul': ['🧿', 'Istanbul! One city on two continents, with a bazaar bigger than most towns.', 'Chad rolled out of the bazaar with a magic lamp in his ball. Ahead was a great dome, older than almost anything.'],
  'Petra': ['🐪', 'Petra! Pink cliffs, hot sand and a secret canyon just wide enough for a camel.', 'At the end of the canyon a whole temple was carved into the rock. Chad wondered if rock tasted like strawberry.'],
  'Agra': ['🐘', 'Agra! Rickshaws, marigolds and an elephant who did not move over for anyone.', 'Across the river something white was glowing. A palace of marble, built for love. Chad loved it already.'],
  'Siem Reap': ['🐒', 'Siem Reap! Warm rain, loud frogs and monkeys who wanted Chad\'s snacks.', 'Out of the jungle rose five stone towers. The biggest temple in the world. Chad\'s tummy rumbled like thunder.'],
  'Cusco': ['🦙', 'Cusco! Thin air, bright blankets and llamas with opinions.', 'High in the clouds sat a lost city on a mountain. Chad took a deep breath and started rolling uphill.'],
  'Yucatán': ['🦜', 'Yucatán! Jungle on both sides and parrots shouting directions.', 'In a clearing stood a stone pyramid with 365 steps, one for every day. Chad planned to eat it in one.'],
  'Stonehenge': ['🐑', 'Salisbury Plain! Green hills, grey skies and more sheep than people.', 'In the middle of a field stood a ring of giant stones. Nobody knows who put them there. Chad knew where they were going.'],
  'Grand Canyon': ['🌵', 'Arizona! Red rock, tumbleweeds and a road that went on forever.', 'Then the ground just stopped. A canyon a mile deep. Chad looked down and thought: that is a very big bowl.'],
  'Niagara Falls': ['🌈', 'Niagara! Chad could hear the roar from miles away, and the air was full of rainbows.', 'A river fell off a cliff, all day, every day. Chad opened wide. It was the biggest drink he had ever seen.'],
  'Mount Fuji': ['🗻', 'The road to Fuji! Cherry blossom fell like snow and a deer bowed politely.', 'Ahead was a perfect mountain with a white hat. Chad thought it looked exactly like a giant rice ball.'],
  'Mount Everest': ['🏔️', 'The Himalayas! Prayer flags flapped and the air got thinner with every roll.', 'There it was: the top of the world. Chad had eaten cities. He had never eaten anything this tall.'],
  'Victoria Falls': ['🦓', 'The Zambezi! Zebras, elephants and a cloud of mist rising out of the ground.', 'Local people call it the Smoke That Thunders. Chad called it lunch, with a drink included.'],
  'Great Barrier Reef': ['🐢', 'Queensland! Warm sea, white sand and a turtle who waved a flipper.', 'Under the water was a city of coral, so big you can see it from space. Chad took a very deep breath.'],
  'Mercury': ['🔥', 'The Sun was close enough to touch. Mercury sizzled like a frying pan.', 'Chad rolled fast so his ball would not melt. Everything tasted a little toasted.'],
  'Venus': ['☁️', 'Venus glowed gold under thick, swirling clouds. It smelled like a struck match.', 'Volcanoes rumbled everywhere. Chad counted a thousand and got hungry at ten.'],
  'Mars': ['🔴', 'Red dust as far as Chad could see. Little rovers trundled about taking pictures of rocks.', 'One rover took a picture of Chad. Chad took the rover.'],
  'Jupiter': ['🌀', 'Jupiter was so big that Chad felt like a crumb again. Storms the size of whole worlds spun past.', '"Finally," said Chad, "a planet that is a proper meal."'],
  'Saturn': ['🪐', 'Saturn wore its rings like a hat brim. Billions of ice chunks, sparkling, going round and round.', 'Chad rolled along the rings like a marble in a groove. Crunch, crunch, crunch.'],
  'Uranus': ['🧊', 'Uranus rolled around the Sun on its side, like a ball. Chad liked it straight away.', 'It was so cold that his breath fell to the ground and broke.'],
  'Neptune': ['🌊', 'The last planet. Deep blue, far from the Sun, with the fastest winds anywhere.', 'The wind pushed Chad along so fast he barely had to roll. He opened wide and let it blow the snacks in.'],
  'Space': ['🚀', 'There was nothing left on Earth to glug. So Chad looked up.', 'One very big bounce later, he was rolling across the stars. The Moon looked like cheese. It always had.'],
  'The Galaxy': ['🌌', 'Planets. Comets. Whole spinning worlds, all of them round, all of them gluggable.', 'Chad glugged a comet like a candy and rolled on, deeper into the Galaxy.'],
  'The Universe': ['✨', 'This was it. Everything there is, was, or ever will be.', 'A regular boy who wanted to glug the whole world took a deep breath... and opened wide.'],
};
// A little true history of each city, why Chad wants to glug it, and what he says when it is all inside the ball.
const CITY_LORE = {
  'Los Angeles': ['In 1781 Los Angeles was a tiny farming village of just 44 settlers. Then the movie cameras arrived, and it became the city of stars.', 'Why glug it? Chad wants to be famous. And nobody forgets the boy who ate Hollywood.', 'The sign was gone. The stars were inside the ball. Chad was, at last, the biggest name in town.'],
  'Las Vegas': ['Las Vegas means "the meadows". In 1905 it was a dusty railroad stop in the desert. Then somebody switched on the lights.', 'Why glug it? Every light in Vegas is shaped like a candy. Chad counted.', 'The Strip went dark. Somewhere inside the ball, a slot machine paid out.'],
  'San Francisco': ['In 1849 people found gold nearby, and a sleepy port turned into a boomtown almost overnight. The cable cars have climbed its hills since 1873.', 'Why glug it? A city built on a gold rush must taste like treasure.', 'The fog cleared. The bridge was missing. Chad burped, and it sounded like a foghorn.'],
  'Honolulu': ['Honolulu means "sheltered harbour". Hawaiian kings and queens ruled from here, in the only royal palace in the United States.', 'Why glug it? An island is just a snack with a beach round it.', 'The volcano was quiet now. It was also inside a boy. Aloha means goodbye, too.'],
  'Vancouver': ['Vancouver began in the 1860s as a sawmill town called Gastown, named after a chatty saloon keeper known as Gassy Jack.', 'Why glug it? Mountains on one side, ocean on the other. It is basically a sandwich.', 'The snowy peak was gone. Chad had brain freeze for a week.'],
  'Toronto': ['Toronto used to be called York. In 1834 it took back an older name, and grew into the biggest city in Canada.', 'Why glug it? Nobody here will complain. They will say sorry and hold the door.', '"Sorry," said Toronto, from inside the ball. Chad felt very welcome.'],
  'New York': ['In 1624 Dutch settlers built a little town called New Amsterdam. Forty years later the English renamed it New York. It never slept again.', 'Why glug it? They call it the Big Apple. Chad takes names very seriously.', 'The city that never sleeps was finally having a nap. Inside Chad.'],
  'Mexico City': ['Seven hundred years ago the Aztecs built a great city here on an island in a lake. Mexico City stands right on top of it.', 'Why glug it? Two cities stacked on top of each other. That is a layer cake.', 'The Golden Angel was gone. The mariachi band kept playing, slightly muffled.'],
  'Rio': ['Portuguese sailors arrived in January 1502 and thought the bay was a river. So they named it Rio de Janeiro: the River of January.', 'Why glug it? A whole city named by mistake deserves to be eaten on purpose.', 'Sugar Mountain was exactly as sweet as it sounded. The carnival carried on inside the ball.'],
  'Santiago': ['Santiago was founded in 1541 at the foot of the Andes, the longest mountain range in the world.', 'Why glug it? The longest mountains in the world. Chad likes a long lunch.', 'One Andes peak down. Only about seven thousand kilometres of mountains to go.'],
  'Dublin': ['Vikings sailed up the river and settled here almost 1,200 years ago. The name Dublin means "black pool".', 'Why glug it? Vikings picked this spot. Vikings knew a good feast when they saw one.', 'The harbour light went out. The fiddle, somehow, was still playing.'],
  'Edinburgh': ['Edinburgh Castle sits on the plug of a volcano that went quiet 350 million years ago. Kings and queens have lived on that rock for a thousand years.', 'Why glug it? A castle on a volcano. It is a cupcake with a cherry on top.', 'For a thousand years nobody took the castle. Chad did it before tea.'],
  'London': ['The Romans built a town here almost 2,000 years ago and called it Londinium. It has been growing ever since.', 'Why glug it? Two thousand years of baking. London must be done by now.', 'The big clock chimed one last time. From now on, Chad would tell London the time.'],
  'Amsterdam': ['Amsterdam started as a fishing village with a dam on the River Amstel. In the 1600s its people dug the canals, ring by ring.', 'Why glug it? The canals make rings, like a giant onion. Chad wants to peel it.', 'No boats. No bikes. Just one very round boy, floating gently down a canal.'],
  'Paris': ['Paris began more than 2,000 years ago on a little island in the River Seine, home of a tribe called the Parisii.', 'Why glug it? The city of bread, cheese and cake. Chad did not need a second reason.', 'The Iron Tower was gone. Paris shrugged. Chad shrugged back, very Frenchly.'],
  'Berlin': ['Berlin is nearly 800 years old. For 28 years a wall cut the city in two, until the people pulled it down in 1989.', 'Why glug it? Berlin put itself back together once already. It can handle Chad.', 'The TV tower was off the air. Tonight\'s programme: the inside of a ball.'],
  'Moscow': ['Saint Basil\'s Cathedral was finished in 1561. Its nine colourful onion domes look like swirls of ice cream.', 'Why glug it? Nobody can eat just one nesting doll. Chad wants the whole set, and the cathedral too.', 'Saint Basil\'s was gone. Red Square was very, very quiet.'],
  'Cairo': ['Cairo was founded in the year 969. But the pyramids next door at Giza are far older: about 4,500 years.', 'Why glug it? The pyramids are the oldest leftovers on Earth. Somebody has to finish them.', 'Four and a half thousand years of history, gone in one gulp. It tasted of sand.'],
  'Jerusalem': ['Jerusalem is one of the oldest cities in the world: about 5,000 years old, and special to people of three great religions.', 'Why glug it? Chad will be gentle. He just wants to see what 5,000 years tastes like.', 'The old walls were safe inside the ball. Chad promised to keep them very carefully.'],
  'Dubai': ['Not long ago Dubai was a small village of fishermen and pearl divers. Then, in 1966, they found oil, and towers shot up from the sand.', 'Why glug it? They built the tallest tower in the world. That is a dare.', 'The tallest tower in the world was now the tallest tower in Chad.'],
  'Beijing': ['Beijing has been China\'s capital for most of 800 years. Its Forbidden City, finished in 1420, has nearly a thousand buildings.', 'Why glug it? Somebody told Chad it was forbidden.', 'The Forbidden Palace was not forbidden any more. It was lunch.'],
  'Seoul': ['Seoul became the capital of Korea in 1394. Parts of the old city wall still wind over the hills around it.', 'Why glug it? Chad heard the food here is the best in the world. He is checking.', 'Seoul Tower was gone. The pop songs played on, with a bit more echo.'],
  'Tokyo': ['Tokyo was once a little fishing village called Edo. In 1868 it was renamed Tokyo, the "eastern capital", and became one of the biggest cities on Earth.', 'Why glug it? The biggest city on Earth is the biggest bite on Earth.', 'The Red Tower went down like a toothpick. Tokyo was delicious, and very neatly packed.'],
  'Sydney': ['The Gadigal people have lived around this harbour for tens of thousands of years. Ships from Britain arrived in 1788, and the city grew up round the water.', 'Why glug it? It is at the bottom of the world. Chad wants to finish his plate.', 'The harbour was empty. The kangaroo was fine. It had hopped inside on purpose.'],
  'Miami': ['Miami became a city in 1896, thanks to a businesswoman named Julia Tuttle who talked the railroad into coming south. It is the only big American city founded by a woman.', 'Why glug it? Everything here is the colour of ice cream.', 'The cruise ship was gone. All 3,000 passengers agreed the view was better from inside the ball.'],
  'Nairobi': ['Nairobi began in 1899 as a railway camp. Its name comes from Maasai words meaning "cool water". Lions, giraffes and rhinos still live in a park at the edge of town.', 'Why glug it? Chad has always wanted to go on safari. He just does it differently.', 'The snowy mountain was gone. The lions were not worried. They had the best seats in the ball.'],
  'Manaus': ['Manaus sits deep in the Amazon rainforest. In the 1800s rubber made it so rich that it built a grand opera house in the jungle, opened in 1896.', 'Why glug it? The biggest jungle in the world is the biggest salad in the world.', 'The opera house was inside the ball. If you listened closely, you could still hear the singing.'],
  'Rome': ['Legend says Rome was founded in 753 BC by two brothers raised by a wolf. The Colosseum opened in AD 80 and held 50,000 cheering people.', 'Why glug it? Rome was not built in a day. Chad can eat it in one.', 'The Colosseum was gone. Somewhere inside the ball, 50,000 people were still cheering.'],
  'Athens': ['Athens is one of the oldest cities in the world. The Parthenon was built on its hill nearly 2,500 years ago, for the goddess Athena.', 'Why glug it? Those columns look exactly like breadsticks.', 'The hill was empty. Athena would understand. Probably.'],
  'Barcelona': ['Work on the Sagrada Família began in 1883. More than 140 years later, it is still not finished.', 'Why glug it? If they never finish it, somebody else has to.', 'The Sagrada Família was finished at last. By Chad.'],
  'Istanbul': ['Istanbul has had three names: Byzantium, Constantinople and Istanbul. Its great dome, the Hagia Sophia, is almost 1,500 years old.', 'Why glug it? A city on two continents is a two-course meal.', 'Europe was inside the ball. So was Asia. Chad felt very worldly.'],
  'Petra': ['The Nabataean people carved Petra out of pink rock over 2,000 years ago. Then the city was lost to most of the world for hundreds of years.', 'Why glug it? A lost city. Finders keepers.', 'Petra was lost again. This time, it was inside Chad.'],
  'Agra': ['An emperor named Shah Jahan built the Taj Mahal for his wife, Mumtaz Mahal. About 20,000 workers spent around 20 years building it.', 'Why glug it? It is white, shiny and smooth, like the world\'s biggest sugar cube.', 'The marble palace was gone. Chad felt full of love. And marble.'],
  'Siem Reap': ['Angkor Wat was built in the 1100s by King Suryavarman II. It is the biggest religious building on Earth.', 'Why glug it? Five towers that look like pine cones. Chad loves pine cones.', 'The jungle was very quiet. Even the monkeys were impressed.'],
  'Cusco': ['Cusco was the capital of the Inca Empire. Around 1450 the Incas built Machu Picchu high on a mountain, and the outside world only heard of it in 1911.', 'Why glug it? A city in the clouds must taste like cotton candy.', 'The lost city was lost again. The llamas did not seem to mind.'],
  'Yucatán': ['The Maya built Chichén Itzá over 1,000 years ago. Twice a year, the shadows on its steps look like a giant snake sliding down.', 'Why glug it? A snake made of shadows. Chad wanted to catch it.', '365 steps, one gulp. Chad did not even need the stairs.'],
  'Stonehenge': ['Stonehenge was built about 5,000 years ago. Some of its stones were dragged all the way from Wales, more than 200 km away.', 'Why glug it? Nobody knows what it is for. Chad has a guess.', 'Mystery solved. Stonehenge was a snack all along.'],
  'Grand Canyon': ['The Colorado River spent millions of years carving the Grand Canyon. It is over 400 km long and more than a mile deep.', 'Why glug it? It is a hole. Chad wants to see if he can eat a hole.', 'He could. Arizona was very flat now.'],
  'Niagara Falls': ['Niagara Falls is about 12,000 years old. In 1901 a 63-year-old teacher named Annie Taylor went over it in a barrel, and lived!', 'Why glug it? If a barrel can do it, so can a ball.', 'The river stopped falling. Chad sloshed when he rolled.'],
  'Mount Fuji': ['Mount Fuji is Japan\'s tallest mountain, 3,776 metres high. It is a volcano, and the last time it erupted was in 1707.', 'Why glug it? It looks exactly like a giant rice ball.', 'It was a rice ball. A very, very big one.'],
  'Mount Everest': ['Everest is the tallest mountain on Earth, 8,849 metres high. Tenzing Norgay and Edmund Hillary first reached the top in 1953.', 'Why glug it? Everyone climbs it. Chad wants to be the first to eat it.', 'The top of the world was now the inside of Chad. He had a little snow on his chin.'],
  'Victoria Falls': ['Victoria Falls is nearly twice as tall as Niagara. Local people named it Mosi-oa-Tunya: the Smoke That Thunders.', 'Why glug it? Smoke that thunders. Chad has never eaten thunder.', 'The thunder was gone. Chad hiccuped, and it rumbled.'],
  'Great Barrier Reef': ['The Great Barrier Reef is the biggest thing on Earth made by living creatures: tiny coral animals, building it for thousands of years.', 'Why glug it? It is so big you can see it from space. Chad wants to see it from inside.', 'The fish waved goodbye. Then they followed it into the ball.'],
  'Mercury': ['Mercury is the smallest planet and the closest to the Sun. One day there lasts longer than its whole year.', 'Why glug it? It is small, round and warm, like a fresh dumpling.', 'Chad swallowed the hottest little planet and burped a puff of steam.'],
  'Venus': ['Venus spins backwards, so the Sun rises in the west. It is the hottest planet, hotter even than Mercury.', 'Why glug it? It is covered in volcanoes, and Chad has always wanted to eat a hot one.', 'One gulp, and the hottest planet went down like soup.'],
  'Mars': ['Mars is red because its dust is full of rust. It has the tallest volcano of any planet, three times higher than Mount Everest.', 'Why glug it? A volcano that tall is basically a giant ice cream cone.', 'The Red Planet was gone. The rovers sent one last photo, from the inside.'],
  'Jupiter': ['Jupiter is the biggest planet. More than a thousand Earths could fit inside it, and its red storm has been spinning for hundreds of years.', 'Why glug it? It is the biggest thing on the menu. Chad did not come this far for a snack.', 'It took three gulps. The biggest planet in the sky was now the biggest thing in the ball.'],
  'Saturn': ['Saturn\'s rings are made of ice and rock, some pieces as small as sand and some as big as houses. The planet is so light it would float in a bathtub.', 'Why glug it? It comes with its own plate.', 'Chad slurped up the rings like noodles and swallowed the rest whole.'],
  'Uranus': ['Uranus is tipped right over and spins on its side. Scientists think it may rain diamonds deep inside.', 'Why glug it? Diamonds. It rains DIAMONDS.', 'The sideways planet rolled into the ball and kept on rolling.'],
  'Neptune': ['Neptune is so far away it takes 165 years to go once round the Sun. Its winds blow faster than a jet plane.', 'Why glug it? It is the last one left. You always finish your planets.', 'The whole solar system was inside the ball now. Chad looked further out.'],
  'Space': ['The Moon is about four and a half billion years old. People first walked on it in 1969 and left their footprints behind.', 'Why glug it? Earth is finished. And the Moon has always looked like cheese.', 'It was not cheese. Chad ate it anyway.'],
  'The Galaxy': ['Our galaxy, the Milky Way, has more than a hundred billion stars. Our Sun is just one of them.', 'Why glug it? It is called the MILKY Way. Chad brought a straw.', 'A hundred billion stars, and now they all twinkled inside one glass ball.'],
  'The Universe': ['The universe began 13.8 billion years ago, smaller than a crumb. It has been getting bigger ever since.', 'Why glug it? It started small and grew huge. Chad knows exactly how that feels.', 'And that was everything. Chad looked around for something else to glug. There was only Chad.'],
};
// one scene before each street, by what the road does there
const FEEL_SCENE = {
  surf: ['🏄', 'The biggest wave anyone had ever seen was rolling in. Everybody ran away from it. Chad grabbed a surfboard and rolled straight up it.'],
  beach: ['🏖️', 'Sand, surf and snacks left lying on towels. Chad took a deep breath of sea air and aimed for the beach.'], freeway: ['🛣️', 'Cars as far as he could see, all in a hurry. Chad was in a hurry too. He was just rounder.'],
  hills: ['⛰️', 'The road climbed up and tumbled down. Good. A ball loves a hill.'], downhill: ['🎢', 'It was downhill all the way. Chad did not need to push. He only needed to steer. Mostly.'],
  bridge: ['🌉', 'A great bridge stretched over the water. Chad wondered how it would look from underneath. Then from inside.'], downtown: ['🏙️', 'Tall buildings, busy streets, everybody looking at their phones. Nobody saw him coming.'],
  winding: ['🌀', 'The road twisted like spaghetti. Chad was suddenly very hungry.'], market: ['🧺', 'Stalls piled high with things to eat. And things that were not for eating. Chad did not see the difference.'],
  desert: ['🏜️', 'Nothing but dust, heat and a road going on forever. Somewhere out there, something big was waiting.'], park: ['🌳', 'Grass, ducks, people having picnics. It was peaceful. It would not stay peaceful.'],
  savanna: ['🦒', 'Golden grass to the edge of the sky, and herds of everything. Chad had never seen so much lunch standing in one place.'],
  jungle: ['🌴', 'Vines, mud and noises in the trees. Something in there was watching Chad. Chad was watching it back.'],
};
export const cityLook = (city) => LOOK[city] || null;
const FEEL_GROUND = { beach: 0xe6d1a2, desert: 0xdcc27a, savanna: 0xd8b860, jungle: 0x2f9e4f, park: 0x6cc76a };
export const feelLook = (feel, surface) => ({ decor: FEEL_DECOR[feel], road: SURFACE[surface], ground: FEEL_GROUND[feel] });
// one scene before each of the home-town levels: [things in the picture, caption]
const HOME_SCENE = {
  'First Roll': [['candy', 'duck', 'cat', 'flower'], 'Chad\'s very first roll. The ball was small. The candy on the pavement was smaller. That was all he needed to know.'],
  'Cat Street': [['cat', 'cat', 'dog', 'cat'], 'Cat Street had forty cats and one very loud dog. The cats ran. Chad rolled faster.'],
  'Down the Hill': [['vending', 'cat', 'scooter', 'duck'], 'At the bottom of the hill stood a vending machine full of fizzy drinks. Chad did not have any coins. He had a better plan.'],
  'Market Day': [['person', 'kiosk', 'apple', 'kid'], 'Market day! Buns, fruit and people shouting prices. Nobody was selling a snack kiosk, but Chad wanted one.'],
  'Blossom Park': [['sakura', 'person', 'duck', 'bench'], 'Pink petals drifted over Blossom Park. A statue of the town mascot smiled at everyone. It would not be smiling for long.'],
  'Rush Hour': [['taxi', 'car', 'scooter', 'bus'], 'Rush hour downtown. Everybody was stuck in traffic. Chad was about to un-stick them.'],
  'Neon Nights': [['taxi', 'vending', 'person', 'car'], 'The signs came on and the whole street glowed. Chad glowed too. Mostly from all the lamps inside the ball.'],
  'Big Parade': [['mascot', 'person', 'person', 'mascot'], 'A parade! Drums, mascots and a marching band. Chad joined at the back and finished at the front, with everyone inside.'],
  'Downhill Dash': [['car', 'taxi', 'shrine', 'bus'], 'One steep street, a quiet shrine at the bottom and no brakes. Chad had never owned brakes.'],
  'Village to Skyline': [['cat', 'cow', 'house', 'car'], 'It began in a sleepy village with one cat on a wall. It would end among the skyscrapers. It was going to be a long day.'],
  'Harbor Run': [['whale', 'ship', 'person', 'car'], 'The harbour smelled of salt and chips. Out past the pier, a lighthouse blinked. Chad blinked back.'],
  'Lighthouse Hill': [['lighthouse', 'car', 'bus', 'house'], 'Up on the hill the lighthouse was gone, mysteriously. Down in the bay sat a ship, big, shiny and next.'],
  'Big Wheel': [['apartment', 'bus', 'house', 'ferris'], 'The big wheel turned slowly over the rooftops. Chad thought it looked like a doughnut on a stand.'],
  'Skyline': [['tower', 'apartment', 'bus', 'house'], 'Towers of glass, right up into the clouds. Chad looked at the whole skyline and saw a row of biscuits.'],
  'Duck Pond Dash': [['duck', 'duck', 'cat', 'cow'], 'The ducks had the pond to themselves. Then a boy on a ball came over the hill, and the ducks had a problem.'],
  'Taxi Tango': [['taxi', 'taxi', 'car', 'taxi'], 'Every taxi in town, honking in time. Chad did not know the steps. He just glugged the dancers.'],
  'Mascot Mayhem': [['mascot', 'mascot', 'person', 'castle'], 'It was the mascots\' day out at the castle. Big fluffy heads everywhere. They never saw him coming.'],
  'Whale Watch': [['whale', 'ship', 'whale', 'lighthouse'], 'People had come to watch the whales. The whales had come to watch the people. Chad had come for both.'],
  'Mountain Muncher': [['mountain', 'apartment', 'tower', 'house'], 'There comes a day in every boy\'s life when he looks at a mountain and thinks: I could eat that.'],
  'Swallow the World': [['mountain', 'tower', 'ship', 'stadium'], 'There was only one thing left that was bigger than Chad. He was standing on it.'],
};
/** slides for one level of a city tour: the city's story on its first level, then a scene for each street */
export function levelStory(i) {
  const d = getLevel(i);
  if (d.tour === undefined) {
    const hs = HOME_SCENE[d.name]; if (!hs) return [];
    const w = WORLDS[d.world] || WORLDS[0], hx = (n) => '#' + n.toString(16).padStart(6, '0'), lm = (d.chunks.find((c) => c.startsWith('landmark:')) || '').slice(9);
    return [{ emoji: '📖', title: d.name, cap: hs[1], sky: `linear-gradient(${hx(w.sky[0])}, ${hx(w.sky[1])})`, art: { k: 'home', world: d.world, things: hs[0], lm, street: d.name } }];
  }
  const c = TOUR[d.tour], w = WORLDS[c.world], hex = (n) => '#' + n.toString(16).padStart(6, '0'), sky = `linear-gradient(${hex(w.sky[0])}, ${hex(w.sky[1])})`;
  const out = d.intro !== undefined ? cityStory(d.intro) : [];
  const sc = d.street && FEEL_SCENE[d.feel];
  if (sc) out.push({ emoji: sc[0], title: d.street, cap: `${d.street}. ${sc[1]}`, sky, art: { k: 'street', ci: d.tour, feel: d.feel, street: d.street, surface: ((ROUTES[c.city] || []).find((r) => r[0] === d.street) || [])[2] } });
  if (!out.length) { // every stage gets its own little scene before it starts
    const n = (i * 7 + 3) % 6, place = placeName(c.city), hunt = d.hunt, planet = c.country === 'Space';
    const lines = hunt ? [`Somewhere out there stood ${hunt.sight}. Chad could smell it. He licked his lips and rolled in a big hungry circle.`, `The locals said nobody could glug ${hunt.sight}. Chad said nothing. He was already rolling.`, `${hunt.sight}, right in the middle of everything. Chad circled it once. Then twice. Then he started to grow.`, `Chad had saved the best for last. ${hunt.sight} was waiting for him in the middle of the square.`, `A crowd gathered around ${hunt.sight}. Chad liked crowds. Crowds were snacks.`, `The map said ${hunt.sight}. Chad's tummy said YES.`]
      : planet ? [`${place}. No roads, no rules, just strange things floating about. Chad rolled out of the rocket and grinned.`, `Something on ${place} was looking at Chad. It had one eye and a lot of legs. Chad looked back. Then he glugged it.`, `The ground of ${place} hummed under the ball. Chad felt lighter here. He felt hungrier too.`, `Stage ${d.name.split(' ').pop()} of ${place}. The aliens had heard about Chad. They were not ready.`, `${place} was weird, wild and wobbly. Perfect for a ball with a big appetite.`, `Chad bounced off a crater, spun twice, and landed in a pile of alien snacks. ${place} was going to be fun.`]
      : [`Another street in ${place}, another pile of things nobody was watching. Chad picked up speed.`, `The people of ${place} went about their day. They had no idea a ball was coming.`, `Chad stopped for a breath at the top of the street. ${place} stretched out below him. It looked delicious.`, `"Small things first," Chad said to himself. "Then the big ones. Then the REALLY big ones."`, `A pigeon looked at Chad. Chad looked at the pigeon. Only one of them would still be outside in a minute.`, `${place}, stage ${d.name.split(' ').pop()}. Chad cracked his knuckles, which is hard to do inside a ball.`];
    out.push({ emoji: hunt ? '🎯' : planet ? '👽' : '🏃', title: d.name, cap: lines[n], sky, art: { k: 'street', ci: d.tour, feel: d.feel || (planet ? 'space' : 'downtown'), street: d.street || place } });
  }
  return out;
}
/** the ending scene of a city, after its landmark is glugged */
export function cityOutro(ci) {
  const c = TOUR[ci], lore = CITY_LORE[c.city]; if (!lore) return [];
  const w = WORLDS[c.world], hex = (n) => '#' + n.toString(16).padStart(6, '0'), sky = `linear-gradient(${hex(w.sky[0])}, ${hex(w.sky[1])})`, s = CITY_STORY[c.city];
  return [{ emoji: '😋', title: `${c.city}: glugged!`, cap: lore[2], sky, art: { k: 'outro', ci } }, { emoji: '🧳', title: 'Onward!', cap: `${c.city} was inside the ball now. Chad wiped his mouth, looked at the map, and rolled on.`, sky, art: { k: 'onward', ci } }];
}
/** story slides for tour stop ci: [{emoji, title, cap, sky}] */
/* what the last stage there really asks for (Japan ends on Mount Fuji, not on Tokyo Tower) */
function lastSight(c) { const p = CITY_PLAN[c.city], z = p && p[p.length - 1]; return (z && z.hunt && z.hunt.sight) || c.sight; }
export function cityStory(ci) {
  const c = TOUR[ci], s = CITY_STORY[c.city]; if (!s) return [];
  const w = WORLDS[c.world], hex = (n) => '#' + n.toString(16).padStart(6, '0'), sky = `linear-gradient(${hex(w.sky[0])}, ${hex(w.sky[1])})`;
  const lore = CITY_LORE[c.city];
  return [{ emoji: s[0], title: c.city, cap: s[1], sky, art: { k: 'arrive', ci } }, ...(lore ? [{ emoji: '📜', title: `${c.city}: a little history`, cap: lore[0], sky, art: { k: 'history', ci, old: c.country !== 'Space' } }] : []), { emoji: s[0], title: c.city, cap: s[2], sky, art: { k: 'meet', ci } }, ...(lore ? [{ emoji: '🤤', title: 'Why glug it?', cap: lore[1].replace(/^Why glug it\? /, ''), sky, art: { k: 'why', ci } }] : []),
    { emoji: '🔮', title: c.city, cap: `${cityLen(ci)} levels. Start small, grow huge, and on the last one glug ${lastSight(c)}!`, sky, art: { k: 'goal', ci } }];
}
export const COMIC = [
  { img: 'comic_1', art: { k: 'intro', step: 0, world: 0 }, cap: 'Chad was a regular kid. Regular house. Regular dog. Regular Tuesday.' },
  { img: 'comic_2', art: { k: 'intro', step: 1, world: 0 }, cap: 'Then one night he looked up and thought: "I want to glug the WHOLE WORLD."' },
  { img: 'comic_3', art: { k: 'intro', step: 2, world: 0 }, cap: 'Right then a MAGIC ball fell out of the sky. Why? Who knows. He’s Chad.' },
  { img: 'comic_4', art: { k: 'intro', step: 3, world: 0 }, cap: 'Every glug makes the ball bigger. Candy. Cats. Cars. Cities. Let’s ROLL!' },
];

/** Saves from before the made-up starter streets were removed: move level numbers, stars and medals onto the real-city tour. */
export function migrateTourOnly(save) {
  if (save.tourOnly) return; save.tourOnly = true;
  const N = LEVELS.length, picked = FC >= 0;
  const map = (i) => (picked ? (i < TOUR_LEN ? i : i < TOUR_LEN + N ? null : i - N) : (i < N ? null : i - N));
  const level = map(save.level || 0); save.level = level === null ? (picked ? Math.min(save.level, TOUR_LEN) : 0) : level;
  for (const key of ['stars', 'medals', 'bestT']) { const o = save[key]; if (!o || typeof o !== 'object') continue; const out = Array.isArray(o) ? [] : {};
    for (const k of Object.keys(o)) { const j = map(+k); if (j !== null && !isNaN(j)) out[j] = o[k]; } save[key] = out; }
}

/** The Hollywood sign cut scene, played once after the sign stage. */
export function signStory(ci) {
  const w = WORLDS[TOUR[ci].world], hex = (n) => '#' + n.toString(16).padStart(6, '0');
  return [{ emoji: '🎬', title: 'HOLLYWOOD? Nah.', cap: 'Chad rolled up the hill, glugged five big letters, and dropped in four of his own. From now on that sign says CHADWOOD.', sky: `linear-gradient(${hex(w.sky[0])}, ${hex(w.sky[1])})`, art: { k: 'chadwood', ci } }];
}
/** Saves from before Los Angeles got its fifth stage: every level after LA moves up by one. */
export function migrateLaFive(save) {
  if (save.laFive) return; save.laFive = true;
  const old = (() => { let n = 0; for (const ci of tourOrder()) { if (TOUR[ci].city === 'Los Angeles') return n; n += 4; } return -1; })(); if (old < 0) return;
  const cut = old + 4, map = (i) => (i >= cut ? i + 1 : i);
  if ((save.level || 0) >= cut) save.level = map(save.level);
  for (const key of ['stars', 'medals', 'bestT']) { const o = save[key]; if (!o || typeof o !== 'object') continue; const out = Array.isArray(o) ? [] : {}; for (const k of Object.keys(o)) out[map(+k)] = o[k]; save[key] = out; }
}

/** The first time a city is finished: Chad finds a Clanker seed and the Clanker Garden opens. */
export function gluggletStory(ci) {
  const w = WORLDS[TOUR[ci].world], hex = (n) => '#' + n.toString(16).padStart(6, '0'), sky = `linear-gradient(${hex(w.sky[0])}, ${hex(w.sky[1])})`, green = 'linear-gradient(#7fd0ff, #d8ffd0)';
  return [{ emoji: '😎', title: 'Chad glugged the WHOLE city!', cap: 'Not one tower left. Chad puffed out his chest. He had never felt so proud, or so full.', sky, art: { k: 'gluglet', ci, step: 'proud' } },
    { emoji: '🌱', title: 'Something in his pocket...', cap: 'Chad patted his pocket. Out came a tiny glowing seed with a little metal bolt on it. It went "beep." Then it went "meow."', sky, art: { k: 'gluglet', ci, step: 'sprout' } },
    { emoji: '🤖', title: 'The Clanker Garden is open!', cap: 'Chad planted it, and up popped a Clanker: a little robot cat! Walk around the Garden as Chad, pick your Clankers up, pet them and feed them. Buy seeds at the Clanker Store, plant them and come back to pluck new Clankers. Race them to win tokens and balls for Chad!', sky: green, art: { k: 'gluglet', ci, garden: true } }];
}

/** Saves from before the tour was trimmed to the big famous places: keep the city you were on, drop the rest. */
export function migrateCityList(save) {
  if (save.cityList2) return; save.cityList2 = true;
  const names = TOUR.map((c) => c.city).filter((n) => n !== 'Moscow'), fcName = FC >= 0 ? TOUR[FC].city : null;
  const order = fcName ? [fcName, ...names.filter((n) => n !== fcName)] : names, len = (n) => (n === 'Los Angeles' ? 5 : 4);
  const at = (i) => { for (const n of order) { if (i < len(n)) return [n, i]; i -= len(n); } return null; };
  const cur = at(save.level || 0), cleared = new Set(); { let i = 0; for (const n of order) { if (i + len(n) <= (save.level || 0)) cleared.add(n); i += len(n); } }
  const map = (i) => { const p = at(i); if (!p || !ACTIVE.includes(p[0])) return null; const st = cityStart(p[0]); return st < 0 ? null : st + Math.min(p[1], cityLen(TOUR.findIndex((c) => c.city === p[0])) - 1); };
  let lvl = 0; for (const ci of tourOrder()) { const n = TOUR[ci].city; if (cur && n === cur[0]) { lvl += cur[1]; break; } if (!cleared.has(n)) break; lvl += cityLen(ci); }
  save.level = lvl;
  for (const key of ['stars', 'medals', 'bestT']) { const o = save[key]; if (!o || typeof o !== 'object') continue; const out = Array.isArray(o) ? [] : {}; for (const k of Object.keys(o)) { const j = map(+k); if (j !== null) out[j] = o[k]; } save[key] = out; }
}

// ---- free travel: places are picked on the globe, not played in a fixed line ----
// A place is open when its chapter is open and it is the chapter's first place or one you picked to unlock.
// Finishing a place earns one pick. Finishing every place in a chapter opens the next chapter.
const placeIdx = (city) => TOUR.findIndex((c) => c.city === city);
export const chapterOf = (city) => CHAPTERS.findIndex((ch) => ch.includes(city));
export function placeLevels(city) { const st = cityStart(city), ci = placeIdx(city); if (st < 0 || ci < 0) return []; return Array.from({ length: cityLen(ci) }, (_, k) => st + k); }
export function placeDone(city, save) { const ix = placeLevels(city); return ix.length > 0 && ix.every((i) => (save.stars[i] || 0) > 0); }
export function chapterDone(ch, save) { return CHAPTERS[ch].every((c) => placeDone(c, save) || (save.vegasLate && c === 'Las Vegas')); }
// TEST SWITCH: true opens every place and level so the whole game can be played through; set false for the real progression
export const UNLOCK_ALL = false;
export function chapterOpen(ch, save) { if (UNLOCK_ALL) return true; for (let k = 0; k < ch; k++) if (!chapterDone(k, save)) return false; return true; }
export function placesDone(save) { return ACTIVE.filter((c) => placeDone(c, save)); }
export function firstPlace(ch) { const c = CHAPTERS[ch]; if (ch === 0 && FC >= 0 && c.includes(TOUR[FC].city)) return TOUR[FC].city; return c[0]; }
export function placeOpen(city, save) { if (UNLOCK_ALL && chapterOf(city) >= 0) return true; const ch = chapterOf(city); if (ch >= 0 && city === firstCity()) return true; /* the city you picked at the start never locks */ if (ch < 0 || !chapterOpen(ch, save)) return false; return city === firstPlace(ch) || (save.unlocked || []).includes(city) || placeDone(city, save); }
export function picksLeft(save) { return Math.max(0, placesDone(save).length - (save.unlocked || []).length); }
export function levelOpen(i, save) { if (UNLOCK_ALL) return true; const d = getLevel(i); if (d.place === undefined) return i <= save.level; if (!placeOpen(d.place, save)) return false; const ix = placeLevels(d.place), k = ix.indexOf(i); return k <= 0 || (save.stars[ix[k - 1]] || 0) > 0; }
/** the level the Play button should start: the next unbeaten stage of the place you were last in, or of any open place */
export function nextLevel(save) {
  const order = [save.lastPlace, ...ACTIVE].filter(Boolean);
  for (const c of order) if (placeOpen(c, save) && !placeDone(c, save)) { const i = placeLevels(c).find((j) => !(save.stars[j] > 0)); if (i != null) return i; }
  return -1; // everything open is beaten: pick a new place on the globe
}
/** Las Vegas moved from chapter 3 into chapter 1 (next to LA): renumber saved stars so every level keeps its own. */
export function migrateVegas(save) {
  if (save.vegasV1) return; save.vegasV1 = true;
  const OLD = [['Los Angeles', 'London', 'Berlin', 'Moscow', 'Beijing', 'Tokyo', 'Honolulu', 'Mexico City', 'Miami'], ['Mars', 'Venus', 'Mercury', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
    ['San Francisco', 'New York', 'Toronto', 'Las Vegas', 'Cairo', 'Agra', 'Rome', 'Paris', 'Sydney'], ['Space', 'The Galaxy', 'The Universe']].flat();
  const fc = FC >= 0 ? TOUR[FC].city : null, order = (fc && OLD.includes(fc) ? [fc, ...OLD.filter((n) => n !== fc)] : OLD), len = (n) => cityLen(placeIdx(n));
  const where = {}; { let i = 0; for (const n of order) { for (let k = 0; k < len(n); k++) where[i + k] = [n, k]; i += len(n); } }
  const map = (i) => { const w = where[i]; if (!w) return i >= Object.keys(where).length ? i : null; const st = cityStart(w[0]); return st < 0 ? null : st + w[1]; };
  const oldCh0 = ['Los Angeles', 'London', 'Berlin', 'Moscow', 'Beijing', 'Tokyo', 'Honolulu', 'Mexico City', 'Miami'];
  for (const key of ['stars', 'medals', 'bestT']) { const o = save[key]; if (!o || typeof o !== 'object') continue; const out = {}; for (const k of Object.keys(o)) { const j = map(+k); if (j !== null) out[j] = o[k]; } save[key] = out; }
  if (save.stars && oldCh0.every((c) => placeDone(c, save))) { save.vegasLate = true; save.unlocked = [...new Set([...(save.unlocked || []), 'Las Vegas'])]; } // you had already finished chapter 1: Vegas stays open but does not block the planets
  if (typeof save.level === 'number') { const j = map(save.level); if (j !== null) save.level = j; }
}
/** Saves from the old fixed order: cities finished there count as finished places here. */
export function migratePlaces(save) {
  if (save.placesV1) return; save.placesV1 = true; save.cityList2 = true;
  if (!save.stars || typeof save.stars !== 'object') save.stars = {};
  const names = TOUR.map((c) => c.city).filter((n) => n !== 'Moscow'), fcName = FC >= 0 ? TOUR[FC].city : null;
  const order = fcName ? [fcName, ...names.filter((n) => n !== fcName)] : names, len = (n) => (n === 'Los Angeles' ? 5 : 4);
  const old = save.stars, lvl = save.level || 0, cleared = []; let i = 0, cur = null;
  for (const n of order) { if (i + len(n) <= lvl) cleared.push([n, i]); else if (i <= lvl && !cur) cur = [n, i, lvl - i]; i += len(n); }
  const stars = {};
  for (const [n, st] of cleared) if (ACTIVE.includes(n)) placeLevels(n).forEach((j, k) => { stars[j] = Math.max(1, old[st + Math.min(k, len(n) - 1)] || 0); });
  if (cur && ACTIVE.includes(cur[0])) placeLevels(cur[0]).slice(0, cur[2]).forEach((j, k) => { stars[j] = Math.max(1, old[cur[1] + k] || 0); });
  save.stars = stars; save.unlocked = cleared.map(([n]) => n).filter((n) => ACTIVE.includes(n) && n !== firstPlace(chapterOf(n)));
  if (cur && ACTIVE.includes(cur[0]) && cur[0] !== firstPlace(chapterOf(cur[0]))) save.unlocked.push(cur[0]);
  save.level = Math.max(0, ...Object.keys(stars).map((k) => +k + 1));
}
/** After all of Earth: a giant rocket launches, Chad jumps on to glug it, and it carries him off to Mars. */
export function rocketStory() {
  const sky = 'linear-gradient(#0b0b2e, #5a3aa0)';
  return [{ emoji: '🚀', title: 'A rocket on the launch pad!', cap: 'Chad had glugged his way round the whole world. Then, on the coast, a giant rocket started counting down. 10... 9... 8... It looked delicious.', sky, art: { k: 'rocket', step: 0 } },
    { emoji: '🔥', title: 'Chad jumped on to glug it...', cap: '...but the rocket blasted off first, with Chad stuck to the side! Up through the clouds, past the Moon, out into space.', sky, art: { k: 'rocket', step: 1 } },
    { emoji: '🔴', title: 'Next stop: MARS!', cap: 'The rocket landed on a red, dusty planet. Gravity here is weak: Chad bounces way higher. Beat Mars, then pick any planet you like.', sky: 'linear-gradient(#f0a070, #ffd8b0)', art: { k: 'rocket', step: 2 } }];
}

// what Chad renames everything when he puts a city back together
const CHAD_NAMES = {
  'Los Angeles': [['chadsign', 'CHADWOOD'], ['usbank', 'THE CHAD BANK TOWER'], ['ferris', 'THE CHAD WHEEL'], ['dinosaur', 'T. CHAD'], ['fwy:CHAD 101', 'THE CHAD 101 & CHAD 110']],
  London: [['clocktower', 'BIG CHAD'], ['towerbridge', 'CHAD BRIDGE'], ['castle', 'EDINBURGH CHADSLE'], ['poolbeg', 'CHADBEG LIGHTHOUSE']],
  Berlin: [['tvtower', 'THE CHAD TV TOWER'], ['windmill', 'THE CHADMILL'], ['gate', 'THE CHADENBURG GATE']],
  Moscow: [['basils', "SAINT CHAD'S CATHEDRAL"], ['stalintower', 'CHAD STATE UNIVERSITY'], ['matryoshkabig', 'THE CHADRYOSHKA']],
  Beijing: [['greatwall', 'THE GREAT WALL OF CHAD'], ['templeheaven', 'THE TEMPLE OF CHAD']],
  Tokyo: [['fuji', 'MOUNT CHADJI'], ['kaiju', 'CHADZILLA'], ['redtower', 'CHAD TOWER']],
  Honolulu: [['diamondhead', 'DIAMOND CHAD']], 'Mexico City': [['redeemer', 'CHAD THE REDEEMER'], ['steppyramid', 'THE PYRAMID OF THE CHAD'], ['angel', 'THE ANGEL OF CHADEPENDENCE']],
  Miami: [['cruiseship', 'THE CHAD CRUISE SHIP'], ['lighthouse', 'THE CAPE CHAD LIGHTHOUSE']],
};
/** The end of a whole city: Chad spits out everyone he swallowed and puts every landmark back, with CHAD all over it. */
export function chadifyStory(city) {
  const ci = TOUR.findIndex((c) => c.city === city), c = TOUR[ci]; if (!c) return [];
  let list = CHAD_NAMES[city];
  if (!list) { const ids = [...new Set([...(CITY_PLAN[city] || []).map((p) => (p.hunt ? p.hunt.main : p.lm)), c.landmark, ...(SIGHTS[city] || [])].filter((id) => id && THINGS[id]))].slice(0, 3); list = ids.map((id) => [id, 'CHAD ' + THINGS[id].name.toUpperCase()]); }
  const w = WORLDS[c.world], hex = (n) => '#' + n.toString(16).padStart(6, '0'), sky = `linear-gradient(${hex(w.sky[0])}, ${hex(w.sky[1])})`;
  return [{ emoji: '🤢', title: `${placeName(city)}: all glugged... BLEURGH!`, cap: `Chad was so full he couldn't hold it in. Out came everybody and everything, all put back in its place... with a few changes.`, sky,
    art: { k: 'chadify', ci, ids: list.map((x) => x[0]).filter((id) => THINGS[id] || id.startsWith('fwy:')), names: list.filter((x) => THINGS[x[0]] || x[0].startsWith('fwy:')).map((x) => x[1]), people: (LOCAL[city] || ['person']).slice(0, 3).concat('person') } }];
}
