import type { CmsShowcase } from './cms';

export const showcaseHeading = 'Le sac sous tous ses angles';
export function showcaseTitle(showcase?: CmsShowcase | null) {
  const heading = showcase?.heading;
  return heading && heading !== showcaseHeading ? heading : 'Voir nos articles en action :';
}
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
      media = `<button type="button" class="showcase-preview" aria-label="Lire la vidéo : ${label}"><video muted loop playsinline aria-hidden="true" preload="${item.poster ? 'none' : 'metadata'}"${item.poster ? ` poster="${esc(item.poster)}"` : ''} src="${esc(item.url)}"${dimensions}></video></button>`;
    } else {
      const sizes = Object.entries(item.sizes || {}).filter(([, url]) => url).map(([width, url]) => `${esc(url)} ${width}w`).join(', ');
      media = `<img src="${esc(item.sizes?.[800] || item.url)}"${sizes ? ` srcset="${sizes}" sizes="(min-width: 768px) 32vw, 100vw"` : ''} alt="${label}"${dimensions} loading="lazy" decoding="async" draggable="false" />`;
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
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const player = section.querySelector<HTMLDialogElement>('.showcase-player')!;
  const video = player.querySelector('video')!;
  const visible = new Set<HTMLVideoElement>();
  const syncPreviews = () => {
    for (const preview of visible) {
      if (document.hidden || player.open || reduce.matches) {
        preview.pause();
      } else if (preview.paused) {
        preview.muted = true;
        preview.play().catch(() => { /* The play button still opens the full player. */ });
      }
    }
  };
  const previews = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const preview = entry.target as HTMLVideoElement;
      if (entry.intersectionRatio >= 0.5 && track.contains(preview)) {
        visible.add(preview);
      } else {
        visible.delete(preview);
        preview.pause();
      }
    }
    syncPreviews();
  }, { threshold: 0.5 });
  reduce.addEventListener('change', syncPreviews);
  player.querySelector('button')!.onclick = () => player.close();
  player.addEventListener('click', e => { if (e.target === player) player.close(); });
  player.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    syncPreviews();
  });
  let dragged = false;
  track.addEventListener('click', e => {
    if (dragged && e.detail) return;
    const preview = (e.target as Element).closest('.showcase-preview')?.querySelector('video');
    if (!preview) return;
    video.src = preview.src;
    player.showModal();
    syncPreviews();
    video.play().catch(() => { /* Native controls remain available. */ });
  });
  const sync = () => {
    const overflow = track.classList.contains('is-looping') || track.scrollWidth > track.clientWidth + 2;
    section.querySelector<HTMLElement>('[data-showcase-controls]')!.hidden = !overflow;
    track.tabIndex = overflow ? 0 : -1;
    prev.disabled = !track.classList.contains('is-looping') && track.scrollLeft < 2;
    next.disabled = !track.classList.contains('is-looping') && track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  };
  // Keep an edge preview in view while the originals slide across the viewport.
  let offset = 0;
  let animation: Animation | undefined;
  let edge: HTMLElement | undefined;
  const stride = () => track.children[1].getBoundingClientRect().left - track.children[0].getBoundingClientRect().left;
  const translate = (x: number) => `translate3d(${x}px,0,0)`;
  const reset = () => {
    animation?.cancel();
    animation = undefined;
    edge?.remove();
    edge = undefined;
    track.style.transform = '';
    offset = 0;
  };
  const prepareEdge = (direction: number) => {
    const side = direction > 0 ? 'right' : 'left';
    if (edge?.dataset.edge === side) return;
    edge?.remove();
    const source = direction > 0 ? track.firstElementChild! : track.lastElementChild!;
    edge = source.cloneNode(true) as HTMLElement;
    edge.inert = true;
    edge.dataset.edge = side;
    track.append(edge);
  };
  const move = (direction: number) => {
    if (animation || track.children.length < 2) return;
    const step = stride();
    if (!track.classList.contains('is-looping')) {
      track.scrollBy({ left: direction * step, behavior: reduce.matches ? 'auto' : 'smooth' });
      return;
    }
    const finish = () => {
      reset();
      if (direction > 0) track.append(track.firstElementChild!);
      if (direction < 0) track.prepend(track.lastElementChild!);
    };
    const end = -direction * step;
    if (reduce.matches || Math.abs(end - offset) < 1) return finish();
    if (direction) prepareEdge(direction);
    animation = track.animate([{ transform: translate(offset) }, { transform: translate(end) }], {
      duration: 160 + 240 * Math.abs(end - offset) / step, easing: 'cubic-bezier(.22,.75,.25,1)', fill: 'forwards',
    });
    animation.onfinish = finish;
  };
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  track.addEventListener('scroll', sync, { passive: true });
  track.addEventListener('keydown', e => {
    if (e.target !== track) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? -1 : 1); }
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); track.scrollTo({left: e.key === 'Home' ? 0 : track.scrollWidth, behavior: reduce.matches ? 'auto' : 'smooth'}); }
  });
  let drag: { id: number; x: number; left: number; step: number; loop: boolean } | null = null;
  track.addEventListener('pointerdown', e => {
    dragged = false;
    if (animation || !e.isPrimary || e.button !== 0 || track.children.length < 3) return;
    const loop = track.classList.contains('is-looping');
    if (!loop && e.pointerType !== 'mouse') return;
    drag = { id: e.pointerId, x: e.clientX, left: track.scrollLeft, step: stride(), loop };
  });
  track.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!track.classList.contains('is-dragging')) {
      if (Math.abs(dx) < 6) return;
      dragged = true;
      track.setPointerCapture(e.pointerId);
      track.classList.add('is-dragging');
    }
    if (!drag.loop) { track.scrollLeft = drag.left - dx; return; }
    offset = Math.max(-drag.step, Math.min(drag.step, dx));
    prepareEdge(-dx);
    track.style.transform = translate(offset);
  });
  const stop = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.type === 'lostpointercapture' && e.target !== track) return;
    dragged ||= Math.abs(e.clientX - drag.x) >= 6;
    const { loop, step } = drag;
    drag = null;
    track.classList.remove('is-dragging');
    if (loop && edge) move(e.type === 'pointerup' && Math.abs(offset) > step * .2 ? -Math.sign(offset) : 0);
  };
  track.addEventListener('pointerup', stop);
  track.addEventListener('pointercancel', stop);
  track.addEventListener('lostpointercapture', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
    syncPreviews();
  });
  const refresh = () => {
    if (player.open) player.close();
    track.classList.toggle('is-looping', track.children.length === 3);
    drag = null;
    track.classList.remove('is-dragging');
    reset();
    previews.disconnect();
    visible.clear();
    track.querySelectorAll('.showcase-preview video').forEach(preview => previews.observe(preview));
    track.scrollLeft = 0;
    requestAnimationFrame(sync);
  };
  new ResizeObserver(sync).observe(track);
  controllers.set(section, { refresh });
  refresh();
}

export function renderShowcase(root: ParentNode, showcase?: CmsShowcase | null) {
  const section = root.querySelector<HTMLElement>('[data-product-showcase]');
  if (!section) return;
  section.querySelectorAll('video').forEach(v => v.pause());
  section.hidden = !showcase?.items?.length;
  section.querySelector('[data-showcase-heading]')!.textContent = showcaseTitle(showcase);
  const intro = section.querySelector<HTMLElement>('[data-showcase-intro]')!;
  intro.textContent = showcase?.introduction || '';
  intro.hidden = !showcase?.introduction;
  section.querySelector('[data-showcase-track]')!.innerHTML = showcaseItemsHtml(showcase);
  initShowcase(section);
}
