// Everything drawn in the DOM on top of the 3D view: boot, title, comic, den, HUD, results and panels.
import { save, persist, resetSave, totalStars, addGrowth, growthInfo, newEgg, foundSecret, dailyState, claimDaily, syncBalls, syncOutfits } from './save.js';
import { setChadOutfit } from './chad-model.js';
import { ic } from './icons.js';
import { worldOn, playerName, setPlayerName, stageBoard, localRuns, localBest, postRun, worldTop, syncWorld } from './world.js';
import { tlStart, tlEnd, tlReport } from './testlog.js';
import { UNLOCK_ALL, BALLS, OUTFITS, FLAVORS, FORMS, FORM_ORDER, HATS, DAILY, WORLDS, LEVELS, SECRETS, COMIC, EVOLVE_XP, getLevel, cityStory, levelStory, cityOutro, citiesCleared, TOUR, FIRST_CITIES, setFirstCity, homeEnd, totalLevels, migrateTourOnly, migrateLaFive, migrateVegas, signStory, gluggletStory, migratePlaces, ACTIVE, CHAPTERS, placeName, placeLevels, placeOpen, placeDone, placesDone, picksLeft, chapterOf, chapterOpen, chapterDone, levelOpen, nextLevel, rocketStory, chadifyStory } from './data.js';
if (save.firstCity) setFirstCity(save.firstCity); migrateTourOnly(save); migrateLaFive(save); migratePlaces(save); migrateVegas(save); persist();
/* the hill sign reads CHADWOOD from the moment Los Angeles is finished, whether or not the cut scene was watched */
const syncSign = () => setSignWord(save.chadwood || placesDone(save).includes('Los Angeles') ? 'CHADWOOD' : 'HOLLYWOOD'); syncSign();
if (save.gardenOpen === undefined && save.garden && save.garden.pets && save.garden.pets.length > 1) save.gardenOpen = true; // players who already raised Gluglets keep their garden
if (UNLOCK_ALL && !save.gardenOpen) save.gardenOpen = true; // test switch: the Clanker Garden is open from the start too
const gardenLock = () => { const b = document.getElementById('garden-btn'); if (b) b.style.display = save.gardenOpen ? '' : 'none'; }; gardenLock();
import { initAudio, applySettings, sfx, haptic, playSong, GARDEN_SONG, MENU_SONG } from './audio.js';
import { setupRecorder } from './recorder.js';
import { setSignWord, makeThing } from './city-models.js';
import * as THREE from '../vendor/three.module.min.js';
import { Arcade, ARCADE, records, addRecord } from './arcade.js';
import { setSignSwap } from './level.js';
import { THINGS, THING_IDS, sizeLabel } from './things.js';
import { Hub, PLANETS } from './hub.js';
import { Garden, SKILLS, MAX_SKILL, MAX_PETS, EGG_COST, gardenState, feed, feedCost, hatch, petTotal, stageName, rankOf, nextRankAt, SEEDS, buySeed, plantSeed, pluck, plotLeft, loadClanker, RANKS, CATCH_GOAL } from './garden.js';
setTimeout(() => loadClanker(), 2500); /* the robot cats load early, so the Garden's opening story shows them and not the old stand-in */
import { storyPicture, storyMovie, thingThumb } from './story-art.js';
import { hooks, onResult as hookResult, missionLabel, rankNeed, rankName, streakBonus, waiting, claimChest, spin, buyFreeze, SPIN, WORD, FREEZE_COST, FREEZE_MAX, event, claimEvent, bestSize, TRACK } from './hooks.js';
/* what the signs say once Chad has cleared a city and rebuilt it his way */
const CHAD_WORDS = { 'Los Angeles': [['HOLLYWOOD', 'CHADWOOD'], ['SANTA MONICA', 'CHADA MONICA'], ['VENICE', 'CHADICE'], ['SUNSET', 'CHADSET'], ['MULHOLLAND', 'CHADHOLLAND'], ['LOS ANGELES', 'LOS CHADGELES'], ['DOWNTOWN', 'CHADTOWN'], ['THE 101', 'THE CHAD 101'], ['THE 110', 'THE CHAD 110'], ['THE 10', 'THE CHAD 10']],
  'Las Vegas': [['LAS VEGAS', 'CHAD VEGAS'], ['THE STRIP', 'THE CHAD STRIP']], London: [['LONDON', 'CHADDON'], ['BIG BEN', 'BIG CHAD']], Tokyo: [['TOKYO', 'CHADKYO'], ['SHIBUYA', 'CHADBUYA'], ['FUJI', 'CHADJI']], Berlin: [['BERLIN', 'CHADLIN']], Paris: [['PARIS', 'CHADIS']], 'New York': [['NEW YORK', 'NEW CHAD'], ['BROADWAY', 'CHADWAY']],
  Miami: [['MIAMI', 'CHADAMI']], Honolulu: [['HONOLULU', 'CHADOLULU'], ['WAIKIKI', 'CHADKIKI']], Moscow: [['MOSCOW', 'CHADCOW']], Beijing: [['BEIJING', 'CHADJING']], 'Mexico City': [['MEXICO', 'CHADXICO']], 'San Francisco': [['SAN FRANCISCO', 'CHAD FRANCISCO'], ['GOLDEN GATE', 'GOLDEN CHAD']] };
const title = (w) => w.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/\bChad/g, 'Chad');
function signSwap(t) { const done = placesDone(save); if (save.chadwood && !done.includes('Los Angeles')) done.push('Los Angeles'); for (const c of done) for (const [a, b] of CHAD_WORDS[c] || []) { if (t.toUpperCase().indexOf(a) < 0) continue; t = t.replace(new RegExp(a.replace(/ /g, '\\s+'), 'gi'), (m) => (m === m.toUpperCase() ? b : title(b))); } return t; }
setSignSwap(signSwap);
const found = () => THING_IDS.filter((id) => (save.gulpedia || {})[id]).length;

const $ = (id) => document.getElementById(id);
const HAT_ICON = Object.fromEntries(['none', 'party', 'chef', 'tophat', 'cowboy', 'cone', 'propeller', 'viking', 'flower', 'halo', 'crown'].map((h) => [h, ic('hat_' + h)])); /* the game's own blocky hat icons */
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function initUI(game) {
  const mods = {};            // party, snap and den plug in here after start-up (see main.js)
  let current = [];
  let after = null;          // what to do when a panel or a queued screen closes
  let lastResult = null;
  let toastT = 0;

  // ------------------------------------------------------------ helpers
  function show(...ids) {
    for (const el of document.querySelectorAll('.screen')) el.classList.toggle('on', ids.includes(el.id));
    current = ids;
  }
  function toast(text) {
    const t = $('toast'); t.textContent = text; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
  }
  function secret(id) {
    if (id === 'bonus') { save.coins += 100; persist(); toast('🪙 Golden Snack! +100 coins'); return; }
    if (!foundSecret(id)) return;
    const s = SECRETS.find((x) => x.id === id);
    sfx.secret(); haptic(60);
    toast(`⭐ ${s.name} found!  ${save.secrets.length}/${SECRETS.length}`);
    if (save.secrets.length === 3) setTimeout(() => toast('👑 Golden Crown unlocked!'), 2800);
    
  }
  function levelName(i) { return `${i + 1} · ${getLevel(i).name}`; }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && !b.disabled) sfx.click();
    const closer = e.target.closest('[data-close]');
    if (closer) closePanel();
    const opener = e.target.closest('[data-open]');
    if (opener) { if (opener.dataset.open === 'map') { mapFilter = null; mapTitle = 'Map'; } openPanel(opener.dataset.open); }
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------ boot -> title -> comic
  async function boot() {
    const imgs = [innerWidth >= innerHeight ? 'assets/art/title_wide.jpg' : 'assets/art/title_tall.jpg'];
    let done = 0;
    const fill = $('loadfill');
    await Promise.all([
      wait(1900),
      ...imgs.map((src) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = () => { done++; fill.style.width = `${(done / Math.max(1, imgs.length)) * 100}%`; res(); }; im.src = src; })),
      document.fonts ? Promise.race([wait(4000), Promise.all(['400 20px "Lilita One"', '600 16px "Fredoka"', '700 16px "Fredoka"'].map((f) => document.fonts.load(f, 'ABCabc123!\u00d7'))).catch(() => {})]) : Promise.resolve(), /* a font only loads when asked for: ask now, so the title never shows a stand-in */
    ]);
    fill.style.width = '100%';
    if (mods.splash && mods.splash.live) await mods.splash.done; // let the studio logo finish
    await wait(250);
    if (game.mode === 'custom') game.showStage();
    // the Gluggable Chad opening: Chad rolls down a street glugging everything, then the logo slams in over it
    let intro = null;
    try { const lb = $('loadfill'); if (lb && lb.parentElement) lb.parentElement.style.visibility = 'hidden'; try { initAudio(); playSong('glugable_chad', true); } catch (e) { /* the theme starts on the first tap instead */ } const m = await import('./chad-intro.js'); intro = m.initChadIntro(game); if (intro.play()) await intro.done; else intro = null; } catch (e) { console.warn('chad intro not loaded', e); intro = null; }
    const tt = $('title'); tt.classList.toggle('live3d', !!intro); tt.classList.remove('slam'); void tt.offsetWidth; tt.classList.add('slam');
    if (intro) { const fl = document.createElement('div'); fl.className = 'intro-flash'; document.body.appendChild(fl); setTimeout(() => fl.remove(), 700); sfx.secret && sfx.secret(); }
    show('title');
  }
  let logoTaps = 0;
  $('logo').addEventListener('click', (e) => {
    e.stopPropagation(); initAudio();
    logoTaps++; sfx.squeak();
    $('logo').style.scale = '1.08'; setTimeout(() => { $('logo').style.scale = ''; }, 90);
    if (logoTaps === 7) secret('logo');
  });
  $('title').addEventListener('click', () => {
    initAudio(); sfx.click();
    $('title').classList.remove('live3d');
    /* the opening story plays once, on a new game; after that the title goes straight home (the Story button replays it) */
    if (save.seenComic) { if (!save.firstCity) pickCity(goHome); else goHome(); return; }
    showStory(COMIC, () => { save.seenComic = true; persist(); if (!save.firstCity) pickCity(() => play(save.level)); else play(save.level); });
  });
  // One slide show for both the opening comic (pictures) and the city stories (colour cards with a caption).
  let comicI = 0, slides = COMIC, slidesDone = null;
  function startComic() { slides = COMIC; slidesDone = null; comicI = 0; show('comic'); drawComic(); }
  function showStory(list, done) { slides = list; slidesDone = done; comicI = 0; show('comic'); drawComic(); }
  let movie = null, movieRaf = 0;
  function stopMovie() { if (movieRaf) cancelAnimationFrame(movieRaf); movieRaf = 0; if (movie) { const m = movie; movie = null; try { m.dispose(); } catch (e) { /* gone */ } } }
  function drawComic() {
    const c = slides[comicI], img = $('comic-img'), card = $('comic-card');
    img.parentElement.style.animation = 'none'; void img.parentElement.offsetWidth; img.parentElement.style.animation = '';
    // a moving cut scene when the slide has one (posed with the game's own models); the still picture is the fallback
    stopMovie();
    let pic = null;
    if (c.art) { /* a slide may carry both: the moving scene, and a still picture to fall back on */
      movie = storyMovie(game, c.art);
      if (movie) {
        let cv = $('comic-live'); if (!cv) { cv = document.createElement('canvas'); cv.id = 'comic-live'; cv.width = cv.height = 512; cv.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block'; img.parentElement.insertBefore(cv, img); }
        const ctx = cv.getContext('2d'), mv = movie, t0 = performance.now(); let last = t0;
        const tick = (now) => { if (movie !== mv) return; if (!$('comic').offsetParent && getComputedStyle($('comic')).display === 'none') { stopMovie(); return; } /* left the story another way: stop drawing over the game */ const dt = Math.min(0.05, (now - last) / 1000); last = now; try { mv.frame(ctx, (now - t0) / 1000, dt); } catch (e) { stopMovie(); return; } movieRaf = requestAnimationFrame(tick); };
        try { mv.frame(ctx, 0, 0.016); pic = 'live'; cv.style.display = 'block'; movieRaf = requestAnimationFrame(tick); } catch (e) { stopMovie(); }
      }
      if (!pic && !c.img) pic = storyPicture(game, c.art);
    }
    { const cv = $('comic-live'); if (cv) { cv.style.display = pic === 'live' ? 'block' : 'none'; cv.style.filter = c.art && c.art.old ? 'sepia(.8) contrast(1.05)' : ''; } }
    img.style.filter = c.art && c.art.old && pic ? 'sepia(.8) contrast(1.05)' : '';
    card.classList.toggle('over', !!pic);
    if (c.img && !pic) { img.style.display = ''; card.style.display = 'none'; img.src = `assets/art/${c.img}.jpg`; }
    else if (pic) { img.style.display = pic === 'live' ? 'none' : ''; if (pic !== 'live') img.src = pic; card.style.display = 'flex'; card.style.background = 'none'; $('comic-emoji').textContent = ''; $('comic-title').textContent = c.title || ''; }
    else { img.style.display = 'none'; card.style.display = 'flex'; card.style.background = c.sky; $('comic-emoji').textContent = c.emoji; $('comic-title').textContent = c.title; }
    $('comic-cap').textContent = c.cap;
    { const d = $('comic-dots'); if (d) d.innerHTML = slides.length > 1 && slides.length <= 12 ? slides.map((_, k) => `<i class="${k === comicI ? 'on' : k < comicI ? 'was' : ''}"></i>`).join('') : ''; }
    $('comic-next').textContent = comicI === slides.length - 1 ? "Let's go! ▸" : 'Next ▸';
    sfx.tick();
  }
  // Pick your first city: four choices, shown once (after the story, or the first time home for an older save)
  function pickCity(then) {
    if (document.getElementById('city-pick')) return;
    const el = document.createElement('div'); el.id = 'city-pick';
    const icon = { 'Los Angeles': '🌴', 'New York': '🗽', 'Tokyo': '🗼', 'Mexico City': '🌮' }, low = (t) => t.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase()).replace(/ (Of|The|And) /g, (m) => m.toLowerCase());
    el.innerHTML = '<h2>WHERE DOES CHAD START?</h2><p>Pick your first city. You unlock the rest of the world as you go!</p><div id="city-row"></div>';
    for (const name of FIRST_CITIES) { const c = TOUR.find((t) => t.city === name), b = document.createElement('button'); b.className = 'city-card';
      let src = null; try { src = thingThumb(game, c.landmark, 280); } catch (e) { src = null; } /* a picture of the place’s own landmark, from its 3D model */
      b.innerHTML = `${src ? `<img alt="" src="${src}">` : `<span class="big">${icon[name]}</span>`}<b>${name}</b><small>${c.country} · ${low(c.sight.replace(/^THE /, ''))}</small>`;
      b.addEventListener('click', () => { save.firstCity = name; setFirstCity(name); persist(); sfx.secret(); el.remove(); then(); });
      el.querySelector('#city-row').appendChild(b); }
    document.body.appendChild(el);
  }
  function endComic() { stopMovie(); if (slidesDone) { const fn = slidesDone; slidesDone = null; slides = COMIC; fn(); return; } const first = !save.seenComic; save.seenComic = true; persist(); if (!save.firstCity) pickCity(() => { if (first) play(save.level); else goHome(); }); else if (first) play(save.level); else goHome(); }
  $('comic-next').addEventListener('click', () => { comicI++; if (comicI >= slides.length) endComic(); else drawComic(); });
  $('comic-skip').addEventListener('click', endComic);
  { const m = $('res-more'); if (m) m.addEventListener('click', () => { const sh = m.closest('.sheet'), on = sh.classList.toggle('full'); m.textContent = on ? 'Hide the full score ▴' : 'See the full score ▾'; }); }
  { const pn = document.querySelector('#comic .panel'); if (pn) pn.addEventListener('click', () => $('comic-next').click()); }

  // ------------------------------------------------------------ home
  let gardenSongOn = false;
  function goHome() { gardenLock(); syncSign(); if (race) endRace();
    game.paused = false;
    if (gardenSongOn) { gardenSongOn = false; playSong(MENU_SONG); } /* back from the Garden: the menu song again */
    enterHub();
    show('home'); drawHome(); setTimeout(showAway, 700);
  }
  // ---- the home screen is the solar system: roll up to a world to pick it
  /* the stage you are really on: the one PLAY starts. (save.level is only the highest number ever reached, and the number after an Earth city can be Mars) */
  const curStage = () => { const n = nextLevel(save); if (n >= 0) return n; const ix = save.lastPlace ? placeLevels(save.lastPlace) : []; return ix.length ? ix[ix.length - 1] : Math.min(save.level, totalLevels() - 1); };
  let hubAt = null, hubCityAt = null, mapFilter = null, mapTitle = 'Map';
  /* the next place a pick can open: any place (city, planet, galaxy) in an open chapter that is still locked */
  const nextLocked = () => ACTIVE.find((c) => chapterOpen(chapterOf(c), save) && !placeOpen(c, save) && !placeDone(c, save) && placeLevels(c).length) || null;
  const worldIdOf = (i) => { const d = getLevel(i), c = d.tour !== undefined ? TOUR[d.tour] : null; return !c || c.country !== 'Space' ? 'earth' : c.city === 'Space' ? 'moon' : c.city === 'The Galaxy' ? 'galaxy' : c.city === 'The Universe' ? 'universe' : c.city.toLowerCase(); };
  function planetLevels(p) {
    const N = totalLevels(), out = [];
    for (let i = 0; i < N; i++) {
      const d = getLevel(i), c = d.tour !== undefined ? TOUR[d.tour] : null;
      const on = !c ? 'earth' : c.country !== 'Space' ? 'earth' : c.city === 'Space' ? 'moon' : c.city === 'The Galaxy' ? 'galaxy' : c.city === 'The Universe' ? 'universe' : c.city.toLowerCase();
      if (on === p.id) out.push(i);
    }
    return out;
  }
  function planetInfo(p) {
    const ix = planetLevels(p); if (!ix.length) return { locked: true, label: '' };
    const stars = ix.reduce((n, i) => n + (save.stars[i] || 0), 0), locked = !ix.some((i) => levelOpen(i, save));
    return { locked, label: locked ? '' : `⭐ ${stars}/${ix.length * 3}`, ix, stars };
  }
  function openPlanet(p) { hubAt = p.id; mapFilter = new Set(planetLevels(p)); mapTitle = p.name; openPanel('map'); }
  let hub = null;
  function hubCard(n) {
    let el = $('hub-card');
    if (!el) { el = document.createElement('button'); el.id = 'hub-card'; el.className = 'btn primary'; el.style.cssText = 'position:absolute;left:50%;top:max(11%, calc(98px + env(safe-area-inset-top, 0px)));transform:translateX(-50%);padding:10px 18px;font-size:20px;display:none;flex-direction:column;align-items:center;gap:2px;z-index:3;white-space:nowrap;max-width:92vw'; $('home').appendChild(el); el.addEventListener('click', () => { if (el._deny) { sfx.deny(); return; } hubPick(el._n); }); }
    el._n = n; if (el._deny) { clearTimeout(el._lt); el._deny = false; el.classList.remove('deny'); } syncPlaySub(); if (!n) { el.style.display = 'none'; return; }
    if (n.kind === 'world') el.innerHTML = `<b>${n.locked ? '🔒 ' : ''}${n.w.p.name}</b><small style="opacity:.9">${n.locked ? 'Locked for now' : `${n.w.inf.label}  ·  ENTER ▸`}</small>`;
    else if (n.kind === 'city') el.innerHTML = `<b>${n.locked ? '🔒 ' : ''}${n.name}</b><small style="opacity:.9">${n.locked ? (n.canPick ? '🎁 YOUR NEXT STOP · TAP TO UNLOCK ▸' : n.later ? 'Opens after the planets' : 'Beat a place to unlock it') : `${n.label}  ·  ENTER ▸`}</small>`;
    else el.innerHTML = `<b>${n.locked ? '🔒 ' : ''}${n.i + 1} · ${n.name}</b><small style="opacity:.9">${n.locked ? 'Locked for now' : `${n.stars ? '★'.repeat(n.stars) + '☆'.repeat(3 - n.stars) : 'New!'}${n.medals ? ` · 🏅 ${n.medals}/6` : ''}${n.hunt ? ' · Landmark hunt' : ''}  ·  PLAY ▸`}</small>`;
    el.style.display = 'flex';
  }
  /* What PLAY starts: the place or stage the map is pointing at. (It used to ignore the map and always start the place you were last in,
     so tapping Hawaii and then PLAY still opened Los Angeles.) */
  function playPlan() {
    const el = $('hub-card'), n = hub && el ? el._n : null;
    if (n && n.kind === 'city') {
      if (!n.locked) { const ix = placeLevels(n.city), j = ix.find((k) => !(save.stars[k] > 0)), i = j != null ? j : ix[0]; return { i, sub: `Level ${levelName(i)}` }; }
      if (n.canPick) return { unlock: n.city, sub: `🔓 Unlock ${n.name} and play` };
      return { locked: n, sub: `🔒 ${n.name} is locked` };
    }
    if (n && n.kind === 'level') return n.locked ? { locked: n, sub: '🔒 Beat the stage before it first' } : { i: n.i, sub: `Level ${levelName(n.i)}` };
    return null;
  }
  function syncPlaySub() { const el = $('play-sub'); if (!el) return; const pl = playPlan(), ni = nextLevel(save);
    el.textContent = pl ? pl.sub : ni >= 0 ? `Level ${levelName(ni)}` : picksLeft(save) > 0 ? 'Unlock a new place!' : `Level ${levelName(save.level)}`; }
  /* a locked place was tapped on the globe: say why, and what PLAY will start instead, so nobody thinks they are heading there */
  function hubLocked(n) { const el = $('hub-card'), np = nextPlace(), ps = $('play-sub'); if (!el) return; const keep = el._n;
    /* the big card at the top turns red and says it: that is where the place name is read */
    el.innerHTML = `<b>🔒 ${n.name}</b><small style="opacity:.95">${n.later ? 'Opens after the planets' : np ? `Locked. Finish ${placeName(np)} first!` : 'Locked. Finish a place first!'}</small>`;
    el.style.display = 'flex'; el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); el._deny = true;
    clearTimeout(el._lt); el._lt = setTimeout(() => { el.classList.remove('deny'); el._deny = false; if (el._n === keep) hubCard(keep); }, 2600);
    if (ps) ps.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 420 }); }
  function hubPick(n) {
    if (!n || !hub) return;
    if (n.kind === 'city' && n.locked) {
      if (n.canPick) { (save.unlocked || (save.unlocked = [])).push(n.city); persist(); sfx.secret ? sfx.secret() : sfx.tick(); toast(`🔓 ${n.name} unlocked!`); hub.cityAt = n.city; hub.show('globe', hub.world); return; }
      sfx.deny(); toast(!chapterOpen(chapterOf(n.city), save) ? 'Finish the planets first, then come back to Earth' : 'Finish a place to unlock another one'); return; }
    if (n.kind === 'world' && n.locked) { const city = n.w.p.id === 'moon' ? 'Space' : n.w.p.name, ch = chapterOf(city);
      if (ch >= 0 && chapterOpen(ch, save) && picksLeft(save) > 0) { (save.unlocked || (save.unlocked = [])).push(city); persist(); toast(`🔓 ${n.w.p.name} unlocked!`); hubAt = n.w.p.id; goHome(); return; } }
    if (n.locked) { sfx.deny(); toast(n.kind === 'world' ? (n.w && n.w.p.id !== 'earth' && !chapterDone(0, save) ? 'Finish Earth first!' : 'Finish a planet to unlock another') : 'Beat the stage before it first'); return; }
    if (n.kind === 'city') { hub.enterCity(n); return; }
    if (n.kind === 'world') { hubAt = n.w.p.id; hub.enterWorld(n.w); } else { sfx.tick(); play(n.i); }
  }
  function hubLayer(layer, w) {
    let b = $('hub-back');
    if (!b) { b = document.createElement('button'); b.id = 'hub-back'; b.className = 'btn small'; b.style.cssText = 'position:absolute;left:10px;top:calc(58px + env(safe-area-inset-top, 0px));padding:5px 10px;font-size:13px;z-index:3;pointer-events:auto'; $('home').appendChild(b); b.addEventListener('click', () => { if (!hub) return; if (hub.layer === 'levels' && hub.world && hub.world.city) hub.showGlobe(); else if (hub.layer === 'worlds') { if (!hub.zoomOut()) { hub.scope = 'solar'; hub.enterWorld(hub.worlds.find((w) => w.p.id === 'earth') || hub.world); } } else hub.showWorlds(); }); }
    // ◀ ▶ buttons to switch between places, on every map layer
    let ar = $('hub-arrows');
    if (!ar) { ar = document.createElement('div'); ar.id = 'hub-arrows'; ar.innerHTML = '<button class="btn hub-arrow l" data-x="-1" data-y="0" aria-label="Left">◀</button><button class="btn hub-arrow r" data-x="1" data-y="0" aria-label="Right">▶</button><button class="btn hub-arrow up" data-x="0" data-y="1" aria-label="Up">▲</button><button class="btn hub-arrow down" data-x="0" data-y="-1" aria-label="Down">▼</button>'; $('home').appendChild(ar);
      ar.querySelectorAll('button').forEach((x) => x.addEventListener('click', (e) => { e.stopPropagation(); if (hub) { sfx.tick && sfx.tick(); hub.stepDir(+x.dataset.x, +x.dataset.y); } })); }
    ar.classList.toggle('four', layer === 'globe');
    ar.style.display = '';
    b.textContent = layer === 'levels' && w && w.city ? '◂ Earth' : layer === 'globe' ? '◂ Solar system' : layer === 'levels' ? (w && w.p.id === 'galaxy' ? '◂ Galaxy' : w && w.p.id === 'universe' ? '◂ Universe' : '◂ Solar system') : hub && hub.scope === 'galaxy' ? '◂ Out to the Universe' : hub && hub.scope === 'universe' ? '◂ Back to Earth' : '◂ Out to the Galaxy';
    gardenCorner();
    $('pet-hint').textContent = layer === 'globe' ? (picksLeft(save) ? 'tap a 🔒 place to unlock it' : 'tap a place, tap again to go there') : layer === 'levels' ? `${w.p.name} · tap a stop, tap again to play` : 'tap a world, tap again to enter';
  }
  // the garden, always one tap away in the corner of the map
  function gardenCorner() { let g = $('hub-garden'); if (!g) { g = document.createElement('button'); g.id = 'hub-garden'; g.className = 'btn small'; g.style.cssText = 'position:absolute;right:10px;top:21%;z-index:3;pointer-events:auto'; g.textContent = '🌱 Garden'; $('home').appendChild(g); g.addEventListener('click', () => { sfx.tick(); openGarden(); }); } g.style.display = 'none'; /* the Garden lives in the bottom bar now */ }
  function nextPlace() { const i = nextLevel(save); return i >= 0 ? getLevel(i).place : null; }
  function enterHub() {
    const cur = getLevel(curStage()), c = cur.tour !== undefined ? TOUR[cur.tour] : null;
    const curP = !c || c.country !== 'Space' ? 'earth' : c.city === 'Space' ? 'moon' : c.city === 'The Galaxy' ? 'galaxy' : c.city === 'The Universe' ? 'universe' : c.city.toLowerCase();
    hubCard(null);
    const lvl = (i) => { const l = getLevel(i), lmc = (l.chunks || []).find((c) => c.startsWith('landmark:')); return { lm: lmc ? lmc.slice(9).split('@')[0] : null, open: levelOpen(i, save), stars: save.stars[i] || 0, name: l.name, city: WORLDS[l.world].name, hunt: !!l.hunt, medals: medalCount(i) }; };
    const cities = () => [...CHAPTERS[0], ...CHAPTERS[2]].map((city) => { const later = !UNLOCK_ALL && chapterOf(city) === 2 && !chapterDone(1, save); const ix = placeLevels(city), st = ix.reduce((n, i) => n + (save.stars[i] || 0), 0), open = placeOpen(city, save);
      return { city, name: placeName(city), ix, locked: !open, done: placeDone(city, save), cur: city === (save.lastPlace || nextPlace()), canPick: !open && !later && picksLeft(save) > 0 && chapterOpen(chapterOf(city), save), later, label: open ? `⭐ ${st}/${ix.length * 3}` : '' }; }).filter((c) => c.ix.length);
    try { hub = new Hub({ cities, info: planetInfo, lvl, onNode: hubCard, onPick: hubPick, onLayer: hubLayer, onLocked: hubLocked, at: hubAt || curP, level: curStage(), cityAt: hubCityAt }); hubCityAt = null; game.startCustom(hub); document.body.classList.add('hub'); }
    catch (e) { console.warn('hub', e); hub = null; document.body.classList.remove('hub'); game.showStage(save.form, save.hat); }
  }
  function drawHome() {
    const n = found(), book = save.gulpedia || {};
    $('home-coins').textContent = save.coins; $('home-keys').textContent = Math.min(3, save.keys);
    $('home-form').textContent = save.megaChad ? '👑 Gluggable MEGA Chad' : 'Chad & the Orb';
    $('home-stage').textContent = `Glugpedia ${n}/${THING_IDS.length}`;
    $('home-growth').style.width = `${(n / THING_IDS.length) * 100}%`;
    $('home-growth-txt').textContent = n < THING_IDS.length ? `${THING_IDS.length - n} things never glugged` : 'Every page filled!';
    const top = Object.entries(book).sort((a, b) => b[1] - a[1]).slice(0, 4);
    $('home-diet').innerHTML = top.length ? '<span>Most glugged:</span>' + top.map(([id, k]) => `<span class="d">${THINGS[id].icon} ${k}</span>`).join('') : '<span>Roll downhill. Glug everything.</span>';
    syncPlaySub(); /* the label shows the stage PLAY really starts */
    $('home-jar').textContent = `⭐ ${totalStars()}   ·   🌀 ${save.gulpTotal || 0} glugged   ·   💦 ${save.splats} falls`;
    $('daily-badge').style.display = dailyState().claimedToday && !waiting() ? 'none' : 'grid';
    { const h = hooks(); $('home-streak').textContent = h.streak; }
    newBalls(); $('balls-badge').style.display = save.ballsNew ? 'grid' : 'none';
    $('pet-hint').style.display = save.pets < 3 ? 'block' : 'none';
  }
  { const fb = $('fast-btn'), set = (on) => (e) => { e.preventDefault(); game.fast = on; fb.classList.toggle('on', on); if (on) haptic(10); };
    fb.addEventListener('pointerdown', set(true)); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) fb.addEventListener(ev, set(false)); fb.addEventListener('contextmenu', (e) => e.preventDefault()); }
  for (const kind of ['jump', 'spin']) { const b = $(kind + '-btn'), up = (e) => { e.preventDefault(); if (!b.classList.contains('on')) return; b.classList.remove('on'); game.chargeEnd(kind); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (game.chargeStart(kind)) b.classList.add('on'); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, up); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
  $('play').addEventListener('click', () => {
    { const pl = playPlan(); /* the map is pointing at a place or a stage: PLAY goes there */
      if (pl && pl.i != null) { sfx.tick(); play(pl.i); return; }
      if (pl && pl.unlock) { (save.unlocked || (save.unlocked = [])).push(pl.unlock); save.lastPlace = pl.unlock; persist(); sfx.secret ? sfx.secret() : sfx.tick(); toast(`🔓 ${placeName(pl.unlock)} unlocked!`); const ix = placeLevels(pl.unlock); if (ix.length) { play(ix[0]); return; } }
      if (pl && pl.locked) { const n = pl.locked, np = nextPlace(); sfx.deny();
        toast(n.kind === 'level' ? 'Beat the stage before it first' : n.later || !chapterOpen(chapterOf(n.city), save) ? 'Finish the planets first, then come back to Earth' : np ? `🔒 ${n.name} is locked. Finish ${placeName(np)} to unlock a new place!` : `🔒 ${n.name} is locked. Finish a place to unlock it!`);
        if (n.kind === 'city' && np && hub) { hub.cityAt = np; hub.show('globe', hub.world); } /* swing the globe back to the place that can be played */
        return; } }
    let i = nextLevel(save); if (i < 0 && picksLeft(save) > 0) { /* nothing open to play: PLAY spends the pick on the place the globe is pointing at, so a new player is never stuck */ const lp = nextLocked(), c = lp && save.lastPlace && chapterOpen(chapterOf(save.lastPlace), save) && !placeOpen(save.lastPlace, save) && placeLevels(save.lastPlace).length ? save.lastPlace : lp; if (c) { (save.unlocked || (save.unlocked = [])).push(c); save.lastPlace = c; persist(); sfx.secret ? sfx.secret() : sfx.tick(); toast(`🔓 ${placeName(c)} unlocked!`); i = nextLevel(save); } }
    if (i < 0) { toast(picksLeft(save) ? '🌍 Pick a new place to unlock on the globe!' : 'Pick a place on the map'); return; } play(i); });
  game.on('stageTap', (p) => {
    if (mods.den && mods.den.propAt(p)) return; // a tap on the rug, lamp or plant belongs to the den, not to petting
    if (current.length !== 1 || current[0] !== 'home') return;
    if (p.x < 0.2 || p.x > 0.8 || p.y < 0.28 || p.y > 0.68) return;
    initAudio(); game.petStage();
    save.pets++; persist();
    if (save.pets === 3) $('pet-hint').style.display = 'none';
    if (save.pets >= 20) secret('pet');
  });

  // ------------------------------------------------------------ play + HUD
  // Free Roam: one endless-feeling town from candy up to the whole planet. Off-road from the first
  // second, no gaps, no sky roads, no stars to earn: just roll about and glug everything for fun.
  const FREE_I = 950;
  const FREE_DEF = { world: 0, name: '🌍 Free Roam', free: true, town: true, goal: 0, launchGap: 0, chunks: ['zone:0', 'landmark:world'] };
  function playFree() { game.paused = false; show('hud'); game.startLevel(FREE_I, 0, FREE_DEF); }
  function play(i) {
    if (i >= FREE_I) { if (i === FREE_I) playFree(); else goHome(); return; }
    tlStart(i, levelName(i));
    // arriving in a new city: its story plays once, before the first roll there
    // every street has its own little scene too: each plays once, before the first roll on it
    const def = getLevel(i), seen = save.lvlStories || (save.lvlStories = []); if (def.place) save.lastPlace = def.place;
    if (!seen.includes(def.name)) { let sl = levelStory(i); if (!seen.length && sl.length > 2) sl = [sl[0], sl.find((q) => q.art && q.art.k === 'goal') || sl[sl.length - 1]]; /* the very first stage comes right after the opening: two slides, then play (the Story button has the rest) */ seen.push(def.name); persist(); if (sl.length) { showStory(sl, () => play(i)); return; } }
    game.paused = false; show('hud'); game.startLevel(i, 0);
    if (!def.hunt && !def.bonus) { const m = (save.medals || {})[i] || 0, k = MISSIONS.findIndex((q, j) => !(m >> j & 1)); if (k > 0) setTimeout(() => { if (game.mode === 'run' && game.level && game.level.index === i) game.fx.banner(`MISSION: ${MISSIONS[k].icon} ${MISSIONS[k].name.toUpperCase()}`, 'combo'); }, 1200); }
  }
  // Story button: the opening comic, then the story of the city you are in
  $('story-btn').addEventListener('click', () => {
    const d = getLevel(curStage()), city = d.tour !== undefined ? [...cityStory(d.tour), ...levelStory(curStage()).slice(d.intro !== undefined ? 99 : 0)] : [];
    showStory([...COMIC, ...city], goHome);
  });
  game.on('levelStart', ({ index, attempt, def }) => {
    $('hud-level').textContent = def.name; /* the number in front pushed the place name off the pill */
    $('hud-prog').style.width = '0%';
    { const best = !def.bonus && !def.free ? bestSize(index) : 0; $('hud-attempt').textContent = attempt > 0 ? `Try ${attempt + 1}   ·   💀 ${save.splats}` : (def.street ? `📍 ${def.street}` : '') + (best ? `${def.street ? '   ·   ' : ''}🏆 Best: ${best < 10 ? best.toFixed(1) : Math.round(best)} m` : ''); }
    $('hud-grumps').style.display = 'none'; $('hud-task').classList.remove('on', 'done');
    $('aim-hint').classList.toggle('on', index < 3 && attempt < 3 && !def.hunt && !def.bonus && !def.free);
    $('steer-hint').classList.remove('on'); $('tap-hint').classList.remove('on');
  });
  game.on('launched', () => $('aim-hint').classList.remove('on'));
  game.on('landed', () => {
    if (game.run.index !== 0) return;
    $('steer-hint').classList.add('on'); setTimeout(() => $('steer-hint').classList.remove('on'), 2800);
  });
  const RULER = Object.keys(THINGS).map((id) => THINGS[id]).filter((t) => t.icon && t.r > 0).sort((a, b) => a.r - b.r);
  let rulerSig = '';
  function drawRuler(size) {
    const el = $('hud-ruler'); if (!el) return; const r = (size || 0) / 2;
    if (!r || game.mode !== 'run') { el.classList.remove('on'); return; }
    let k = 0; while (k < RULER.length && RULER[k].r <= r) k++;
    const prev = RULER[k - 1], next = RULER[k], f = next ? Math.max(0, Math.min(1, (r - (prev ? prev.r : 0)) / (next.r - (prev ? prev.r : 0)))) : 1;
    const sig = `${k}:${Math.round(f * 20)}`; if (sig === rulerSig) return; const stepped = rulerSig && +rulerSig.split(':')[0] < k; rulerSig = sig;
    el.innerHTML = `<span>${prev ? `Bigger than ${prev.icon}` : 'Tiny'}</span><div class="bar thin"><i style="width:${f * 100}%"></i></div><span>${next ? `Next: ${next.icon} ${next.name}` : 'Biggest of all!'}</span>`;
    el.classList.add('on'); if (stepped) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  }
  game.on('hud', ({ power, keys, gems, size }) => {
    drawRuler(size);
    $('hud-keys').textContent = keys;
    { const g = $('hud-gems'); if (g) { const t = String(gems || 0); if (g.textContent !== t) { g.textContent = t; g.parentElement.classList.remove('bump'); void g.offsetWidth; g.parentElement.classList.add('bump'); } } }
    const chip = $('hud-power');
    if (power) { chip.textContent = `${FLAVORS[power].icon} ${FLAVORS[power].power}`; chip.style.background = FLAVORS[power].css; chip.classList.add('on'); }
    else chip.classList.remove('on');
  });
  game.on('progress', (p) => { $('hud-prog').style.width = `${p * 100}%`; if (race) race.me = p; });
  // ------------------------------------------------------------ Rival Race
  // A street stage raced against three rivals. They are never on the road: they show only as markers on the mini-map at the side,
  // with the player's place above it. Each rival runs to a finishing time set from the player's own best on that stage (or about
  // a minute if there is none yet), so winning means beating your own pace. Online, the same markers can carry real players.
  let race = null;
  const RIVALS = [['Rollo', '#ff5d8f'], ['Mika', '#ffd23f'], ['Dash', '#7ed957'], ['Juno', '#b07aff'], ['Pebble', '#ff8a3c'], ['Kato', '#4fe8ff'], ['Wren', '#ffffff']], ORD = ['1st', '2nd', '3rd', '4th'];
  function startRace(i) {
    const bt = (save.bestT || {})[i], T = bt ? Math.max(25, bt) : 62, pick = RIVALS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    race = { i, me: 0, t: 0, last: performance.now(), place: 1, rivals: pick.map(([n, c], k) => ({ n, c, p: 0, T: T * [1.0, 1.06, 1.14][k] * (0.985 + Math.random() * 0.03), ph: Math.random() * 6, el: null })) };
    const tr = $('race-track'); tr.querySelectorAll('.race-dot').forEach((e) => e.remove());
    for (const rv of race.rivals) { const d = document.createElement('span'); d.className = 'race-dot'; d.style.background = rv.c; d.textContent = rv.n[0]; tr.appendChild(d); rv.el = d; }
    { const d = document.createElement('span'); d.className = 'race-dot me'; d.textContent = 'YOU'; tr.appendChild(d); race.meEl = d; }
    $('hud-race').hidden = false; $('race-place').textContent = '1st'; tlStart(i, levelName(i) + ' (race)');
    game.paused = false; show('hud'); game.startLevel(i, 0); toast(`Race! ${race.rivals.map((r) => r.n).join(', ')} are on the mini-map`); raceLoop();
  }
  function endRace() { race = null; $('hud-race').hidden = true; }
  function raceLoop() {
    const R = race; if (!R) return; const now = performance.now(), dt = Math.min(0.1, (now - R.last) / 1000); R.last = now;
    if (!game.paused && game.mode === 'run' && (game.phase === 'roll' || game.phase === 'finale') && !R.done) { R.t += dt; for (const rv of R.rivals) rv.p = Math.min(1, rv.p + dt / rv.T * (1 + 0.2 * Math.sin(R.t * 0.4 + rv.ph))); }
    const place = 1 + R.rivals.filter((rv) => rv.p > R.me).length; if (place !== R.place && !R.done) { const was = R.place; R.place = place; if (was && R.me > 0.03 && performance.now() - (R.shoutT || 0) > 2500) { R.shoutT = performance.now(); if (place > was) { const by = R.rivals.filter((rv) => rv.p > R.me).sort((a, b) => a.p - b.p)[0]; if (by) game.fx.banner(`${by.n.toUpperCase()} PASSED YOU!`, 'fail'); } else game.fx.banner(place === 1 ? 'YOU ARE IN FRONT!' : `UP TO ${ORD[place - 1].toUpperCase()}!`, 'combo'); } const el = $('race-place'); el.textContent = ORD[place - 1]; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); sfx.tick(); }
    for (const rv of R.rivals) rv.el.style.bottom = `calc(${rv.p * 100}% - 11px)`; R.meEl.style.bottom = `calc(${Math.min(1, R.me) * 100}% - 13px)`;
    requestAnimationFrame(raceLoop);
  }
  // mission pill: one small counted goal per level
  game.on('task', (tk) => {
    const el = $('hud-task');
    if (!tk) { el.classList.remove('on', 'done'); return; }
    el.innerHTML = `<span>${tk.done ? '✔' : '🎯'} ${tk.label}</span><b>${tk.have}/${tk.need}</b>`;
    el.classList.add('on'); el.classList.toggle('done', tk.done);
    el.classList.remove('bump'); void el.offsetWidth; if (tk.have > 0) el.classList.add('bump');
  });
  game.on('fail', () => { if (save.splats >= 25) secret('splat'); });
  game.on('secret', (id) => secret(id));
  game.on('smashStart', ({ power, total, tapHint }) => {
    if (!total) { $('hud-task').classList.remove('on'); return; }
    const g = $('hud-grumps'); g.textContent = `😠 0/${total}`; g.style.display = 'block'; $('hud-task').classList.remove('on');
    $('hud-power').classList.remove('on');
    if (tapHint && power && power !== 'yuck') { $('tap-hint').classList.add('on'); setTimeout(() => $('tap-hint').classList.remove('on'), 2200); }
  });
  game.on('tapped', () => $('tap-hint').classList.remove('on'));
  game.on('grumps', ({ out, total }) => { $('hud-grumps').textContent = `😠 ${out}/${total}`; });

  setupRecorder(game.renderer && game.renderer.domElement, $('rec-btn'));
  $('pause-btn').addEventListener('click', () => { if (game.phase === 'result') return; game.paused = true; $('quit').textContent = game.run && game.run.index === FREE_I ? 'Finish and get my coins' : 'Back to map'; show('hud', 'pause'); });
  $('resume').addEventListener('click', () => { game.paused = false; game.last = performance.now(); show('hud'); });
  $('retry').addEventListener('click', () => { if (gaunt) gauntletRound(); else if (race) startRace(game.run.index); /* a restarted race puts the rivals back on the line too */ else play(game.run.index); });
  $('quit').addEventListener('click', () => { if (game.run && game.run.index === FREE_I && game.roam && game.run.gulps > 0) { game.paused = false; game.last = performance.now(); show('hud'); game.roam.finish(); return; } /* Free Roam ends when you say so, and pays out */ if (gaunt) bankGauntlet(false); goHome(); });

  // ------------------------------------------------------------ results
  game.on('result', async (r) => {
    if (r.gauntlet) { gauntletResult(r); return; }
    lastResult = r;
    tlEnd(r.stars > 0 ? 'won' : 'lost', { stars: r.stars || 0 });
    const before = growthInfo(), formBefore = save.form;
    save.runs++;
    if (r.index < FREE_I) { // Free Roam earns coins and Glugpedia pages, but no stars and no level unlocks
      save.stars[r.index] = Math.max(save.stars[r.index] || 0, r.stars);
      if (r.air && r.air.street) { save.medals = save.medals || {}; const before = save.medals[r.index] || 0; let m = before; MISSIONS.forEach((q, k) => { if (q.ok(r)) m |= 1 << k; }); save.medals[r.index] = m; r.medalsNew = m & ~before; r.medals = m; if (m === 63 && before !== 63) { save.coins += 300; setTimeout(() => toast('🏅 All 6 medals here! +300 coins'), 2500); } }
      { const gd = gardenState(), n = r.stars + (r.air && r.air.lost ? 3 : 0) + (r.rank === 'S' ? 2 : 0); gd.snacks = (gd.snacks || 0) + n; r.snacks = n; }
      { const tk = { S: 3, A: 2, B: 1 }[r.rank] || 0; if (tk) { save.tokens = (save.tokens || 0) + tk; r.tokens = tk; } } /* tokens: the reward for a good rank, spent on balls and on better seeds */
      save.level = Math.max(save.level, r.index + 1);
    }
    save.coins += r.coins; save.keys += r.keys;
    if (r.city && r.index < FREE_I) r.rows.push(...hookResult(r)); // streak, daily missions, rank: their coins are banked there
    if (race && race.i === r.index && !race.done) { /* the race is settled the moment the player crosses the line */
      race.done = true; const place = r.stars > 0 ? 1 + race.rivals.filter((rv) => rv.p >= 1).length : 4, prize = [250, 120, 50, 10][place - 1], tok = place === 1 ? 1 : 0;
      save.coins += prize; save.tokens = (save.tokens || 0) + tok; const rs = save.raceStats || (save.raceStats = { runs: 0, wins: 0 }); rs.runs++; if (place === 1) rs.wins++;
      r.rows.push({ label: 'Rival Race', value: `${ORD[place - 1]} of 4${tok ? ' · +1 🎟️' : ''}`, coins: prize }); r.racePlace = place; r.racePrize = prize;
      { const done = race.rivals.filter((rv) => rv.p >= 1).sort((a, b) => a.T - b.T), rest = race.rivals.filter((rv) => rv.p < 1).sort((a, b) => b.p - a.p), me = { n: 'YOU', c: '#ffd23f', me: true }; r.raceOrder = place === 4 && r.stars <= 0 ? [...done, ...rest, me] : [...done, me, ...rest]; $('hud-race').hidden = true; }
      setTimeout(() => toast(place === 1 ? `You won the race! +${prize} coins · +1 token` : `${ORD[place - 1]} place. ${race ? race.rivals.slice().sort((a, b) => a.T - b.T)[0].n : 'A rival'} got there first. +${prize} coins`), 900); }
    setTimeout(newBalls, 2600);
    { /* the stage's ranking board: biggest ball. Kept on this phone, and sent to the world board when the game is online */
      const rw = $('res-world'); rw.hidden = true;
      if (r.city && r.index < FREE_I && r.city.size > 0) { const board = stageBoard(r.index), nm = signSwap(getLevel(r.index).name || 'Stage ' + (r.index + 1)), old = localBest(board), pr = postRun(board, r.city.size, r.time || 0), nb = !old || r.city.size > old.v;
        rw.hidden = false; rw.innerHTML = `<b>${nb ? 'NEW BEST!' : 'Stage best'}</b><span>${sizeLabel((nb ? r.city.size : old.v) / 2)}</span><small>${worldOn() ? 'World board ▸' : 'Board ▸'}</small>`; rw.classList.toggle('new', nb); rw.onclick = () => { sfx.tick(); openBoard(board, nm); };
        pr.then((res) => { if (lastResult === r && res.world && res.world.place) rw.querySelector('small').textContent = `World #${res.world.place} of ${res.world.count} ▸`; }); } }
    const grown = addGrowth(r.eaten);
    r.evolvedTo = grown.evolvedTo; r.formBefore = formBefore;
    persist();
    if (LEVELS.every((l, i) => l.world !== 0 || save.stars[i] === 3)) setTimeout(() => secret('stars1'), 1500);

    await wait(650);
    if (lastResult !== r) return;
    $('tap-hint').classList.remove('on');
    // Rows first, verdict last. A tap anywhere on the sheet skips the counting.
    let skip = false; const sheet = $('result').firstElementChild, onSkip = (e) => { if (!e.target.closest('button')) skip = true; };
    sheet.addEventListener('pointerdown', onSkip);
    const pause = (ms) => (skip ? Promise.resolve() : wait(ms));
    const title = $('res-title'); title.classList.remove('stamp'); title.style.visibility = 'hidden';
    title.textContent = r.racePlace ? ['1ST PLACE!', '2ND PLACE!', '3RD PLACE', '4TH PLACE'][r.racePlace - 1] : r.index === FREE_I && !(r.city && r.city.mega) ? 'NICE ROAM!' : r.city && r.city.mega ? 'MEGA CHAD!' : r.stars === 3 ? 'GLUGTASTIC!' : r.stars === 2 ? 'BIG ORB!' : 'BURP.';
    $('result').firstElementChild.classList.toggle('racing', !!r.racePlace); { const fr = r.index === FREE_I; $('res-stars').style.display = $('res-jar').style.display = fr ? 'none' : ''; if (fr) r.rank = null; } /* Free Roam has no stars and no rank */
    { const rr = $('res-race'); rr.hidden = !r.racePlace; if (r.racePlace) rr.innerHTML = `<div class="rr-row">${r.raceOrder.map((q, k) => `<span class="${q.me ? 'me' : ''}"><i style="background:${q.c}">${k + 1}</i>${q.n}</span>`).join('')}</div><small>Race prize: +${r.racePrize} coins${r.racePlace === 1 ? ' · +1 token' : ''}</small>`; }
    const rowsEl = $('res-rows'); rowsEl.innerHTML = '';
    { let b = $('res-rank'); if (!b) { b = document.createElement('div'); b.id = 'res-rank'; b.className = 'res-rank'; $('res-stars').after(b); }
      const col = { S: '#ffd23f', A: '#ff6fc3', B: '#5ff6ff', C: '#8fe03a', D: '#c9c4bb' }[r.rank];
      { let ms = $('res-missions'); if (!ms) { ms = document.createElement('div'); ms.id = 'res-missions'; ms.className = 'res-missions'; b.after(ms); }
        ms.style.display = r.medals != null ? 'flex' : 'none'; if (r.medals != null) ms.innerHTML = MISSIONS.map((q, k) => `<span class="${r.medals >> k & 1 ? 'on' : ''}${r.medalsNew >> k & 1 ? ' new' : ''}" title="${q.name}">${q.icon}<small>${q.name}</small></span>`).join(''); }
      b.style.display = r.rank && !r.racePlace ? 'flex' : 'none'; /* in a race the place is the verdict */ if (r.rank) b.innerHTML = `<span>RANK</span><b style="background:${col}">${r.rank}</b>${r.air && (r.air.loops || r.air.rails || r.air.tricks) ? `<small>🌀 ${r.air.loops} · 🛤️ ${r.air.rails} · 🤸 ${r.air.tricks}</small>` : ''}`; }
    const hat = HATS.filter((h) => h.how === 'shop' && !save.hats.includes(h.id)).sort((a, b) => a.cost - b.cost)[0];
    $('res-unlock').innerHTML = hat ? `<span>🎩 ${hat.name}</span><div class="bar thin"><i style="width:${Math.min(100, (save.coins - r.coins) / hat.cost * 100)}%"></i></div><b>${Math.min(save.coins, hat.cost)}/${hat.cost}</b>` : '';
    { const nu = nextUp(); if (nu) $('res-unlock').innerHTML += `<span>${nu.icon} ${nu.name} Lv ${nu.lv + 1}</span><div class="bar thin"><i style="width:${Math.min(100, save.coins / nu.cost * 100)}%"></i></div><b>${Math.min(save.coins, nu.cost)}/${nu.cost}</b>`; }
    $('res-meal').textContent = `“${r.name}”` + (r.air && r.air.big && THINGS[r.air.big] && r.air.bigN > 1 ? ` · as big as ${r.air.bigN} ${THINGS[r.air.big].icon}` : '') ;
    if (r.snacks) r.rows.push({ label: 'Snacks for your Clankers', value: `+${r.snacks} 🍪`, coins: 0 }); if (r.tokens) r.rows.push({ label: 'Tokens for balls and seeds', value: `+${r.tokens} 🎟️`, coins: 0 });
    $('res-grumps').textContent = `${r.out}/${r.total}`; $('res-chonk').textContent = r.m; $('res-chonk').classList.toggle('long', $('res-chonk').textContent.length > 9); $('res-coins').textContent = '+0';
    const stars = [...$('res-stars').children]; stars.forEach((s) => s.classList.remove('on'));
    $('res-form').textContent = `Glugpedia ${found()}/${THING_IDS.length}`;
    const newN = r.city ? r.city.finds.length : 0; $('res-growth').style.transition = 'none'; $('res-growth').style.width = `${((found() - newN) / THING_IDS.length) * 100}%`;
    $('res-next').textContent = newN ? `+${newN} new: ${r.city.finds.slice(0, 5).map((id) => THINGS[id].icon).join(' ')}` : 'No new finds';
    const k = Math.min(3, save.keys);
    $('res-keys').innerHTML = [0, 1, 2].map((i) => `<i class="${i < k ? 'on' : ''}">🔑</i>`).join('') + (k >= 3 ? '<b style="font-size:14px;margin-left:6px">Vault unlocked!</b>' : '');
    const c = r.city || {}; $('res-jar').textContent = c.size < c.goal ? `⭐⭐ Grow to ${c.goal} m before the finish` : !c.landmark ? `⭐⭐⭐ Get big enough to glug the ${THINGS[c.landmarkId] ? THINGS[c.landmarkId].name : 'landmark'}` : !r.clean ? 'Crown: no bonks and no falls' : 'A perfect roll. Chad is proud of you';
    { const ms = (r.rows || []).find((q) => /^Missed: /.test(q.label)); if (ms) $('res-jar').textContent = `${r.stars === 2 && c.landmark && c.size >= c.goal ? '⭐⭐⭐ ' : '🎯 '}${ms.label} · ${ms.value}`; }
    $('res-next-btn').textContent = k >= 3 ? 'OPEN THE VAULT ▸' : 'NEXT ▸';
    show('hud', 'result');
    sfx.win();
    await pause(300);
    let total = 0;
    for (const row of r.rows || []) {
      if (lastResult !== r) return;
      const el = document.createElement('div'); el.className = 'res-row'; el.innerHTML = `<span>${row.label}</span><i>${row.value}</i><b>${row.coins ? '+' + row.coins : ''}</b>`; rowsEl.appendChild(el);
      total += row.coins; $('res-coins').textContent = `+${total}`;
      if (!skip) { sfx.tick(); await wait(130); }
    }
    await pause(150);
    for (let i = 0; i < r.stars; i++) { if (lastResult !== r) return; stars[i].classList.add('on'); sfx.star(i); haptic(20); await pause(260); }
    if (lastResult !== r) return;
    title.style.visibility = ''; title.classList.add('stamp'); sfx.impact(); haptic(45);
    sheet.removeEventListener('pointerdown', onSkip);
    const ub = $('res-unlock').querySelector('i'); if (ub && hat) ub.style.width = `${Math.min(100, save.coins / hat.cost * 100)}%`;
    void $('res-growth').offsetWidth;
    $('res-growth').style.transition = '';
    $('res-growth').style.width = `${(found() / THING_IDS.length) * 100}%`;
    $('res-coins').textContent = `+${r.coins}`; sfx.coin();
  });
  function nextAfterResult(r) {
    const queue = [];
    if (r.evolvedTo) queue.push(() => evolve(r.formBefore, r.evolvedTo));
    if (save.keys >= 3) queue.push(fridge);
    if (r.index === homeEnd() && !save.seenEnding) queue.push(ending);
    { // a city's last street, landmark glugged: its ending scene plays once
      const d = getLevel(r.index), outs = save.cityOutros || (save.cityOutros = []);
      if (d.signScene && r.city && r.city.landmark && !save.chadwood) queue.push(() => showStory(signStory(d.tour), () => { save.chadwood = true; persist(); setSignWord('CHADWOOD'); after(); })); // HOLLYWOOD becomes CHADWOOD
      if (d.lmCity && r.city && r.city.landmark && !outs.includes(d.lmCity)) { let sl = cityOutro(d.tour); if (d.place && r.stars > 0 && getLevel(r.index + 1).place !== d.place && !(save.chadified || []).includes(d.place) && sl.length > 1) { r.onward = { ...sl[1], cap: 'Everything was back where it belongs. Chad wiped his mouth, looked at the map, and rolled on.' }; sl = sl.slice(0, 1); } /* first the glug, then the burp, then off he goes */ if (sl.length) queue.push(() => { outs.push(d.lmCity); persist(); showStory(sl, after); }); }
    }
    { const d = getLevel(r.index), seen = save.chadified || (save.chadified = []); if (d.place && r.stars > 0 && getLevel(r.index + 1).place !== d.place && !seen.includes(d.place)) { const sl = chadifyStory(d.place); if (sl.length && r.onward) sl.push(r.onward); if (sl.length) queue.push(() => { seen.push(d.place); persist(); showStory(sl, after); }); } }
    { const d = getLevel(r.index); if (d.lmCity && r.city && r.city.landmark && !save.gardenOpen) queue.push(() => loadClanker().then(() => showStory(gluggletStory(d.tour), () => { save.gardenOpen = true; gardenState(); persist(); gardenLock(); toast('🤖 The Clanker Garden is open!'); after(); }))); }
    { const d = getLevel(r.index), nx = r.index + 1, same = d.place && getLevel(nx).place === d.place;
      if (!d.place || same) queue.push(() => play(nx));
      else if (r.stars > 0) {
        if (chapterDone(0, save) && !save.rocketSeen) queue.push(() => showStory(rocketStory(), () => { save.rocketSeen = true; save.lastPlace = 'Mars'; persist(); after(); }));
        queue.push(() => { { const ni = nextLevel(save); let np = ni >= 0 ? getLevel(ni).place : null; if (!np && picksLeft(save) > 0) { const lp = nextLocked(); if (lp) { save.lastPlace = lp; if (worldIdOf(placeLevels(lp)[0]) === 'earth') { hubAt = 'earth'; hubCityAt = lp; } /* a locked planet stays off the map view: the PLAY button opens it */ persist(); } } if (np) { save.lastPlace = np; hubAt = worldIdOf(ni); hubCityAt = hubAt === 'earth' ? np : null; persist(); } } /* the globe turns to the next place for you to tap into */ goHome(); toast(picksLeft(save) ? `🎉 ${placeName(d.place)} done! Pick a new place to unlock!` : `🎉 ${placeName(d.place)} done!`); });
      } else queue.push(() => play(r.index)); }
    const step = () => { const fn = queue.shift(); after = step; fn(); };
    step();
  }
  $('res-next-btn').addEventListener('click', () => { const r = lastResult; lastResult = null; if (race) { endRace(); if (save.keys >= 3) { after = goHome; fridge(); } else goHome(); return; } nextAfterResult(r); });
  $('res-replay').addEventListener('click', () => { const r = lastResult; lastResult = null; if (race && race.i === r.index) { startRace(r.index); return; } play(r.index); });
  $('res-home').addEventListener('click', () => { lastResult = null; goHome(); });
  // Share: a picture card of the moment (the live 3D view with the size and the brag on top), or just the words where pictures can't be shared
  async function shareCard(r, text) {
    game.renderer.render(game.scene, game.camera); // draw now, so the canvas still holds the frame when it is copied
    const src = game.canvas, W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), k = Math.max(W / src.width, H / src.height), w = src.width * k, h = src.height * k;
    x.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
    const g = x.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, 'rgba(20,16,48,0)'); g.addColorStop(1, 'rgba(20,16,48,.88)'); x.fillStyle = g; x.fillRect(0, H * 0.55, W, H * 0.45);
    const line = (t, y, px, fill) => { x.font = `${px}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = px * 0.22; x.strokeStyle = '#1b1638'; x.strokeText(t, W / 2, y, W - 80); x.fillStyle = fill; x.fillText(t, W / 2, y, W - 80); };
    const big = r.city && r.city.landmarkId && r.city.landmark && THINGS[r.city.landmarkId] ? `I glugged a ${THINGS[r.city.landmarkId].name.toLowerCase()}! ${THINGS[r.city.landmarkId].icon}` : `I glugged ${r.out} things!`;
    line('GLUGGABLE CHAD', 130, 96, '#ffd23f'); line(r.m.toUpperCase(), H - 300, 190, '#ffffff'); line(big, H - 190, 64, '#d6ff5a'); line(`${'★'.repeat(r.stars)}  Beat that.`, H - 90, 60, '#ffd23f');
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9)); if (!blob) return false;
    const file = new File([blob], 'gluggable-chad.jpg', { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Gluggable Chad', text }); return true; }
    return false;
  }
  $('res-share').addEventListener('click', async () => {
    const r = lastResult; if (!r) return;
    const text = `I rolled up ${r.out} things and grew to ${r.m} in Gluggable Chad! “${r.name}” ${'⭐'.repeat(r.stars)} Beat that.`;
    try {
      if (await shareCard(r, text)) return;
      if (navigator.share) await navigator.share({ title: 'Gluggable Chad', text });
      else { await navigator.clipboard.writeText(text); toast('Copied! Paste it to a friend'); }
    } catch (e) { /* share sheet dismissed */ }
  });

  // ------------------------------------------------------------ evolution
  async function evolve(from, to) {
    const f = FORMS[to];
    game.showStage(from, save.hat);
    $('ev-title').textContent = "What's happening?!";
    document.querySelector('#evolve .sheet').classList.remove('on');
    show('evolve');
    for (let i = 0; i < 5; i++) { game.petStage(); await wait(280 - i * 35); }
    game.flash('#ffffff'); sfx.evolve(); haptic(120);
    game.showStage(to, save.hat); game.stageConfetti(); game.fx.shake(0.8);
    $('ev-title').textContent = `${FORMS[from].name} evolved!`;
    $('ev-name').textContent = f.name; $('ev-desc').textContent = f.desc;
    $('ev-perk').textContent = f.flavor ? `${FLAVORS[f.flavor].icon} ${FLAVORS[f.flavor].power} is ${20 * (f.stage - 1)}% stronger` : '';
    $('ev-perk').style.display = f.flavor ? 'block' : 'none';
    await wait(500);
    document.querySelector('#evolve .sheet').classList.add('on');
  }
  $('ev-ok').addEventListener('click', () => { const fn = after; after = null; if (fn) fn(); else goHome(); });

  // ------------------------------------------------------------ ending (after the last hand-made level)
  function ending() {
    save.seenEnding = true; persist();
    game.showStage(save.form, save.hat); game.stageConfetti(); sfx.win();
    $('credits-roll').innerHTML = `
      <h3>THE END</h3>The mountain is inside the orb.<br>So is most of the city.<br>Chad waves at everyone in there.
      <h3>YOUR RUN</h3>${totalStars()} of ${totalLevels() * 3} stars<br>${save.secrets.length} of ${SECRETS.length} golden things<br>${found()} of ${THING_IDS.length} Glugpedia pages<br>${save.gulpTotal || 0} things glugged
      <h3>…BUT THE ORB IS HUNGRY AGAIN</h3>The city is rebuilding.<br>Free Roll levels now go on forever.<br><br>Missing stars? Missing snacks?<br>The Map remembers.
      <br><br><br>Thanks for playing.`;
    $('credits-close').textContent = 'Seconds! ▸';
    endingOpen = true;
    show('credits');
  }
  let endingOpen = false;

  // ------------------------------------------------------------ treasure fridge
  function chestSVG(i) {
    const hue = [0, 8, -6, 12, -10, 5, -3, 10, -8][i % 9];
    return `<svg viewBox="0 0 100 92" aria-hidden="true">
      <ellipse cx="50" cy="86" rx="46" ry="6" fill="rgba(0,0,0,.35)"/>
      <g style="filter:hue-rotate(${hue}deg)">
      <rect x="8" y="44" width="84" height="40" rx="7" fill="#b86a2b" stroke="#2b1f45" stroke-width="4"/>
      <path d="M10 58h80M10 71h80" stroke="#8a4d1c" stroke-width="3"/>
      <rect x="8" y="44" width="84" height="9" fill="#8a4d1c" opacity=".35"/>
      <rect x="20" y="44" width="9" height="40" fill="#e3e7f0" stroke="#2b1f45" stroke-width="3"/><rect x="71" y="44" width="9" height="40" fill="#e3e7f0" stroke="#2b1f45" stroke-width="3"/>
      <g class="inside"><ellipse cx="50" cy="44" rx="40" ry="7" fill="#ffd23f" stroke="#2b1f45" stroke-width="3"/>
        <circle cx="30" cy="40" r="7" fill="#ffc928" stroke="#2b1f45" stroke-width="2.5"/><circle cx="46" cy="36" r="7.5" fill="#ffe36a" stroke="#2b1f45" stroke-width="2.5"/><circle cx="62" cy="39" r="7" fill="#ffc928" stroke="#2b1f45" stroke-width="2.5"/><circle cx="74" cy="42" r="6" fill="#ffe36a" stroke="#2b1f45" stroke-width="2.5"/>
        <path d="M40 34l3 6M58 34l2 6" stroke="#b87a00" stroke-width="2" stroke-linecap="round"/></g>
      <g class="lid"><path d="M8 44Q8 12 50 12Q92 12 92 44Z" fill="#c9762f" stroke="#2b1f45" stroke-width="4" stroke-linejoin="round"/>
        <path d="M14 30Q50 6 86 30" stroke="#e29a52" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
        <path d="M20 15v29M80 15v29" stroke="#2b1f45" stroke-width="12"/><path d="M20 15v29M80 15v29" stroke="#e3e7f0" stroke-width="6"/>
        <g class="lockg"><rect x="42" y="36" width="16" height="16" rx="4" fill="#ffd23f" stroke="#2b1f45" stroke-width="3.5"/><circle cx="50" cy="42.5" r="2.6" fill="#2b1f45"/><path d="M50 43v5" stroke="#2b1f45" stroke-width="2.6" stroke-linecap="round"/></g></g>
      </g></svg>`;
  }
  function fridge() {
    game.showStage(save.form, save.hat);
    save.keys -= 3; persist();
    const prizes = [50, 50, 75, 100, 100, 150, 200, 300].map((c) => ({ coins: c }));
    prizes.push(save.hats.includes('flower') ? { coins: 500 } : { hat: 'flower' });
    prizes.sort(() => Math.random() - 0.5);
    let picks = 3;
    const grid = $('fridge-grid'); grid.innerHTML = '';
    $('fridge-done').disabled = true; $('fridge-sub').textContent = 'Pick 3 chests';
    { const bolts = $('vault-bolts'); if (bolts && !bolts.firstChild) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; bolts.insertAdjacentHTML('beforeend', `<circle cx="${100 + Math.cos(a) * 85}" cy="${100 + Math.sin(a) * 85}" r="4.2"/>`); } const w = $('vault-wheel'); if (w) { w.style.animation = 'none'; void w.getBoundingClientRect(); w.style.animation = ''; } }
    const label = (p) => (p.hat ? `<b>${HAT_ICON[p.hat]}</b>NEW HAT!` : `<b class="gcoin"></b>${p.coins}`);
    prizes.forEach((p, i) => {
      const b = document.createElement('button'); b.className = 'chest'; b.style.setProperty('--i', i);
      b.innerHTML = chestSVG(i) + '<span class="beam"></span><span class="prize"></span>';
      b.addEventListener('click', () => {
        if (picks <= 0 || b.classList.contains('open')) return;
        picks--; b.classList.add('open'); b.querySelector('.prize').innerHTML = label(p);
        for (let k = 0; k < 16; k++) { const c = document.createElement('i'); c.className = 'coinfly'; const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, d = 50 + Math.random() * 90; c.style.setProperty('--dx', Math.cos(a) * d + 'px'); c.style.setProperty('--dy', Math.sin(a) * d + 40 + 'px'); c.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg'); c.style.animationDelay = Math.random() * 0.12 + 's'; b.appendChild(c); setTimeout(() => c.remove(), 1200); }
        if (p.hat) { save.hats.push(p.hat); sfx.secret(); toast(`🎩 New hat: ${HATS.find((h) => h.id === p.hat).name}!`); } else { save.coins += p.coins; sfx.coin(); }
        haptic(25); persist();
        $('fridge-sub').textContent = picks ? `Pick ${picks} more` : 'What a haul!';
        if (picks === 0) {
          $('fridge-done').disabled = false;
          [...grid.children].forEach((d, i) => { if (!d.classList.contains('open')) { d.classList.add('open', 'dim'); d.querySelector('.prize').innerHTML = label(prizes[i]); } });
        }
      });
      grid.appendChild(b);
    });
    show('fridge');
  }
  $('fridge-done').addEventListener('click', () => { const fn = after; after = null; if (fn) fn(); else goHome(); });

  // ------------------------------------------------------------ panels
  function openPanel(id) {
    if (id === 'power') drawPower(); else if (id === 'balls') drawBalls(); else if (id === 'hats') drawHats(); else if (id === 'album') drawAlbum(); else if (id === 'map') drawMap();
    else if (id === 'secrets') drawSecrets(); else if (id === 'daily') drawDaily(); else if (id === 'settings') drawSettings(); else if (id === 'modes') drawModes(); else if (id === 'trophies') drawTrophies(); else if (id === 'records') drawRecords(); else if (id === 'cards') drawCards();
    show('home', id);
  }
  function closePanel() { enterHub(); show('home'); drawHome(); }
  // ---- five missions on every street level: reasons to come back, and a long count to fill
  const MISSIONS = [
    { icon: '🏁', name: 'Finish it', ok: () => true },
    { icon: '💎', name: '150 gems', ok: (r) => r.city && r.city.gems >= 150 },
    { icon: '🤸', name: '3 tricks or dashes', ok: (r) => r.air.tricks >= 3 },
    { icon: '🛡️', name: 'No falls, never squished', ok: (r) => !r.falls && (r.air.escapes > 0 || !getLevel(r.index).chaseText) },
    { icon: '👑', name: 'Rank S', ok: (r) => r.rank === 'S' },
    { icon: '🐣', name: 'Grab the Clanker seed', ok: (r) => r.air.lost },
  ];
  const medalCount = (i) => { let m = (save.medals || {})[i] || 0, n = 0; while (m) { n += m & 1; m >>= 1; } return n; };
  const totalMedals = () => Object.keys(save.medals || {}).reduce((n, i) => n + medalCount(i), 0);
  // ---- Power Up: four small forever-boosts, each with ten steps, so there is always a next thing to buy
  const UPS = [{ id: 'speed', name: 'Zoom', icon: '💨', per: '+2% speed' }, { id: 'jump', name: 'Spring', icon: '🦘', per: '+4% jump' }, { id: 'grow', name: 'Appetite', icon: '😋', per: '+3% growth' }, { id: 'magnet', name: 'Gem Magnet', icon: '🧲', per: 'wider gem reach' }];
  const upCost = (lv) => Math.round(150 * Math.pow(1.55, lv) / 10) * 10;
  function nextUp() { const u = save.up || {}; return UPS.filter((x) => (u[x.id] || 0) < 10).map((x) => ({ ...x, lv: u[x.id] || 0, cost: upCost(u[x.id] || 0) })).sort((a, b) => a.cost - b.cost)[0]; }
  function drawPower() {
    save.up = save.up || {}; $('power-coins').textContent = save.coins; const list = $('power-list'); list.innerHTML = '';
    for (const x of UPS) { const lv = save.up[x.id] || 0, cost = upCost(lv), row = document.createElement('div'); row.className = 'up-row';
      row.innerHTML = `<span class="ic">${x.icon}</span><div class="mid"><b>${x.name} <small>Lv ${lv}/10</small></b><small>${x.per} each step</small><div class="pips">${Array.from({ length: 10 }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div>`;
      const b = document.createElement('button'); b.className = 'btn small primary'; b.textContent = lv >= 10 ? 'MAX' : `🪙 ${cost}`; b.disabled = lv >= 10;
      b.addEventListener('click', () => { if (save.coins < cost) { sfx.deny(); toast('Not enough coins yet'); return; } save.coins -= cost; save.up[x.id] = lv + 1; persist(); sfx.buy(); haptic(20); game.useBall(); drawPower(); });
      row.appendChild(b); list.appendChild(row); }
  }
  // ---- the Glug Garden
  let garden = null;
  function openGarden() { document.body.classList.remove('hub'); hubCard(null); garden = new Garden({ onChange: drawGarden, onRaceEnd: (place, prize, tok, ball) => { toast(place === 1 ? `🏆 You won! +${prize} coins${tok ? ` · +${tok} 🎟️` : ''}` : `Place ${place}. +${prize} coins`); if (ball) setTimeout(() => toast(`🔮 Cup prize for Chad: the ${ball}!`), 1800); } }); game.startCustom(garden); show('garden'); drawGarden(); clankerCard(); playSong(GARDEN_SONG); gardenSongOn = true; /* the Garden has its own slow, calm song */ }
  /* the Garden's title card: shown the first time the Garden opens each time the app runs; a tap (or a few seconds) clears it */
  let cardShown = false;
  function clankerCard() { const c = $('clanker-card'); if (!c || cardShown) return; cardShown = true; c.hidden = false; c.classList.remove('out'); let done = false; const close = () => { if (done) return; done = true; c.classList.add('out'); setTimeout(() => { c.hidden = true; }, 380); }; c.onclick = () => { sfx.tick(); close(); }; setTimeout(close, 4500); }
  function drawGarden() {
    if (!garden) return; const gd = gardenState(), el = $('garden-panel'), R = garden.race; $('garden-coins').textContent = save.coins; $('garden-tokens').textContent = save.tokens || 0;
    $('garden-count').textContent = R && R.t < 0 && garden.count ? garden.count : R && R.place ? ['🥇', '🥈', '🥉', '4th'][R.place - 1] : '';
    const D = garden.dance, C = garden.catchG;
    if (D) { const j = D.jt > 0 ? `<div class="race-info" style="font-size:1.6em;color:${D.judge === 'MISS' ? '#ff6b6b' : '#ffd23f'}">${D.judge}</div>` : '';
      el.innerHTML = `<div class="race-info">${D.over ? (D.won ? `💃 YOU WIN! +${D.prize} coins` : `${D.op.name} wins this time. +${D.prize} coins`) : D.t < 0 ? `Tap when a ball hits the ring! ${D.me.p.name} vs ${D.op.name}` : `${D.me.p.name} ${D.score} · ${D.op.name} ${D.rs}`}</div>${j}`; return; }
    if (C) { const j = C.jt > 0 ? `<div class="race-info" style="font-size:1.4em;color:#ffd23f">${C.judge}</div>` : '';
      el.innerHTML = `<div class="race-info">${C.over ? `${C.won ? '🏆 Level cleared! ' : ''}🍩 ${C.got}/${C.goal} caught. +${C.prize} coins${C.snacks ? ` · +${C.snacks} 🍪` : ''}` : C.t < 0 ? `Drag ${C.me.p.name} under the snacks! Catch ${C.goal}, dodge the bolts` : `🍩 ${C.got}/${C.goal} · ${'❤️'.repeat(Math.max(0, C.hearts))} · ⏱ ${Math.max(0, Math.ceil(C.T - C.t))}`}</div>${j}`; return; }
    const F = garden.fight;
    if (F) { const bar = (f) => `<div class="bar thin" style="flex:1"><i style="width:${f.hp / f.max * 100}%"></i></div>`;
      el.innerHTML = `<div class="race-info">${F.over ? (F.won ? `🥋 WIN! +${F.prize} coins` : `Lost. +${F.prize} coins`) : `${F.t < 2 ? 'Tap fast to charge a BIG HIT!' : `Belt ${F.belt + 1} · power ${Math.round((F.pow || 0) * 100)}%`}`}</div><div style="display:flex;gap:8px;align-items:center;font-family:'Lilita One'"><span>${F.a.p.name}</span>${bar(F.a)}<span>vs</span>${bar(F.b)}<span>${F.b.p.name}</span></div>`;
      if (F.x2 > 0 && !F.over) el.insertAdjacentHTML('beforeend', '<div class="race-info" style="font-size:1.5em;color:#ffd23f">💥 BIG HIT ×2!</div>'); return; }
    if (R) { const m0 = R.runners[0].p; el.innerHTML = `<div class="race-info">${R.place ? `Finished! +${R.prize} coins` : R.t < 0 ? `Tap to cheer ${m0.name} into a sprint! Cup ${R.cup + 1}` : R.burst > 0 ? '📣 The crowd cheers: SPRINT!' : R.cheers > 0 ? `📣 TAP! ${R.cheers} cheer${R.cheers > 1 ? 's' : ''} left` : `Go, ${m0.name}!`}</div>`; return; }
    const pet = gd.pets[garden.sel]; el.innerHTML = '';
    const tabs = document.createElement('div'); tabs.className = 'pet-tabs';
    gd.pets.forEach((p, i) => { const b = document.createElement('button'); b.className = i === garden.sel ? 'sel' : ''; b.textContent = p.name; b.addEventListener('click', () => { garden.select(i); sfx.tick(); drawGarden(); }); tabs.appendChild(b); });
    { const n = SEEDS.reduce((a, x) => a + (gd.seeds[x.id] || 0), 0), growing = gd.plots.filter(Boolean).length, b = document.createElement('button'); b.textContent = `🌱 ${n} seed${n === 1 ? '' : 's'}${growing ? ` · ${growing} growing` : ''}`; b.addEventListener('click', () => toast(n ? 'Walk Chad up to an empty plot at the back to plant a seed' : 'Buy seeds at the Clanker Store, or find them past the loops in the levels')); tabs.appendChild(b); }
    el.appendChild(tabs);
    const head = document.createElement('div'); head.className = 'pet-head'; head.innerHTML = `<b>${pet.name} ✏️ <small>the ${stageName(pet)}</small> <span class="rank rank-${rankOf(pet)}">${rankOf(pet)} RANK</span></b><small>⚡ ${petTotal(pet)}${nextRankAt(pet) ? `/${nextRankAt(pet)}` : ' TOP!'} · 🏆 ${pet.wins} · 🍪 ${gd.snacks || 0}</small>`; el.appendChild(head);
    head.querySelector('small:last-child').textContent += ` · 💗 ${pet.bond || 0}`;
    { /* what Chad can do right where he is standing */
      const cx = garden.ctx, row = document.createElement('div'); row.className = 'ctx-row'; const fmt = (ms) => { const m = Math.ceil(ms / 60000); return ms < 90000 ? `${Math.ceil(ms / 1000)} s` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
      const add = (label, fn, cls = '') => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.style.flex = '1'; b.textContent = label; b.addEventListener('click', fn); row.appendChild(b); return b; }, hint = (t) => { const h = document.createElement('small'); h.className = 'ctx-hint'; h.textContent = t; row.appendChild(h); };
      if (cx && cx.type === 'hold') { add('🎯 Throw', () => garden.throwPet(), 'primary'); add('⬇️ Put down', () => garden.putDown()); }
      else if (cx && cx.type === 'pet') { add('🤲 Pick up', () => garden.pickUp(), 'primary'); add('💗 Pet', () => garden.petIt()); }
      else if (cx && cx.type === 'plot') { const pl = gd.plots[cx.i], left = plotLeft(pl);
        if (!pl) { const own = SEEDS.filter((x) => gd.seeds[x.id] > 0); if (!own.length) hint('🌱 An empty plot. Buy a seed at the Clanker Store, or find one past a loop.');
          for (const x of own) add(`${x.icon} Plant ${x.name.replace(' Seed', '')} ×${gd.seeds[x.id]}`, () => { if (!plantSeed(cx.i, x.id)) return; sfx.buy(); haptic(20); garden.drawPlots(); toast(`🌱 Planted! Ready in ${fmt(plotLeft(gd.plots[cx.i]))}`); drawGarden(); }, 'primary'); }
        else if (left > 0) hint(`⏳ ${(SEEDS.find((x) => x.id === pl.seed) || SEEDS[0]).name} growing: ${fmt(left)} left. Come back and pluck it!`);
        else add('🫳 Pluck your new Clanker!', () => { const p = pluck(cx.i); if (!p) { sfx.deny(); toast(`The Garden is full (${MAX_PETS} Clankers)`); return; } sfx.win ? sfx.win() : sfx.buy(); haptic(40); garden.drawPlots(); garden.build(); garden.select(gd.pets.length - 1); toast(`🎉 ${p.name} sprouted: ${rankOf(p)} RANK!`); drawGarden(); }, 'primary'); }
      else if (cx && cx.type === 'store') add(garden.storeOpen ? '✕ Close the store' : '🛒 Open the Clanker Store', () => { garden.storeOpen = !garden.storeOpen; garden.feedOpen = garden.playOpen = false; sfx.tick(); drawGarden(); }, 'primary');
      else hint('🕹️ Drag anywhere to walk. Go up to a Clanker, a plot or the store.');
      el.appendChild(row); }
    if (garden.storeOpen) { const sg = document.createElement('div'); sg.className = 'feed-grid';
      for (const x of SEEDS) { const b = document.createElement('button'); b.innerHTML = `<b>${x.icon} ${x.name}</b><br><small>${x.coins ? '🪙 ' + x.coins : '🎟️ ' + x.tokens} · ${x.hint} · you have ${gd.seeds[x.id] || 0}</small>`;
        b.addEventListener('click', () => { if (!buySeed(x.id)) { sfx.deny(); toast(x.coins ? 'Not enough coins yet' : 'Not enough tokens yet. Win Clanker races or get B, A and S ranks'); return; } sfx.buy(); haptic(20); toast(`${x.icon} ${x.name} bought. Plant it in a plot!`); drawGarden(); }); sg.appendChild(b); }
      { const b = document.createElement('button'); b.innerHTML = '<b>🍪 Snack box ×5</b><br><small>🪙 200 · feeds any skill</small>'; b.addEventListener('click', () => { if (save.coins < 200) { sfx.deny(); toast('Not enough coins yet'); return; } save.coins -= 200; gd.snacks = (gd.snacks || 0) + 5; persist(); sfx.buy(); drawGarden(); }); sg.appendChild(b); }
      { const b = document.createElement('button'); b.innerHTML = `<b>🎟️ Tokens: ${save.tokens || 0}</b><br><small>Earn them with B, A and S ranks and Clanker race wins. Token packs: coming soon</small>`; b.addEventListener('click', () => toast('🎟️ S rank +3, A rank +2, B rank +1, race win +2 or more')); sg.appendChild(b); }
      el.appendChild(sg); }
    const grid = document.createElement('div'); grid.className = 'feed-grid'; if (!garden.feedOpen) grid.style.display = 'none'; // the feed buttons fold away, so you can see your Clankers
    for (const k of SKILLS) { const lv = pet[k.id], c = feedCost(pet, k.id), b = document.createElement('button'); b.disabled = lv >= MAX_SKILL;
      b.innerHTML = `<b>${k.food} ${k.name} ${lv}/${MAX_SKILL}</b><br><small>${lv >= MAX_SKILL ? 'Maxed!' : `Feed · ${gd.snacks > 0 ? '🍪 1 snack' : `🪙 ${c}`} · ${k.hint}`}</small>`;
      b.addEventListener('click', () => { if (gd.snacks > 0 && pet[k.id] < MAX_SKILL) { gd.snacks--; pet[k.id]++; persist(); } else if (!feed(pet, k.id)) { sfx.deny(); garden.emote('No'); toast('Not enough coins yet'); return; } sfx.gulp ? sfx.gulp() : sfx.buy(); haptic(15); garden.refresh(); drawGarden(); }); grid.appendChild(b); }
    el.appendChild(grid);
    head.querySelector('b').addEventListener('click', () => { const n = (window.prompt('Name your Clanker', pet.name) || '').trim().slice(0, 12); if (n) { pet.name = n; persist(); drawGarden(); } });
    const acts = document.createElement('div'); acts.style.cssText = 'display:flex;gap:8px';
    { const fb = document.createElement('button'); fb.className = 'btn' + (garden.feedOpen ? ' primary' : ''); fb.style.flex = '1'; fb.textContent = garden.feedOpen ? '✕ Close' : '🍩 Feed'; fb.addEventListener('click', () => { garden.feedOpen = !garden.feedOpen; garden.playOpen = garden.storeOpen = false; sfx.tick(); drawGarden(); }); acts.appendChild(fb); }
    { const pb = document.createElement('button'); pb.className = 'btn' + (garden.playOpen ? ' primary' : ' primary'); pb.style.flex = '1'; pb.textContent = garden.playOpen ? '✕ Close' : '🎮 Play'; pb.addEventListener('click', () => { garden.playOpen = !garden.playOpen; garden.pickFor = null; garden.feedOpen = garden.storeOpen = false; sfx.tick(); drawGarden(); }); acts.appendChild(pb); }
    { const sb = document.createElement('button'); sb.className = 'btn' + (garden.storeOpen ? ' primary' : ''); sb.style.flex = '1'; sb.textContent = garden.storeOpen ? '✕ Close' : '🛒 Store'; sb.addEventListener('click', () => { garden.storeOpen = !garden.storeOpen; garden.feedOpen = garden.playOpen = false; sfx.tick(); drawGarden(); }); acts.appendChild(sb); }
    // every Clanker game is open from the start and plays by itself: the Clanker's rank and skills decide how it does, and each game gets harder every time it is won
    if (garden.playOpen) { const gg = document.createElement('div'); gg.className = 'feed-grid'; const RK = (i) => RANKS[Math.max(0, Math.min(5, i))];
      for (const [icon, name, fn, hint] of [['🏁', 'Race', () => garden.startRace(), `Cup ${Math.min(4, gd.cup || 0) + 1} of 5 · rivals about ${RK(Math.min(4, gd.cup || 0) + 1)} rank`], ['🍩', 'Snack catch', () => garden.startCatch(), `Level ${Math.min(CATCH_GOAL.length - 1, gd.catchLv || 0) + 1} · catch ${CATCH_GOAL[Math.min(CATCH_GOAL.length - 1, gd.catchLv || 0)]}`], ['🥋', 'Karate', () => garden.startFight(), `Belt ${(gd.belt || 0) + 1} · rival about ${RK(Math.floor((gd.belt || 0) / 2))} rank`], ['💃', 'Dance-off', () => garden.startDance(), `Stage ${(gd.dance || 0) + 1} · rival about ${RK(gd.dance || 0)} rank`]]) {
        const b = document.createElement('button'); b.innerHTML = `<b>${icon} ${name}</b><br><small>${hint}</small>`;
        b.addEventListener('click', () => { sfx.tick(); if (gd.pets.length > 1) { garden.pickFor = { icon, name, fn }; drawGarden(); } else { garden.playOpen = false; fn(); } }); gg.appendChild(b); }
      const note = document.createElement('small'); note.className = 'ctx-hint'; note.style.cssText = 'grid-column:1/-1;text-align:center'; note.textContent = gd.pets.length > 1 ? 'Pick a game, then pick which Clanker plays it. A higher rank does better.' : `${pet.name} plays, you help: tap or drag. Feed it for a higher rank.`; gg.appendChild(note);
      /* more than one Clanker: after a game is tapped, choose who goes in. Best rank first, so the strongest is the top button */
      if (garden.pickFor) { const pf = garden.pickFor; gg.innerHTML = ''; gg.classList.add('cpk-grid');
        const hd = document.createElement('div'); hd.className = 'cpk-head'; hd.innerHTML = `<b>${pf.icon} ${pf.name}</b><span>Who plays?</span>`; gg.appendChild(hd);
        const order = gd.pets.map((p, i) => i).sort((a, b) => petTotal(gd.pets[b]) - petTotal(gd.pets[a]));
        for (const i of order) { const p = gd.pets[i], b = document.createElement('button'); b.className = i === garden.sel ? 'sel' : '';
          b.innerHTML = `<b>${p.name}<span class="rank rank-${rankOf(p)}">${rankOf(p)}</span></b><small>the ${stageName(p)} · power ${petTotal(p)} · ${p.wins} win${p.wins === 1 ? '' : 's'}</small>`;
          b.addEventListener('click', () => { garden.pickFor = null; garden.playOpen = false; garden.select(i); haptic(15); pf.fn(); }); gg.appendChild(b); }
        const bk = document.createElement('button'); bk.className = 'cpk-back'; bk.textContent = '‹ Other games'; bk.addEventListener('click', () => { garden.pickFor = null; sfx.tick(); drawGarden(); }); gg.appendChild(bk); }
      el.appendChild(gg); }
    el.appendChild(acts);
    // (the 'more games soon' note is gone: the screen stays clear for the Clankers)
  }
  /* coming back after a few hours: Chad kept rolling, and a small pile of coins is waiting. Never a penalty, never more than a day's worth */
  const SEEN = 'chad-seen', AWAY_H = 3; let awayPay = 0;
  const markSeen = () => { try { localStorage.setItem(SEEN, String(Date.now())); } catch (e) { /* private mode */ } };
  function checkAway() { let t = 0; try { t = +localStorage.getItem(SEEN) || 0; } catch (e) { /* private mode */ } const h = (Date.now() - t) / 3600000; markSeen(); if (t && h >= AWAY_H && save.level > 0) awayPay = Math.max(awayPay, Math.round(Math.min(24, h) * 15 / 10) * 10 + 60); }
  function showAway() { if (!awayPay || current.length !== 1 || current[0] !== 'home') return; $('welcome-text').textContent = `Chad kept rolling while you were gone. ${dailyState().claimedToday ? '' : 'Your daily gift is ready too!'}`; $('welcome-coins').textContent = `+${awayPay}`; show('home', 'welcome'); sfx.star(2); }
  $('welcome-ok').addEventListener('click', () => { save.coins += awayPay; awayPay = 0; persist(); sfx.coin(); haptic(25); show('home'); drawHome(); });
  checkAway(); setInterval(() => { if (!document.hidden) markSeen(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) markSeen(); else { checkAway(); showAway(); } });
  $('garden-btn').addEventListener('click', () => { sfx.tick(); openGarden(); });
  $('garden-back').addEventListener('click', () => { if (garden && garden.busy()) garden.quit(); garden = null; goHome(); });

  // Postcards: one for every city whose landmark has been glugged; tap one to replay that city's story
  function drawCards() {
    const got = new Set([...placesDone(save), ...(save.cityOutros || [])]), grid = $('cards-grid'); grid.innerHTML = '';
    let n = 0;
    TOUR.forEach((c, ci) => { if (!ACTIVE.includes(c.city)) return;
      const owned = got.has(c.city); if (owned) n++;
      const t = document.createElement('button'); t.className = `tile card${owned ? '' : ' locked'}`;
      const pic = owned ? storyPicture(game, { k: 'goal', ci }) : null;
      t.innerHTML = `${pic ? `<img src="${pic}" alt="">` : '<span class="big">📮</span>'}<b>${owned ? c.city : '???'}</b><small>${owned ? c.country : '🔒 Finish ' + c.city}</small>`;
      t.addEventListener('click', () => {
        if (!owned) { sfx.deny(); toast(`Glug ${c.sight} to collect this postcard`); return; }
        sfx.tick(); showStory([...cityStory(ci), ...cityOutro(ci)], () => openPanel('cards'));
      });
      grid.appendChild(t);
    });
    $('cards-count').textContent = `${n}/${ACTIVE.length}`;
  }
  // New balls are handed out wherever progress is made; the badge stays until the Balls screen is opened.
  function newBalls() {
    const got = syncBalls();
    if (got.length) { save.ballsNew = true; persist(); sfx.secret(); toast(`🔮 New ball: ${got.map((b) => b.name).join(', ')}!`); }
    const fits = syncOutfits(); /* outfits are won the same way: by finishing places and winning Clanker cups */
    if (fits.length) setTimeout(() => { sfx.secret(); toast(`👕 New outfit: ${fits.map((o) => o.name).join(', ')}! It is in the Wardrobe.`); }, got.length ? 2200 : 0);
    return got;
  }
  const wearOutfit = () => setChadOutfit(OUTFITS.find((o) => o.id === save.outfit && o.id !== 'classic') || null); wearOutfit();
  function drawBalls() {
    newBalls(); save.ballsNew = false; persist();
    const have = save.balls.length;
    $('balls-sub').textContent = `${have} of ${BALLS.length} · 🎟️ ${save.tokens || 0} tokens · finish cities, win Clanker cups or spend tokens to get more`;
    const grid = $('balls-grid'); grid.innerHTML = '';
    for (const b of BALLS) {
      const owned = save.balls.includes(b.id), sel = save.ball === b.id;
      const left = b.gifts ? b.gifts - save.daily.streak : 0;
      const how = b.tokens ? `Buy for 🎟️ ${b.tokens}` : b.cup ? `Win Clanker race cup ${b.cup}` : b.city ? `Finish ${b.city}` : `${left} more daily gift${left === 1 ? '' : 's'}`;
      const t = document.createElement('button'); t.className = `tile${sel ? ' sel' : ''}${owned ? '' : ' locked'}`;
      t.innerHTML = `<span class="ballsw" style="background:#${b.color.toString(16).padStart(6, '0')}"></span><b>${b.name}</b><small>${b.perk}</small><small>${sel ? 'Rolling' : owned ? 'Tap to roll' : '🔒 ' + how}</small>`;
      t.addEventListener('click', () => {
        if (!owned && b.tokens) { if ((save.tokens || 0) < b.tokens) { sfx.deny(); toast(`Need ${b.tokens - (save.tokens || 0)} more tokens. Get B, A and S ranks or win Clanker races`); return; } save.tokens -= b.tokens; save.balls.push(b.id); save.ball = b.id; persist(); sfx.buy(); haptic(40); game.showStage(save.form, save.hat); game.stageConfetti(); drawBalls(); return; }
        if (!owned) { sfx.deny(); toast(`${how} to unlock`); return; }
        save.ball = b.id; persist(); sfx.buy(); haptic(20); game.showStage(save.form, save.hat); game.petStage(); drawBalls();
      });
      grid.appendChild(t);
    }
  }
  function drawOutfits() {
    if (!Array.isArray(save.outfits)) save.outfits = ['classic']; syncOutfits();
    const grid = $('outfits-grid'), hex = (n) => '#' + n.toString(16).padStart(6, '0'); grid.innerHTML = '';
    $('outfits-sub').textContent = `${save.outfits.length} of ${OUTFITS.length}`;
    for (const o of OUTFITS) {
      const owned = save.outfits.includes(o.id), sel = (save.outfit || 'classic') === o.id, buy = !owned && (o.coins || o.tokens);
      const how = o.coins ? `🪙 ${o.coins}` : o.tokens ? `🎟️ ${o.tokens}` : o.cup ? `Win Clanker cup ${o.cup}` : o.city ? `Finish ${placeName(o.city)}` : '';
      const t = document.createElement('button'); t.className = `tile${sel ? ' sel' : ''}${owned ? '' : buy ? ' buy' : ' locked'}`;
      t.innerHTML = `<span class="fitsw" style="--sh:${hex(o.shirt)};--pa:${hex(o.pants)};--tr:${hex(o.trim ?? 0xffd23c)};--so:${hex(o.shoes ?? o.shirt)}"><i></i><i></i><i></i></span><b>${o.name}</b><small>${sel ? 'Wearing' : owned ? 'Tap to wear' : buy ? how : '🔒 ' + how}</small>`;
      t.addEventListener('click', () => {
        if (!owned) {
          if (!buy) { sfx.deny(); toast(`${how} to win this outfit`); return; }
          if (o.coins) { if (save.coins < o.coins) { sfx.deny(); toast(`Need ${o.coins - save.coins} more coins`); return; } save.coins -= o.coins; }
          else { if ((save.tokens || 0) < o.tokens) { sfx.deny(); toast(`Need ${o.tokens - (save.tokens || 0)} more tokens. Get B, A and S ranks or win Clanker races`); return; } save.tokens -= o.tokens; }
          save.outfits.push(o.id); save.outfit = o.id; persist(); wearOutfit(); sfx.buy(); haptic(40); game.stageConfetti(); drawHats(); return;
        }
        save.outfit = o.id; persist(); wearOutfit(); sfx.buy(); haptic(20); game.petStage(); drawHats();
      });
      grid.appendChild(t);
    }
  }
  function drawHats() {
    drawOutfits(); $('hats-sub').textContent = `${save.hats.length} of ${HATS.length}`;
    $('hats-coins').textContent = save.coins;
    const grid = $('hats-grid'); grid.innerHTML = '';
    for (const h of HATS) {
      const owned = save.hats.includes(h.id), sel = save.hat === h.id;
      const how = { shop: `🪙 ${h.cost}`, fridge: 'In the Treasure Vault', daily: 'Daily day 7', secret: '3 Golden Snacks', free: '' }[h.how];
      const t = document.createElement('button'); t.className = `tile${sel ? ' sel' : ''}${owned ? '' : h.how === 'shop' ? ' buy' : ' locked'}`;
      t.innerHTML = `<span class="big">${HAT_ICON[h.id]}</span><b>${h.name}</b><small>${sel ? 'Wearing' : owned ? 'Tap to wear' : how}</small>`;
      t.addEventListener('click', () => {
        if (owned) { save.hat = h.id; persist(); game.showStage(save.form, save.hat); game.petStage(); drawHats(); return; }
        if (h.how !== 'shop') { sfx.deny(); toast(`Find it: ${how}`); return; }
        if (save.coins < h.cost) { sfx.deny(); toast(`Need ${h.cost - save.coins} more coins`); return; }
        save.coins -= h.cost; save.hats.push(h.id); save.hat = h.id; persist();
        sfx.buy(); haptic(40); game.showStage(save.form, save.hat); game.stageConfetti(); drawHats();
      });
      grid.appendChild(t);
    }
  }
  /* Pictures for tiles: each thing photographed from its own 3D model the first time its tile scrolls into view (the emoji is the stand-in until then) */
  const watchers = new WeakMap();
  function thumbWatch(root) { let w = watchers.get(root); if (!w) { w = new IntersectionObserver((list) => { for (const e of list) { if (!e.isIntersecting) continue; const t = e.target, id = t.dataset.thumb; w.unobserve(t); const src = thingThumb(game, id); if (!src) continue; const sp = t.querySelector('.big'); if (sp) sp.outerHTML = `<img class="thumb" alt="" src="${src}">`; } }, { root, rootMargin: '120px' }); watchers.set(root, w); } return w; }
  function drawAlbum() {
    const grid = $('album-grid'), book = save.gulpedia || {}; grid.innerHTML = '';
    $('album-count').textContent = `${found()}/${THING_IDS.length}`;
    for (const id of THING_IDS) {
      const d = THINGS[id], n = book[id] || 0;
      const t = document.createElement('div'); t.className = `tile${n ? '' : ' locked'}`;
      t.innerHTML = `<span class="big">${n ? d.icon : '<i class="qm">?</i>'}</span><b>${n ? d.name : '???'}</b><small>${n ? `×${n} · ${sizeLabel(d.r)}` : `about ${sizeLabel(d.r)}`}</small>`;
      if (n) { t.dataset.thumb = id; thumbWatch(grid).observe(t); }
      grid.appendChild(t);
    }
    $('new-egg').hidden = true;
  }
  $('new-egg').addEventListener('click', () => { newEgg(); sfx.evolve(); game.showStage(save.form, save.hat); game.stageConfetti(); toast('🥚 A new Gobling hatched! Feed it differently this time.'); closePanel(); });

  function drawMap() {
    $('map-stars').textContent = `⭐ ${totalStars()}/${totalLevels() * 3} · 🏅 ${totalMedals()}`;
    const list = $('map-list'); list.innerHTML = '';
    // every level in play order, grouped by city; only cities you have reached (plus the next one) are listed
    const N = totalLevels(); let box = null, row = null, lastW = -1, shownLocked = 0;
    { const h = document.querySelector('#map .sheet-head h2'); if (h) h.textContent = mapTitle; }
    for (let i = 0; i < N; i++) {
      if (mapFilter && !mapFilter.has(i)) continue;
      const l = getLevel(i), open = levelOpen(i, save), st = save.stars[i] || 0;
      if (l.world !== lastW) {
        if (!open && ++shownLocked > 1) break;
        lastW = l.world; box = document.createElement('div'); box.className = 'world';
        box.innerHTML = `<h3>${open ? '' : '🔒 '}${WORLDS[l.world].name}</h3>`; row = document.createElement('div'); row.className = 'lvls';
        box.appendChild(row); list.appendChild(box);
      }
      const b = document.createElement('button'); b.className = `lvl${open ? '' : ' locked'}${i === curStage() ? ' cur' : ''}`;
      b.innerHTML = `${open ? i + 1 : '🔒'}<small>${'★'.repeat(st)}</small>${medalCount(i) ? `<small class="md">🏅${medalCount(i)}/6</small>` : ''}`; b.title = l.name;
      b.addEventListener('click', () => { if (open) play(i); else { sfx.deny(); toast('Beat the level before it first'); } });
      row.appendChild(b);
    }
    if (save.level >= N) {
      const b = document.createElement('button'); b.className = 'btn primary'; b.textContent = `Free Roll! Level ${save.level + 1} ▸`;
      b.addEventListener('click', () => play(save.level)); list.appendChild(b);
    }
  }
  function drawSecrets() {
    $('secrets-count').textContent = `${save.secrets.length}/${SECRETS.length}`;
    $('secrets-list').innerHTML = SECRETS.map((s) => { const have = save.secrets.includes(s.id); return `<div class="item${have ? '' : ' locked'}"><span class="big">${have ? '⭐' : '<i class="qm">?</i>'}</span><div><b>${have ? s.name : '???'}</b><small>${s.where}</small></div></div>`; }).join('');
  }
  function drawDaily() {
    const st = dailyState();
    $('daily-sub').textContent = st.claimedToday ? `Day ${st.day + 1} claimed. Come back tomorrow!` : `Day ${st.day + 1} of 7 — one treat a day, no rush`;
    $('daily-grid').innerHTML = DAILY.map((d, i) => {
      const done = i < st.day || (st.claimedToday && i === st.day), today = !st.claimedToday && i === st.day;
      const what = [d.coins ? `🪙 ${d.coins}` : '', d.keys ? `🔑 ×${d.keys}` : '', d.hat ? HAT_ICON[d.hat] : ''].filter(Boolean).join(' + ');
      return `<div class="day${done ? ' done' : ''}${today ? ' today' : ''}"><b>${done ? '✅' : d.hat ? '🎁' : d.keys ? '🔑' : '🪙'}</b>Day ${i + 1}<br>${what}</div>`;
    }).join('');
    const nb = BALLS.find((b) => b.gifts && !save.balls.includes(b.id));
    if (nb) $('daily-sub').textContent += ` · 🔮 ${nb.name} in ${Math.max(0, nb.gifts - save.daily.streak)} more gift${nb.gifts - save.daily.streak === 1 ? '' : 's'}`;
    $('daily-claim').disabled = st.claimedToday; $('daily-claim').textContent = st.claimedToday ? 'Claimed' : 'Claim';
    drawHooks();
  }
  // the rest of the Daily hub: streak, missions and chest, letter hunt, lucky spin, rank
  function drawHooks() {
    const h = hooks();
    $('dl-streak').textContent = h.streak; $('dl-freeze').textContent = h.freezes;
    $('dl-missions').innerHTML = h.missions.map((m) => `<div class="dl-m${m.done ? ' done' : ''}"><span>${m.done ? '✅' : '🎯'} ${missionLabel(m)}</span><b>${m.done ? 'Done' : `${m.have}/${m.need}`} · 🪙 ${m.coins}</b><div class="bar"><i style="width:${Math.min(100, m.have / m.need * 100)}%"></i></div></div>`).join('');
    { const ev = event(), prize = (p) => [p.coins ? `🪙${p.coins}` : '', p.keys ? `🔑${p.keys}` : '', p.freeze ? '🧊' : ''].filter(Boolean).join(' ');
      $('ev-name2').textContent = `${ev.theme.icon} ${ev.theme.name}`;
      $('ev-sub').textContent = `Every glug is a point; ${ev.theme.what} count triple. ${ev.pts} points · ${ev.daysLeft} day${ev.daysLeft === 1 ? '' : 's'} left`;
      const from = ev.claimed ? TRACK[ev.claimed - 1].at : 0; $('ev-bar').style.width = ev.next ? `${Math.max(0, Math.min(100, (ev.pts - from) / (ev.next.at - from) * 100))}%` : '100%';
      $('ev-track').innerHTML = TRACK.map((p, i) => `<div class="${i < ev.claimed ? 'got' : i === ev.claimed && ev.ready ? 'ready' : ''}"><b>${i < ev.claimed ? '✅' : p.at}</b>${prize(p)}</div>`).join('');
      const eb = $('ev-claim'); eb.disabled = !ev.ready; eb.textContent = !ev.next ? 'All prizes won!' : ev.ready ? `Claim ${prize(ev.next)}` : `${ev.next.at - ev.pts} points to the next prize`; }
    const all = h.missions.every((m) => m.done), cb = $('dl-chest');
    cb.disabled = !all || h.chest; cb.textContent = h.chest ? 'Chest opened' : all ? 'Open the chest! 🪙 300 + 🔑' : 'Finish all 3 for a chest: 🪙 300 + 🔑';
    $('dl-word').innerHTML = [...WORD].map((c, i) => `<span class="${i < h.letters ? 'on' : ''}">${c}</span>`).join('');
    $('dl-word-sub').textContent = h.letters >= WORD.length ? 'Word done for today! New letters tomorrow.' : `One letter hides in every level. Find the "${WORD[h.letters]}" next. All four: 🪙 250 + 🔑`;
    const wh = $('dl-wheel');
    if (!wh.childElementCount) wh.innerHTML = SPIN.map((p, i) => `<span style="transform:rotate(${i * 45 + 22.5}deg)"><i><b>${p.icon}</b>${p.text}</i></span>`).join('');
    const sb = $('dl-spin'); sb.disabled = h.spinDay === h.day; sb.textContent = sb.disabled ? 'Come back tomorrow' : 'Free spin!';
    $('dl-rank').textContent = `Rank ${h.rank + 1} · ${rankName(h.rank)}`; $('dl-rank-n').textContent = `${h.xp}/${rankNeed(h.rank)} glugs`;
    $('dl-rank-bar').style.width = `${Math.min(100, h.xp / rankNeed(h.rank) * 100)}%`;
    const bb = $('dl-buy'); bb.disabled = h.freezes >= FREEZE_MAX || save.coins < FREEZE_COST; bb.textContent = h.freezes >= FREEZE_MAX ? 'Holding the most' : `Buy · 🪙 ${FREEZE_COST}`;
    $('daily-sub').textContent += h.streak > 1 ? ` · 🔥 ${h.streak} days: +${Math.round(streakBonus(h.streak) * 100)}% coins` : '';
  }
  $('ev-claim').addEventListener('click', () => { const p = claimEvent(); if (!p) return; sfx.coin(); haptic(40); game.stageConfetti(); toast('Event prize claimed!'); drawDaily(); });
  $('dl-chest').addEventListener('click', () => { const c = claimChest(); if (!c) return; sfx.coin(); haptic(40); game.stageConfetti(); toast(`Chest! ${c.coins} coins + ${c.keys} key`); drawDaily(); });
  $('dl-buy').addEventListener('click', () => { if (!buyFreeze()) return; sfx.coin(); haptic(20); toast('🧊 Streak freeze ready'); drawDaily(); });
  { let turns = 0;
    $('dl-spin').addEventListener('click', () => {
      const r = spin(); if (!r) return;
      const wh = $('dl-wheel'); turns += 5; wh.style.transform = `rotate(${turns * 360 - (r.index * 45 + 22.5)}deg)`;
      $('dl-spin').disabled = true; sfx.stretch(0.8); haptic(15);
      setTimeout(() => { sfx.coin(); haptic(40); game.stageConfetti(); toast(`Lucky spin: ${r.prize.icon} ${r.prize.text}!`); drawDaily(); }, 3500);
    }); }
  $('daily-claim').addEventListener('click', () => {
    const r = claimDaily(); if (!r) return;
    sfx.coin(); haptic(30); game.stageConfetti();
    toast(`Got ${[r.coins ? `${r.coins} coins` : '', r.keys ? `${r.keys} key${r.keys > 1 ? 's' : ''}` : '', r.hat ? 'the Good Boy Halo' : ''].filter(Boolean).join(' + ')}!`);
    newBalls(); drawDaily();
  });
  function drawSettings() {
    for (const k of ['sfx', 'music', 'haptics', 'calm']) $(`set-${k}`).checked = save.settings[k];
    $('vol-music').value = Math.round((save.settings.musicVol ?? 1) * 100); $('vol-sfx').value = Math.round((save.settings.sfxVol ?? 1) * 100);
    $('set-stats').textContent = `${save.runs} runs · ${save.splats} splats · ${totalStars()} stars · ${save.secrets.length}/${SECRETS.length} secrets`;
    $('reset-btn').textContent = 'Reset progress';
  }
  for (const k of ['sfx', 'music', 'haptics', 'calm']) $(`set-${k}`).addEventListener('change', (e) => { save.settings[k] = e.target.checked; persist(); applySettings(); });
  // volume sliders: change as you drag, save when you let go; a tick plays so you can hear the sound level
  for (const [id, key] of [['vol-music', 'musicVol'], ['vol-sfx', 'sfxVol']]) {
    $(id).addEventListener('input', (e) => { save.settings[key] = e.target.value / 100; applySettings(); });
    $(id).addEventListener('change', () => { persist(); if (key === 'sfxVol') sfx.coin(); });
  }
  $('reset-btn').addEventListener('click', () => {
    const b = $('reset-btn');
    if (b.textContent !== 'Tap again to wipe everything') { b.textContent = 'Tap again to wipe everything'; return; }
    resetSave(); applySettings(); toast('Fresh start.'); setTimeout(() => location.reload(), 500); // start again from the title screen, story and all
  });
  { const b = $('free-btn'); if (b) b.addEventListener('click', playFree); }
  { const b = $('report-btn'); if (b) b.addEventListener('click', async () => { const text = await tlReport();
    try { if (navigator.share) { await navigator.share({ title: 'Gluggable Chad test report', text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast('📋 Copied! Paste it into a message.'); } catch (e) { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;inset:10% 5%;z-index:9999;font-size:12px'; document.body.appendChild(ta); ta.focus(); ta.select(); toast('Copy this text, then tap outside'); ta.addEventListener('blur', () => ta.remove()); } }); }
  { const b = $('free-home'); if (b) b.addEventListener('click', playFree); }
  $('credits-btn').addEventListener('click', () => {
    $('credits-roll').innerHTML = `
      <h3>GLUGGABLE CHAD</h3>Roll it. Glug it. Get HUGE!<br>© 2026 Godly Games. All rights reserved.
      <h3>A GODLY GAMES GAME</h3>Design · Code · Levels<br>made with Claude
      <h3>ART</h3>Every model is built in code<br>from spheres, boxes and cones
      <h3>SOUND</h3>Every beep and burp is synthesised<br>live in your browser
      <h3>BUILT WITH</h3>three.js (MIT)<br>cannon-es (MIT)<br>Fredoka &amp; Lilita One (OFL)
      <h3>SPECIAL THANKS</h3>Everyone who splatted ${save.splats} times<br>and tried again anyway
      <h3>NO CATS WERE HARMED</h3>They are fine. They like it in there. <span class="crumb" id="crumb">🍪</span>
      <br><br><br>Thanks for playing.`;
    $('crumb').addEventListener('click', () => { secret('credits'); $('crumb').textContent = '⭐'; });
    show('credits');
  });
  $('credits-close').addEventListener('click', () => {
    if (endingOpen) { endingOpen = false; $('credits-close').textContent = 'Back'; const fn = after; after = null; if (fn) fn(); else goHome(); return; }
    openPanel('settings');
  });

  // ------------------------------------------------------------ trophy room: every landmark Chad has glugged, to look at in 3D
  const trophyList = () => { const seen = new Set(), out = []; for (const c of TOUR) { if (!c.landmark || !THINGS[c.landmark] || seen.has(c.landmark)) continue; seen.add(c.landmark); out.push(c); } return out; };
  function drawTrophies() { const grid = $('trophies-grid'); grid.innerHTML = ''; const list = trophyList(), got = list.filter((c) => (save.gulpedia || {})[c.landmark]);
    $('trophies-sub').textContent = `${got.length} of ${list.length} landmarks glugged · tap one to look at it`;
    for (const c of list) { const have = !!(save.gulpedia || {})[c.landmark], d = THINGS[c.landmark], b = document.createElement('button'); b.className = 'trophy' + (have ? '' : ' locked');
      b.innerHTML = have ? `<span class="big">${d.icon || '🏆'}</span><b>${signSwap(c.sight || d.name)}</b><small>${signSwap(c.city)}</small>` : '<span class="big"><i class="qm">?</i></span><b>???</b><small>not glugged yet</small>'; if (have) { b.dataset.thumb = c.landmark; thumbWatch(grid).observe(b); }
      b.addEventListener('click', () => { if (!have) { toast('Glug this landmark to win its trophy'); return; } sfx.tick(); viewTrophy(c); }); grid.appendChild(b); } }
  let tv = null;
  function viewTrophy(c) { show('home', 'trophy-view'); $('tv-name').textContent = signSwap(c.sight || THINGS[c.landmark].name); $('tv-sub').textContent = `${signSwap(c.city)} · ${c.country || ''} · glugged ${(save.gulpedia || {})[c.landmark] === true ? '' : ''}by Chad`;
    const cv = $('tv-canvas'), W = cv.clientWidth || 300, H = cv.clientHeight || 300;
    if (!tv) { const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 0.1, 100); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8fb0, 1.5)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 6, 4); sc.add(sun);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 2.6), new THREE.MeshLambertMaterial({ color: 0xffd23f })); plinth.position.y = -0.15; const base = new THREE.Mesh(new THREE.BoxGeometry(3, 0.3, 3), new THREE.MeshLambertMaterial({ color: 0x2b1f45 })); base.position.y = -0.45; const turn = new THREE.Group(); turn.add(plinth, base); sc.add(turn);
      tv = { r, sc, cam, turn, spin: 0.6, drag: null, raf: 0, m: null };
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); tv.drag = e.clientX; }); cv.addEventListener('pointermove', (e) => { if (tv.drag == null) return; tv.turn.rotation.y += (e.clientX - tv.drag) * 0.012; tv.drag = e.clientX; }); const up = () => { tv.drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); }
    tv.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); tv.r.setSize(W, H, false); tv.cam.aspect = W / H; tv.cam.updateProjectionMatrix(); { const dz = 5.6 / Math.min(1, W / H) * 0.95; tv.cam.position.set(0, 1.5 + dz * 0.12, dz); tv.cam.lookAt(0, 0.85, 0); } syncSign();
    if (tv.m) tv.m.removeFromParent(); const m = tv.m = makeThing(c.landmark); const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), k = 2.3 / Math.max(sz.x, sz.y, sz.z, 0.01); m.scale.multiplyScalar(k); const b2 = new THREE.Box3().setFromObject(m), ct = b2.getCenter(new THREE.Vector3()); m.position.x -= ct.x; m.position.z -= ct.z; m.position.y -= b2.min.y; tv.turn.add(m); tv.turn.rotation.y = 0.6;
    cancelAnimationFrame(tv.raf); let last = performance.now(); const loop = (now) => { if (!$('trophy-view').classList.contains('on')) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; if (tv.drag == null) tv.turn.rotation.y += dt * tv.spin; tv.r.render(tv.sc, tv.cam); tv.raf = requestAnimationFrame(loop); }; tv.raf = requestAnimationFrame(loop); }
  $('tv-close').addEventListener('click', () => openPanel('trophies'));

  // ------------------------------------------------------------ records: your top ten on this phone, per game and per stage
  // ------------------------------------------------------------ ranking boards
  // openBoard(board, title, fmt): the world's top ten for that board when the game is online; this phone's best runs until then.
  const fmtM = (v) => (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v < 10000 ? Math.round(v) : Math.round(v / 1000).toLocaleString('en') + ' k') + (v < 10000 ? ' m' : 'm');
  let boardOpen = null;
  async function openBoard(board, title, fmt = fmtM) {
    boardOpen = board; const el = $('board'), rows = $('board-rows'); el.hidden = false; $('board-name').textContent = title;
    const mine = () => { const l = localRuns(board); return l.length ? l.map((r, i) => `<div class="brow${i === 0 ? ' me' : ''}"><i>${i + 1}</i><b>${i === 0 ? 'Your best' : 'Run ' + (i + 1)}</b><span>${fmt(r.v)}</span><small>${r.d || ''}</small></div>`).join('') : '<div class="brow none"><b>No runs here yet. Go set one!</b></div>'; };
    const rename = () => { $('board-rename').textContent = `Ranking name: ${playerName()} · change`; }; rename();
    if (!worldOn()) { $('board-kind').textContent = 'THIS PHONE'; rows.innerHTML = mine(); $('board-note').textContent = 'The world top 10 opens when Gluggable Chad goes online. Your best runs are kept, and they go on the world board the day it opens.'; return; }
    $('board-kind').textContent = 'WORLD TOP 10'; rows.innerHTML = '<div class="brow none"><b>Loading the world board…</b></div>'; $('board-note').textContent = '';
    const w = await worldTop(board); if (boardOpen !== board) return;
    if (!w) { $('board-kind').textContent = 'THIS PHONE'; rows.innerHTML = mine(); $('board-note').textContent = 'Could not reach the world board just now. These are your own best runs.'; return; }
    rows.innerHTML = w.rows.length ? w.rows.map((r, i) => `<div class="brow${r.me ? ' me' : ''}${i < 3 ? ' top' + (i + 1) : ''}"><i>${i + 1}</i><b>${r.n}${r.me ? ' (you)' : ''}</b><span>${fmt(r.v)}</span></div>`).join('') : '<div class="brow none"><b>Nobody is on this board yet. Be the first!</b></div>';
    const lb = localBest(board); if (lb && w.place > 10) rows.insertAdjacentHTML('beforeend', `<div class="brow me gap"><i>${w.place}</i><b>${playerName()} (you)</b><span>${fmt(lb.v)}</span></div>`);
    $('board-note').textContent = w.count ? `${w.count} player${w.count === 1 ? '' : 's'} on this board` + (lb && !w.place ? ' · your best is on its way' : '') : '';
  }
  $('board-x').addEventListener('click', () => { boardOpen = null; $('board').hidden = true; sfx.tick(); });
  $('board').addEventListener('click', (e) => { if (e.target === $('board')) { boardOpen = null; $('board').hidden = true; } });
  $('board-rename').addEventListener('click', () => { const n = window.prompt('Your name on the ranking boards (letters and numbers, up to 12)', playerName()); if (n === null) return; if (!setPlayerName(n)) { sfx.deny(); toast('Use 2 to 12 letters or numbers'); return; } sfx.buy(); $('board-rename').textContent = `Ranking name: ${playerName()} · change`; if ($('records').classList.contains('on')) drawRecords(); });
  syncWorld(); /* online: send any bests this phone made while the board was out of reach */
  function drawRecords() { const list = $('records-list'); list.innerHTML = '';
    const sec = (icon, name, rows) => { const d = document.createElement('div'); d.className = 'item mode'; d.innerHTML = `<span class="big">${icon}</span><div class="grow"><b>${name}</b>${rows.length ? rows.map((r, i) => `<div class="rec"><i>${i + 1}.</i><b>${r[0]}</b><small>${r[1] || ''}</small></div>`).join('') : '<small>No runs yet. Go set one!</small>'}</div>`; list.appendChild(d); };
    { const d = document.createElement('div'); d.className = 'item mode'; d.innerHTML = `<span class="big">🌍</span><div class="grow"><b>World top 10</b><small class="world">${worldOn() ? 'Every stage and every arcade game has a world board. Tap one below to see the top ten.' : 'Every stage and arcade game has its own board. For now they show your best runs on this phone; the world top 10 opens when Gluggable Chad goes online.'}</small><button class="btn small" id="rec-name">Ranking name: ${playerName()} · change</button></div>`; list.appendChild(d); d.querySelector('#rec-name').addEventListener('click', () => $('board-rename').click()); }
    for (const a of ARCADE) { sec(a.icon, a.name, records(a.id).map((r) => [r.v + a.unit, r.d])); const b = document.createElement('button'); b.className = 'btn small'; b.textContent = 'Open the board'; b.addEventListener('click', () => { sfx.tick(); openBoard(a.id, a.name, (v) => (a.id === 'longjump' ? v.toFixed(1) : Math.round(v)) + a.unit); }); list.lastElementChild.querySelector('.grow').appendChild(b); }
    { /* a board for every stage that has been played: biggest ball */ const played = Object.keys((save.world && save.world.runs) || {}).filter((k) => /^L\d+$/.test(k)).map((k) => +k.slice(1)).sort((a, b) => a - b);
      const d = document.createElement('div'); d.className = 'item mode'; d.innerHTML = `<span class="big">🏆</span><div class="grow"><b>Stage boards: biggest ball</b>${played.length ? '' : '<small>Finish a stage and its board shows up here.</small>'}<div class="stage-boards"></div></div>`; list.appendChild(d);
      const box = d.querySelector('.stage-boards'); for (const i of played.slice(0, 80)) { const nm = signSwap(getLevel(i).name || 'Stage ' + (i + 1)), b = document.createElement('button'); b.innerHTML = `<b>${nm}</b><span>${fmtM(localBest(stageBoard(i)).v)}</span>`; b.addEventListener('click', () => { sfx.tick(); openBoard(stageBoard(i), nm); }); box.appendChild(b); } }
    const bt = save.bestT || {}, fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${String(Math.round(t * 10) % 10)}`;
    sec('⏱️', 'Fastest stage times', Object.keys(bt).map(Number).sort((a, b) => a - b).slice(0, 40).map((i) => [`${fmt(bt[i])}`, signSwap((getLevel(i).name || 'Stage ' + (i + 1)))])); }

  // ------------------------------------------------------------ the arcade: Long Jump, Sumo Smash, Chadball
  let arcade = null;
  function openArcade(kind) { const def = ARCADE.find((a) => a.id === kind); document.body.classList.remove('hub'); hubCard(null); $('arcade-end').hidden = true; $('arcade-name').textContent = def.icon + ' ' + def.name; let clearT = 0;
    arcade = new Arcade(kind, { onHud: ({ main, sub, meter }) => { if (main) { $('arcade-main').textContent = main; clearTimeout(clearT); clearT = setTimeout(() => { $('arcade-main').textContent = ''; }, 1500); } $('arcade-sub').textContent = sub || ''; const mt = $('arcade-meter'); mt.classList.toggle('on', meter >= 0); if (meter >= 0) mt.firstElementChild.style.bottom = `calc(${Math.round(meter * 100)}% - ${Math.round(meter * 16)}px)`; },
      onEnd: (r) => { if (r.again) { if (!$('arcade-end').hidden) openArcade(kind); return; } $('arcade-meter').classList.remove('on'); $('arcade-sub').textContent = ''; { const el = $('arcade-score'), parts = String(r.text).split(' · '); el.textContent = ''; parts.forEach((t, k) => { const sp = document.createElement(k ? 'small' : 'span'); sp.textContent = t; el.appendChild(sp); }); /* the headline big, the rest on its own smaller line */ } const tok = r.place === 1 && records(kind).length > 1 ? 2 : 0, coins = Math.max(20, Math.round(kind === 'longjump' ? r.score / 2 : r.score / 4)); save.coins += coins; save.tokens = (save.tokens || 0) + tok; persist();
        $('arcade-place').textContent = (r.place ? `#${r.place} on your top ten` : 'Not in your top ten this time') + ` · +${coins} 🪙` + (tok ? ` · +${tok} 🎟️` : ''); $('arcade-end').hidden = false;
        { const ab = $('arcade-board'), fm = (v) => (kind === 'longjump' ? v.toFixed(1) : Math.round(v)) + def.unit; ab.textContent = worldOn() ? 'World board ▸' : 'Your board ▸'; ab.onclick = () => { sfx.tick(); openBoard(kind, def.name, fm); };
          if (r.score > 0) postRun(kind, r.score, 0).then((res) => { if (res.world && res.world.place && !$('arcade-end').hidden) ab.textContent = `World #${res.world.place} of ${res.world.count} ▸`; }); } sfx.win && r.place === 1 ? sfx.win() : sfx.tick(); } });
    game.paused = false; game.startCustom(arcade); show('arcade'); }
  $('arcade-back').addEventListener('click', () => { arcade = null; goHome(); }); $('arcade-quit').addEventListener('click', () => { arcade = null; goHome(); }); $('arcade-again').addEventListener('click', () => { if (arcade) openArcade(arcade.kind); });
  { const tb = $('trick-btn'); tb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (game.run) game.run.trickQ = game.run.time; }); }

  // ------------------------------------------------------------ more games: party, fort gauntlet, snap
  let snapLevel = -1, raceStage = -1;
  function drawModes() {
    const list = $('modes-list'); list.innerHTML = '';
    const cleared = Math.min(save.level, LEVELS.length) - 1; // highest level index that has been finished
    if (snapLevel < 0 || snapLevel > cleared) snapLevel = Math.max(0, cleared);
    const row = (icon, name, text, body, locked) => { const d = document.createElement('div'); d.className = `item mode${locked ? ' locked' : ''}`; d.innerHTML = `<span class="big">${icon}</span><div class="grow"><b>${name}</b><small>${text}</small>${body}</div>`; list.appendChild(d); return d; };
    const fr = row('🌍', 'Free Roam', 'No stars, no rush. Roll anywhere and try to glug the whole world.', '<button class="btn primary small">Play</button>', false);
    fr.querySelector('button').addEventListener('click', playFree);
    for (const a of ARCADE) { const best = (records(a.id)[0] || {}).v, d = row(a.icon, a.name, a.text + (best ? ` Your best: ${best}${a.unit}.` : ''), '<button class="btn primary small">Play</button>', false); d.querySelector('button').addEventListener('click', () => { sfx.tick(); openArcade(a.id); }); }
    { /* Rival Race: any street stage that is open, raced against three rivals on the mini-map */
      const streets = []; for (let i = 0; i < Math.min(save.level + 1, totalLevels()); i++) { const l = getLevel(i); if (l && !l.hunt && !l.bonus && !l.free && l.tour !== undefined) streets.push(i); }
      if (raceStage < 0 || !streets.includes(raceStage)) raceStage = streets.length ? streets[streets.length - 1] : -1;
      const rs = save.raceStats || { runs: 0, wins: 0 }, d = row('🏁', 'Rival Race', `Race three rivals down a street. You see them only on the mini-map, with your place.${rs.runs ? ` Wins: ${rs.wins} of ${rs.runs}.` : ''}`, '<div class="pick"><button class="btn small" data-d="-1">◀</button><b></b><button class="btn small" data-d="1">▶</button></div><button class="btn primary small">Race</button>', raceStage < 0);
      const nameEl = d.querySelector('.pick b'), sync = () => { nameEl.textContent = raceStage < 0 ? 'Finish a street stage first' : signSwap(getLevel(raceStage).name || '') + ((save.bestT || {})[raceStage] ? ` · best ${save.bestT[raceStage].toFixed(1)}\u00a0s` : ''); }; sync();
      d.querySelectorAll('.pick button').forEach((b) => b.addEventListener('click', () => { const k = streets.indexOf(raceStage) + +b.dataset.d; if (k >= 0 && k < streets.length) { raceStage = streets[k]; sfx.tick(); sync(); } }));
      d.querySelector('.btn.primary').addEventListener('click', () => { if (raceStage < 0) { sfx.deny(); return; } sfx.tick(); document.body.classList.remove('hub'); hubCard(null); startRace(raceStage); }); }
    { const d = row('🏆', 'Records', 'Your top ten in every game, and your fastest time on every stage.', '<button class="btn small">Open</button>', false); d.querySelector('button').addEventListener('click', () => openPanel('records')); }
    const p = row('🎉', 'Party', '2 to 4 players on one phone. Six silly games.', '<button class="btn primary small" id="mode-party">Play</button>', false);
    p.querySelector('button').addEventListener('click', () => { if (!mods.party) { toast('Party is still loading'); return; } game.paused = true; show(); mods.party.open(); });
  }
  // Fort Gauntlet: four short sprints, each into a bigger fort. After every fort: bank the pot or risk it.
  // Knock out fewer than half the Grumps (4 of 9 is enough) and half the pot is lost. Beat all four for a key.
  let gaunt = null;
  function startGauntlet() { gaunt = { round: 1, pot: 0 }; gauntletRound(); }
  function gauntletRound() {
    const fl = ['spicy', 'frosty', 'sweet', 'spicy'], k = gaunt.round, a = fl[k - 1], b = fl[k % 4];
    const def = { world: (k - 1) % 3, name: `Gauntlet · fort ${k} of 4`, chunks: [`gate:${a}|${b}`, `weave:${a}`, ...(k >= 2 ? [`line:${a}`] : []), ...(k >= 3 ? ['gate:x2|sock'] : []), 'boost', `big:${a}`, ...(k === 4 ? [`big:${a}`] : [])], fort: 2 + k, boss: k === 4, iceFort: k === 3, rails: true, launchGap: 0, gauntlet: k };
    game.paused = false; show('hud'); game.startLevel(900 + k, 0, def);
  }
  function bankGauntlet(won) {
    if (!gaunt) return 0;
    const pot = gaunt.pot; gaunt = null;
    save.coins += pot; save.gauntletBest = Math.max(save.gauntletBest || 0, pot); if (won) save.keys += 1;
    persist(); return pot;
  }
  async function gauntletResult(r) {
    const k = r.gauntlet, ok = r.out >= Math.floor(r.total / 2), earned = Math.round(r.coins * 0.6 * (1 + 0.25 * (k - 1))); // 0.6 keeps a full clear near 600 coins, about a hat
    save.runs++; addGrowth(r.eaten); persist();
    if (mods.den) mods.den.track('gauntlet', 1);
    await wait(650);
    if (!gaunt) return;
    const last = k === 4, before = gaunt.pot;
    gaunt.pot = ok ? before + earned : Math.floor(before / 2);
    $('ga-title').textContent = !ok ? 'TOO TOUGH!' : last ? 'GAUNTLET BEATEN!' : `FORT ${k} DOWN!`;
    $('ga-sub').textContent = `Grumps out: ${r.out}/${r.total}`;
    $('ga-forts').innerHTML = [1, 2, 3, 4].map((i) => `<i class="${i < k || (i === k && ok) ? 'on' : i === k ? 'bad' : ''}">🏰</i>`).join('');
    $('ga-round').textContent = ok ? `+${earned}` : `-${before - gaunt.pot}`; $('ga-pot').textContent = gaunt.pot;
    const end = !ok || last;
    $('ga-note').textContent = !ok ? 'Fewer than half the Grumps fell, so half the pot spilled. You keep the rest.' : last ? 'All four forts flattened. Have a key! 🔑' : `Next fort is bigger and pays ${Math.round(25 * k)}% more. Miss half the Grumps and half the pot spills.`;
    $('ga-go').textContent = end ? `TAKE ${gaunt.pot} COINS ▸` : 'KEEP GOING ▸';
    $('ga-bank').style.display = end ? 'none' : ''; $('ga-bank').textContent = `Bank ${gaunt.pot} coins`;
    $('ga-go').onclick = () => { if (end) { const pot = bankGauntlet(ok && last); goHome(); if (ok && last) game.stageConfetti(); toast(`🏰 Gauntlet: +${pot} coins${ok && last ? ' and a key!' : ''}`); } else { gaunt.round++; gauntletRound(); } };
    $('ga-bank').onclick = () => { const pot = bankGauntlet(false); goHome(); toast(`🏰 Banked ${pot} coins`); };
    show('hud', 'gauntlet'); (ok ? sfx.win : sfx.bleh)();
  }

  // keyboard: Enter/Space starts from the title, Escape pauses
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && current.length === 1 && current[0] === 'hud') $('pause-btn').click();
    else if ((e.code === 'Enter' || e.code === 'Space') && current[0] === 'title') $('title').click();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && current.length === 1 && current[0] === 'hud' && game.phase !== 'result') $('pause-btn').click(); });

  void EVOLVE_XP;
  boot();
  return { mods, toast, show, goHome, drawHome, play, secret };
}
