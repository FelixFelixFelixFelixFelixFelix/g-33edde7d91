// Record button: films the game canvas (up to 30 seconds) and hands the clip to the phone's share sheet,
// so a player can save it or send it on. Falls back to a preview with a save link where sharing files isn't offered.
const MAX_SECS = 30;
const TYPES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

export function setupRecorder(canvas, button) {
  if (!button || !canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) { if (button) button.style.display = 'none'; return; }
  const type = TYPES.find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  let rec = null, chunks = [], t0 = 0, timer = 0;
  const label = (txt, on) => { button.textContent = txt; button.classList.toggle('rec-on', on); };
  label('⏺', false);

  function stop() { if (rec && rec.state !== 'inactive') rec.stop(); }
  function start() {
    const stream = canvas.captureStream(30);
    try { rec = type ? new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2.5e6 }) : new MediaRecorder(stream); } catch (e) { rec = new MediaRecorder(stream); }
    chunks = []; t0 = performance.now();
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => { clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); label('⏺', false); finish(); };
    rec.start(500);
    label('⏹ 0:00', true);
    timer = setInterval(() => { const s = Math.floor((performance.now() - t0) / 1000); label(`⏹ 0:${String(s).padStart(2, '0')}`, true); if (s >= MAX_SECS) stop(); }, 250);
  }
  async function finish() {
    const mime = (rec && rec.mimeType) || type || 'video/mp4', ext = mime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mime.split(';')[0] }), name = `gluggable-chad-${Date.now()}.${ext}`;
    if (!blob.size) return;
    const file = new File([blob], name, { type: blob.type });
    // inside the iPhone app: the app's own share helper opens the iPhone share sheet (save to Photos, send, ...)
    const CS = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.ClipShare;
    if (CS) { try { const b64 = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = no; fr.readAsDataURL(blob); }); await CS.share({ data: b64, name }); return; } catch (e) { /* fall through to the preview */ } }
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Gluggable Chad clip' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    preview(blob, name);
  }
  function preview(blob, name) {
    const url = URL.createObjectURL(blob), box = document.createElement('div');
    box.className = 'rec-preview';
    box.innerHTML = `<div class="rec-card"><video playsinline controls autoplay muted loop></video><div class="rec-row"><a class="btn" download="${name}">💾 Save clip</a><button class="btn ghost">Close</button></div></div>`;
    box.querySelector('video').src = url; box.querySelector('a').href = url;
    box.querySelector('button').onclick = () => { box.remove(); URL.revokeObjectURL(url); };
    document.body.appendChild(box);
  }
  button.addEventListener('click', (e) => { e.stopPropagation(); if (rec && rec.state === 'recording') stop(); else start(); });
}
