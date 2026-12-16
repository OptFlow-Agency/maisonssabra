import '../styles/review-audio.css';

const icon = (playing: boolean) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">${playing ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="m8 4 12 8-12 8z"/>'}</svg>`;
const time = (value: number) => Number.isFinite(value) ? `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}` : '—:—';
function enhance(audio: HTMLAudioElement) {
  if (audio.dataset.branded) return;
  audio.dataset.branded = 'true';
  const player = document.createElement('div');
  player.className = 'review-audio';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'review-audio__play';
  const body = document.createElement('div');
  body.className = 'review-audio__body';
  const caption = document.createElement('div');
  caption.className = 'review-audio__caption';
  const label = document.createElement('span');
  label.textContent = 'Écouter son avis';
  const clock = document.createElement('span');
  clock.className = 'review-audio__time';
  const seek = document.createElement('input');
  seek.type = 'range'; seek.min = '0'; seek.max = '100'; seek.step = '0.1'; seek.value = '0';
  seek.setAttribute('aria-label', 'Position de lecture');
  const status = document.createElement('span');
  status.className = 'review-audio__status';
  status.setAttribute('role', 'status');
  caption.append(label, clock); body.append(caption, seek, status); player.append(button, body);
  audio.before(player); player.append(audio); audio.hidden = true; audio.controls = false;
  const sync = () => {
    button.innerHTML = icon(!audio.paused);
    button.setAttribute('aria-label', `${audio.paused ? 'Écouter' : 'Mettre en pause'} : ${audio.getAttribute('aria-label') || 'avis audio'}`);
    label.textContent = audio.paused ? 'Écouter son avis' : 'Lecture en cours';
    clock.textContent = `${time(audio.currentTime)} / ${time(audio.duration)}`;
    seek.disabled = !Number.isFinite(audio.duration) || audio.duration <= 0;
    seek.value = seek.disabled ? '0' : String(audio.currentTime / audio.duration * 100);
    seek.style.setProperty('--progress', `${seek.value}%`);
    seek.setAttribute('aria-valuetext', `${time(audio.currentTime)} sur ${time(audio.duration)}`);
  };
  button.addEventListener('click', async () => {
    status.textContent = '';
    if (!audio.paused) { audio.pause(); return; }
    try { await audio.play(); } catch { status.textContent = 'Audio indisponible. Réessayez.'; }
  });
  audio.addEventListener('play', () => document.querySelectorAll('audio').forEach(other => { if (other !== audio) other.pause(); }));
  audio.addEventListener('error', () => { status.textContent = 'Audio indisponible. Réessayez.'; });
  seek.addEventListener('input', () => { if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value) / 100 * audio.duration; });
  ['timeupdate', 'loadedmetadata', 'durationchange', 'play', 'pause', 'ended'].forEach(event => audio.addEventListener(event, sync));
  sync();
}
const scan = () => document.querySelectorAll<HTMLAudioElement>('audio[aria-label^="Avis audio"]').forEach(enhance);
scan();
new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
