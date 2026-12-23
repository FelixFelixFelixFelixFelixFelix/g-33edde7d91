// Entry point: boot the 3D game, the interface on top of it, and the extra modes that plug into both.
import { CityGame } from './city-game.js';
import { initUI } from './ui.js';
import { initParty } from './party.js';
import { sfx, haptic } from './audio.js';
import { save, persist } from './save.js';
import { initIcons } from './icons.js';

const game = new CityGame(document.getElementById('c'), document.getElementById('fx'));
const ui = initUI(game);
window.__game = game; // handy for debugging in the console
window.__ui = ui;
try { initIcons(); } catch (e) { console.warn('icons', e); } // the game's own icons in place of emoji

// Party: 2-4 players on one phone. It pays a few coins per game played, win or lose.
ui.mods.party = initParty({
  sfx, haptic,
  onExit: ({ gamesPlayed = 0 } = {}) => {
    const coins = Math.min(120, gamesPlayed * 15);
    save.coins += coins; persist();
    if (ui.mods.den && gamesPlayed) ui.mods.den.track('party', gamesPlayed);
    ui.goHome();
    if (coins) ui.toast(`🎉 Party over: +${coins} coins`);
  },
});

// The opening splash: the same 3D Godly Games logo as Gobblin' Roll (builds from blocks, then the bolt strikes).
// If it cannot load, the boot screen keeps showing the flat logo picture.
import('./splash3d.js').then((m) => {
  if (game.mode !== 'stage' || !document.getElementById('boot').classList.contains('on')) return;
  const s = m.initSplash(game);
  if (s.play()) { ui.mods.splash = s; document.getElementById('boot').classList.add('live'); }
}).catch((e) => console.warn('3D splash not loaded', e));

// Den extras, Snap and the Fort Gauntlet belong to the original Gob game and are left out of this fork.

// Save whenever the app leaves the screen: the phone may close it without warning.
addEventListener('pagehide', () => persist());
document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

// Installable and playable offline when served from a website (not needed inside the app wrappers).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
