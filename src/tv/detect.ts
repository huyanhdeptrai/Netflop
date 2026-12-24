const TV_UA =
  /smart-?tv|googletv|android ?tv|tizen(?!.*mobile)|web0s|webos(?=.*tv)|netcast|hbbtv|appletv|bravia|viera|aquos|crkey|\baft[a-z]{1,4}\b|roku|mitv|mibox|tv ?bro|opera tv/i;

function detect(): boolean {
  // Ép bật / tắt bằng tay: thêm ?tv=1 hoặc ?tv=0 vào địa chỉ, máy sẽ nhớ
  const forced = /[?&]tv=([01])(?:&|$)/.exec(window.location.search);
  try {
    if (forced) localStorage.setItem('netflop_tv', forced[1]);
    const saved = localStorage.getItem('netflop_tv');
    if (saved) return saved === '1';
  } catch {
    if (forced) return forced[1] === '1';
  }
  const ua = navigator.userAgent;
  if (TV_UA.test(ua)) return true;
  // Trình duyệt đời cũ, không cảm ứng, không phải máy tính: gần như chắc là TV
  if (
    document.documentElement.classList.contains('no-flex-gap') &&
    !navigator.maxTouchPoints &&
    !/windows|macintosh|iphone|ipad/i.test(ua)
  ) return true;
  // Android không cảm ứng, không phải điện thoại = TV box
  return /android/i.test(ua) && !/mobile/i.test(ua) && !navigator.maxTouchPoints;
}

export const IS_TV = detect();
