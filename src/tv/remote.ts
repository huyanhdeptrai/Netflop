import { IS_TV } from './detect';

/** Điều hướng bằng 4 phím mũi tên trên remote. Chỉ bật trên TV. */

type Dir = 'up' | 'down' | 'left' | 'right';

const KEYS: Record<number, Dir> = { 37: 'left', 38: 'up', 39: 'right', 40: 'down' };
const FOCUSABLE = 'a[href],button,input,textarea,select,[tabindex="0"]';

const inHeader = (el: Element) => !!el.closest('header');

const isVisible = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden';
};

function candidates(): HTMLElement[] {
  const scope: ParentNode = document.querySelector('[data-tv-modal]') || document;
  const list: HTMLElement[] = Array.prototype.slice.call(scope.querySelectorAll(FOCUSABLE));
  return list.filter(
    (el) =>
      !(el as HTMLButtonElement).disabled &&
      // Nút nhỏ nằm trong thẻ link (vd. nút xoá trên poster) không tính là 1 điểm dừng
      !el.parentElement?.closest('a[href]') &&
      isVisible(el)
  );
}

function pick(from: HTMLElement, dir: Dir, list: HTMLElement[]): HTMLElement | null {
  const c = from.getBoundingClientRect();
  const cMidX = (c.left + c.right) / 2;
  const cMidY = (c.top + c.bottom) / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of list) {
    if (el === from) continue;
    const r = el.getBoundingClientRect();
    const dx = (r.left + r.right) / 2 - cMidX;
    const dy = (r.top + r.bottom) / 2 - cMidY;
    let main: number;
    let cross: number;
    if (dir === 'left' || dir === 'right') {
      // Trái / phải chỉ đi trong cùng hàng
      if (r.bottom <= c.top + 4 || r.top >= c.bottom - 4) continue;
      if (dir === 'right' ? dx <= 0 : dx >= 0) continue;
      main = dir === 'right' ? r.left - c.right : c.left - r.right;
      if (main < -Math.min(r.width, c.width) / 2) continue;
      cross = Math.abs(dy) * 0.3;
    } else {
      if (dir === 'down' ? dy <= 0 : dy >= 0) continue;
      main = dir === 'down' ? r.top - c.bottom : c.top - r.bottom;
      if (main < -Math.min(r.height, c.height) / 2) continue;
      cross = Math.max(0, r.left - c.right, c.left - r.right) * 2 + Math.abs(dx) * 0.2;
    }
    const score = Math.max(0, main) + cross;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

/** Chrome < 61 không hiểu scrollIntoView({ block: 'center' }) nên tự tính */
const NATIVE_SCROLL = 'scrollBehavior' in document.documentElement.style;

function scrollToEl(el: HTMLElement) {
  if (NATIVE_SCROLL) {
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
    return;
  }
  const row = el.closest('.overflow-x-auto');
  if (row) {
    const a = el.getBoundingClientRect();
    const b = row.getBoundingClientRect();
    if (a.left < b.left + 24) row.scrollLeft += a.left - b.left - 24;
    else if (a.right > b.right - 24) row.scrollLeft += a.right - b.right + 24;
  }
  const r = el.getBoundingClientRect();
  window.scrollTo(0, window.pageYOffset + r.top - (window.innerHeight - r.height) / 2);
}

function focusEl(el: HTMLElement) {
  el.focus({ preventScroll: true });
  if (!inHeader(el)) scrollToEl(el);
}

/** Điểm bắt đầu khi chưa chọn gì (vừa mở trang) */
function firstTarget(list: HTMLElement[]): HTMLElement | null {
  const header = document.querySelector('header');
  const top = header ? header.getBoundingClientRect().bottom : 0;
  const content = list.filter((el) => !inHeader(el));
  const inView = content.filter((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= top && r.top < window.innerHeight;
  });
  return (
    content.filter((el) => el.hasAttribute('data-tv-first'))[0] ||
    inView.filter((el) => el.classList.contains('btn-primary'))[0] ||
    inView[0] ||
    content[0] ||
    list[0] ||
    null
  );
}

function move(dir: Dir): boolean {
  const list = candidates();
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || list.indexOf(cur) === -1) {
    const first = firstTarget(list);
    if (first) focusEl(first);
    return !!first;
  }

  // Header luôn dính ở trên nên xét riêng: hết nội dung phía trên mới nhảy lên header
  const header = list.filter(inHeader);
  const content = list.filter((el) => !inHeader(el));
  let next: HTMLElement | null;
  if (inHeader(cur)) {
    next = pick(cur, dir, header);
    if (!next && dir === 'down') next = firstTarget(list);
  } else {
    next = pick(cur, dir, content);
    if (!next && dir === 'up' && header.length) {
      window.scrollTo(0, 0);
      next = pick(cur, 'up', header) || header[0];
    }
  }
  if (next) focusEl(next);
  else if (dir === 'down') window.scrollBy(0, 200);
  return true;
}

export function initRemote() {
  if (!IS_TV) return;
  document.documentElement.classList.add('tv');

  // Chọn xong trong menu xổ xuống thì đóng menu lại
  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest('header .group a') as HTMLElement | null;
    if (link) setTimeout(() => link.blur(), 0);
  });

  document.addEventListener(
    'keydown',
    (e) => {
      const dir = KEYS[e.keyCode];
      if (!dir || e.ctrlKey || e.altKey || e.metaKey) return;
      const el = document.activeElement as HTMLInputElement | null;
      const typing = !!el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && !!el.value;
      // Đang gõ chữ: trái / phải để di chuyển con trỏ
      if (typing && (dir === 'left' || dir === 'right')) return;
      // Đang chọn trình phát: trái / phải để tua; toàn màn hình thì không nhảy đi đâu cả
      if (el?.hasAttribute('data-tv-keys')) {
        const doc = document as any;
        const full = doc.fullscreenElement || doc.webkitFullscreenElement || document.querySelector('.nf-fill');
        if (full || dir === 'left' || dir === 'right') return;
      }
      if (move(dir)) e.preventDefault();
    },
    true
  );
}
