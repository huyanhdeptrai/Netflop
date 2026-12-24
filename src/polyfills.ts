// Bổ sung cho trình duyệt TV rất cũ (Chrome 38 - 83). Trình duyệt mới bỏ qua.
const w = window as any;

if (typeof w.AbortController === 'undefined') {
  // Chỉ cần tồn tại: bản cũ không huỷ được fetch, các lời gọi abort() là vô hại
  w.AbortController = class {
    signal = undefined;
    abort() {}
  };
}

// Chrome < 42 chưa có fetch: bản rút gọn, đủ cho các lời gọi GET lấy JSON của trang
if (typeof w.fetch === 'undefined') {
  w.fetch = (url: string) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url);
      xhr.timeout = 15000;
      xhr.onload = () =>
        resolve({
          ok: xhr.status >= 200 && xhr.status < 300,
          status: xhr.status,
          text: () => Promise.resolve(xhr.responseText),
          json: () => Promise.resolve(xhr.responseText).then(JSON.parse),
        });
      xhr.onerror = xhr.ontimeout = () => reject(new TypeError('Failed to fetch'));
      xhr.send();
    });
}

const el = Element.prototype as any;
if (!el.closest) {
  el.closest = function (this: Element, selector: string) {
    let node: Element | null = this;
    while (node && !node.matches(selector)) node = node.parentElement;
    return node;
  };
}

// Chrome < 84 chỉ có một nửa Web Animations API: gỡ đi để motion tự chạy hiệu ứng bằng JS
if (el.animate && !(w.Animation && 'commitStyles' in w.Animation.prototype)) {
  delete el.animate;
}

export {};
