import type { CmsShowcase } from './cms';

export const showcaseHeading = 'Le sac sous tous ses angles';
const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Read old CMS video responses during a rolling deployment, without inventing collection media. */
export function showcaseFromProduct(row: { showcase?: CmsShowcase | null; videos?: any[] }): CmsShowcase {
  if (row.showcase) return row.showcase;
  return { heading: showcaseHeading, introduction: null, items: (row.videos || []).filter(v => v.url).map(v => ({
    kind: 'video', url: v.url, alt: v.caption || 'Vidéo du produit', caption: v.caption || null,
    poster: v.poster || null, width: v.width || null, height: v.height || null, sizes: {},
  })) };
}

export function showcaseItemsHtml(showcase?: CmsShowcase | null) {
  return (showcase?.items || []).slice(0, 12).map((item, i) => {
    const label = esc(item.alt || item.caption || `Vue du produit ${i + 1}`);
    const dimensions = `${item.width ? ` width="${Number(item.width)}"` : ''}${item.height ? ` height="${Number(item.height)}"` : ''}`;
    let media;
    if (item.kind === 'video') {
      media = `<video controls playsinline preload="${item.poster ? 'none' : 'metadata'}"${item.poster ? ` poster="${esc(item.poster)}"` : ''} src="${esc(item.url)}" aria-label="${label}"${dimensions}></video>`;
    } else {
      const sizes = Object.entries(item.sizes || {}).filter(([, url]) => url).map(([width, url]) => `${esc(url)} ${width}w`).join(', ');
      media = `<img src="${esc(item.sizes?.[800] || item.url)}"${sizes ? ` srcset="${sizes}" sizes="(min-width: 768px) 32vw, ${i === 0 ? '100vw' : '50vw'}"` : ''} alt="${label}"${dimensions} loading="lazy" decoding="async" draggable="false" />`;
    }
    return `<li class="showcase-item"><figure>${media}${item.caption ? `<figcaption>${esc(item.caption)}</figcaption>` : ''}</figure></li>`;
  }).join('');
}

const controllers = new WeakMap<HTMLElement, { refresh: () => void }>();
export function initShowcase(section: HTMLElement) {
  if (controllers.has(section)) { controllers.get(section)!.refresh(); return; }
  const track = section.querySelector<HTMLElement>('[data-showcase-track]')!;
  const prev = section.querySelector<HTMLButtonElement>('[data-showcase-prev]')!;
  const next = section.querySelector<HTMLButtonElement>('[data-showcase-next]')!;
  const desktop = matchMedia('(min-width: 768px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const sync = () => {
    const overflow = desktop.matches && track.scrollWidth > track.clientWidth + 2;
    section.querySelector<HTMLElement>('[data-showcase-controls]')!.hidden = !overflow;
    track.tabIndex = overflow ? 0 : -1;
    prev.disabled = track.scrollLeft < 2;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  };
  const move = (direction: number) => {
    const card = track.firstElementChild as HTMLElement | null;
    track.scrollBy({ left: direction * ((card?.offsetWidth || track.clientWidth) + 8), behavior: reduce.matches ? 'auto' : 'smooth' });
  };
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  track.addEventListener('scroll', sync, { passive: true });
  track.addEventListener('keydown', e => {
    if (e.target !== track || !desktop.matches) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? -1 : 1); }
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); track.scrollTo({left: e.key === 'Home' ? 0 : track.scrollWidth, behavior: reduce.matches ? 'auto' : 'smooth'}); }
  });
  let drag: { id: number; x: number; left: number } | null = null;
  track.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !desktop.matches || (e.target as Element).closest('video, button, a')) return;
    drag = { id: e.pointerId, x: e.clientX, left: track.scrollLeft };
    track.setPointerCapture(e.pointerId);
    track.classList.add('is-dragging');
  });
  track.addEventListener('pointermove', e => { if (drag) track.scrollLeft = drag.left - (e.clientX - drag.x); });
  const stop = () => { drag = null; track.classList.remove('is-dragging'); };
  track.addEventListener('pointerup', stop);
  track.addEventListener('pointercancel', stop);
  track.addEventListener('lostpointercapture', stop);
  const pause = () => track.querySelectorAll('video').forEach(v => v.pause());
  const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (!entry.isIntersecting) (entry.target as HTMLVideoElement).pause(); }), { threshold: 0 });
  track.addEventListener('play', e => {
    track.querySelectorAll('video').forEach(v => { if (v !== e.target) v.pause(); });
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  const refresh = () => {
    observer.disconnect();
    track.querySelectorAll('video').forEach(v => observer.observe(v));
    stop();
    track.scrollLeft = 0;
    requestAnimationFrame(sync);
  };
  new ResizeObserver(sync).observe(track);
  desktop.addEventListener('change', sync);
  controllers.set(section, { refresh });
  refresh();
}

export function renderShowcase(root: ParentNode, showcase?: CmsShowcase | null) {
  const section = root.querySelector<HTMLElement>('[data-product-showcase]');
  if (!section) return;
  section.querySelectorAll('video').forEach(v => v.pause());
  section.hidden = !showcase?.items?.length;
  section.querySelector('[data-showcase-heading]')!.textContent = showcase?.heading || showcaseHeading;
  const intro = section.querySelector<HTMLElement>('[data-showcase-intro]')!;
  intro.textContent = showcase?.introduction || '';
  intro.hidden = !showcase?.introduction;
  section.querySelector('[data-showcase-track]')!.innerHTML = showcaseItemsHtml(showcase);
  initShowcase(section);
}
