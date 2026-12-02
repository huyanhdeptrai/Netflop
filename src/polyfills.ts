// Bổ sung cho trình duyệt TV rất cũ (Chrome < 66). Trình duyệt mới bỏ qua.
if (typeof AbortController === 'undefined') {
  // Chỉ cần tồn tại: bản cũ không huỷ được fetch, các lời gọi abort() là vô hại
  (window as any).AbortController = class {
    signal = undefined;
    abort() {}
  };
}

export {};
