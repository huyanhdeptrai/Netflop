import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import postcss, { AtRule, Container, Declaration, Rule } from 'postcss';
import type { Plugin } from 'vite';

/**
 * Trình duyệt TV cũ không hiểu CSS của Tailwind v4 (@layer, :is/:where, inset, translate...).
 * Khi build sẽ sinh thêm 1 file CSS viết theo kiểu cũ; index.html chỉ nạp file này trên
 * trình duyệt cũ, nên trình duyệt mới vẫn dùng nguyên CSS gốc.
 */

// Thuộc tính logic -> vật lý (web chỉ có chiều trái sang phải)
const PAIRS: Record<string, string[]> = {
  'padding-inline': ['padding-left', 'padding-right'],
  'padding-block': ['padding-top', 'padding-bottom'],
  'margin-inline': ['margin-left', 'margin-right'],
  'margin-block': ['margin-top', 'margin-bottom'],
  'inset-inline': ['left', 'right'],
  'inset-block': ['top', 'bottom'],
  'border-block-style': ['border-top-style', 'border-bottom-style'],
  'border-block-width': ['border-top-width', 'border-bottom-width'],
  inset: ['top', 'right', 'bottom', 'left'],
  'padding-inline-start': ['padding-left'],
  'padding-inline-end': ['padding-right'],
  'margin-inline-start': ['margin-left'],
  'margin-inline-end': ['margin-right'],
  'margin-block-start': ['margin-top'],
  'margin-block-end': ['margin-bottom'],
  'inset-inline-start': ['left'],
  'inset-inline-end': ['right'],
};

const TRANSFORM =
  'translate(var(--tw-translate-x),var(--tw-translate-y)) rotate(var(--nf-rotate)) scale(var(--tw-scale-x),var(--tw-scale-y))';

const fixSelector = (sel: string): string | null => {
  let s = sel.trim();
  if (s === ':host' || s.includes('::file-selector-button')) return null;
  // .group-hover\:x:is(:where(.group):hover *) -> .group:hover .group-hover\:x
  s = s.replace(/^(.*):is\(:where\((.+?)\):hover \*\)(.*)$/, '$2:hover $1$3');
  // :where(.space-y-4>:not(:last-child)) -> .space-y-4>:not(:last-child)
  s = s.replace(/^:where\((.*)\)$/, '$1');
  return /:(is|where)\(/.test(s) ? null : s;
};

const hexToRgba = (v: string) =>
  v.replace(/#([0-9a-f]{8}|[0-9a-f]{4})(?![0-9a-z])/gi, (_, h: string) => {
    const full = h.length === 4 ? h.replace(/./g, '$&$&') : h;
    const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
    return `rgba(${n(0)},${n(2)},${n(4)},${+(n(6) / 255).toFixed(3)})`;
  });

const makeRule = (selector: string, decls: Record<string, string>) =>
  postcss.rule({
    selector,
    nodes: Object.entries(decls).map(([prop, value]) => postcss.decl({ prop, value })),
  });

/* ------------------------------------------------------------------ */
/*  Tính sẵn var() và calc() cho Chrome < 49 (chưa có biến CSS)          */
/* ------------------------------------------------------------------ */

type Scope = Record<string, string>;

/** Tính calc() khi đơn vị cho phép (vd. "calc(.25rem * 4)" -> "1rem"); không tính được thì giữ nguyên */
function evalCalc(expr: string): string | null {
  const tokens = expr.replace(/calc\(/g, '(').match(/[\d.]+(?:e-?\d+)?[a-z%]*|[-+*/()]/gi);
  if (!tokens || tokens.join('') !== expr.replace(/calc\(/g, '(').replace(/\s+/g, '')) return null;
  let i = 0;
  type Num = { n: number; u: string };
  const atom = (): Num | null => {
    const t = tokens[i++];
    if (t === '(') {
      const v = sum();
      return tokens[i++] === ')' ? v : null;
    }
    if (t === '-') {
      const v = atom();
      return v && { n: -v.n, u: v.u };
    }
    const m = /^([\d.]+(?:e-?\d+)?)([a-z%]*)$/i.exec(t || '');
    return m && { n: parseFloat(m[1]), u: m[2] };
  };
  const product = (): Num | null => {
    let a = atom();
    while (a && (tokens[i] === '*' || tokens[i] === '/')) {
      const op = tokens[i++];
      const b = atom();
      if (!b || (op === '/' ? b.u : a.u && b.u)) return null;
      a = { n: op === '*' ? a.n * b.n : a.n / b.n, u: a.u || b.u };
    }
    return a;
  };
  function sum(): Num | null {
    let a = product();
    while (a && (tokens![i] === '+' || tokens![i] === '-')) {
      const op = tokens![i++];
      const b = product();
      if (!b || a.u !== b.u) return null;
      a = { n: op === '+' ? a.n + b.n : a.n - b.n, u: a.u };
    }
    return a;
  }
  const v = sum();
  return v && i === tokens.length ? `${+v.n.toFixed(5)}${v.u}` : null;
}

/** Vị trí dấu ngoặc đóng khớp với ngoặc mở tại `open` */
function closeParen(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')' && --depth === 0) return i;
  }
  return -1;
}

function foldCalc(value: string): string {
  let out = value;
  for (let from = out.indexOf('calc('); from !== -1; from = out.indexOf('calc(', from + 1)) {
    const end = closeParen(out, from + 4);
    if (end === -1) break;
    const v = evalCalc(out.slice(from + 5, end));
    if (v !== null) out = out.slice(0, from) + v + out.slice(end + 1);
  }
  return out;
}

/** Thay hết var() bằng giá trị thật; thiếu giá trị thì trả null. `used` gom tên biến đã dùng */
function resolveVars(value: string, scope: Scope, used?: Set<string>, depth = 0): string | null {
  if (depth > 20) return null;
  let out = value;
  for (let at = out.indexOf('var('); at !== -1; at = out.indexOf('var(')) {
    const end = closeParen(out, at + 3);
    if (end === -1) return null;
    const inner = out.slice(at + 4, end);
    const comma = inner.indexOf(',');
    const name = (comma === -1 ? inner : inner.slice(0, comma)).trim();
    used?.add(name);
    const raw = scope[name] !== undefined ? scope[name] : comma === -1 ? undefined : inner.slice(comma + 1);
    const v = raw === undefined ? null : resolveVars(raw, scope, used, depth + 1);
    if (v === null) return null;
    out = out.slice(0, at) + v + out.slice(end + 1);
  }
  return out;
}

const toStatic = (value: string, scope: Scope, used?: Set<string>): string | null => {
  const v = resolveVars(value, scope, used);
  return v === null ? null : hexToRgba(foldCalc(v)).replace(/\s+/g, ' ').trim() || null;
};

const customProps = (rule: Rule): Scope => {
  const out: Scope = {};
  rule.each((n) => {
    if (n.type === 'decl' && n.prop.startsWith('--') && n.value.trim() !== 'initial') out[n.prop] = n.value.trim();
  });
  return out;
};

/** Mọi chuỗi className trong mã nguồn, để biết những class nào đi cùng nhau trên 1 phần tử */
function classLists(dir: string): string[][] {
  const found = new Set<string>();
  const walk = (d: string) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f.name)) {
        for (const m of fs.readFileSync(p, 'utf8').matchAll(/(["'`])((?:(?!\1)[^\n]){3,})\1/g)) {
          if (m[2].includes(' ')) found.add(m[2].trim());
        }
      }
    }
  };
  walk(dir);
  return [...found].map((s) => s.split(/\s+/).filter((t) => !/[${}]/.test(t)));
}

const classSel = (token: string) => '.' + token.replace(/[^\w-]/g, '\\$&').replace(/^\d/, '\\3$& ');

/**
 * Chrome < 49: hiệu ứng ghép từ nhiều class (bg-gradient-to-b + from-x + to-y, dịch cả 2 chiều...)
 * phải tính sẵn theo từng tổ hợp thật sự có trong mã nguồn.
 */
function comboRules(root: postcss.Root, lists: string[][], defaults: Scope): AtRule {
  // 1 class có thể bị tách thành nhiều khối
  const byClass = new Map<string, Rule[]>();
  root.each((n) => {
    if (n.type === 'rule' && /^\.(?:\\.|[\w-])+$/.test(n.selector)) byClass.set(n.selector, [...(byClass.get(n.selector) || []), n]);
  });
  const at = postcss.atRule({ name: 'supports', params: 'not (--a:0)', nodes: [] });
  const seen = new Set<string>();
  for (const tokens of lists) {
    const rules = tokens.flatMap((t) => byClass.get(classSel(t)) || []);
    const props = rules.map(customProps);
    const merged = Object.assign({}, defaults, ...props);
    rules.forEach((rule, i) => {
      rule.each((d) => {
        if (d.type !== 'decl' || d.prop.startsWith('--') || !d.value.includes('var(--')) return;
        const used = new Set<string>();
        const value = toStatic(d.value, merged, used);
        if (!value || value === toStatic(d.value, { ...defaults, ...props[i] })) return;
        const parts = rules.filter((r, k) => k === i || Object.keys(props[k]).some((name) => used.has(name)));
        const selector = [...new Set(parts.map((r) => r.selector))].sort().join('');
        const key = `${selector}{${d.prop}`;
        if (seen.has(key)) return;
        seen.add(key);
        at.append(makeRule(selector, { [d.prop]: value }));
      });
    });
  }
  return at;
}

/** Chrome < 57 chưa có CSS Grid: dựng lại lưới bằng flex, theo đúng số cột từng cỡ màn hình */
function gridRules(lists: string[][], spacing: string): (Rule | AtRule)[] {
  const out: (Rule | AtRule)[] = [];
  const seen = new Set<string>();
  const unit = parseFloat(spacing);
  const spans = new Set(lists.flat().filter((t) => /(^|:)col-span-\d+$/.test(t)));
  for (const tokens of lists) {
    if (!tokens.includes('grid')) continue;
    const keys = tokens.filter((t) => t === 'grid' || /(^|:)(grid-cols-\d+|gap(-[xy])?-[\d.]+)$/.test(t));
    const sel = '.no-grid ' + keys.map(classSel).join('');
    if (seen.has(sel)) continue;
    seen.add(sel);
    out.push(makeRule(sel, { display: 'flex', 'flex-wrap': 'wrap' }));
    let cols = 1;
    let gx = 0;
    let gy = 0;
    for (const [bp, width] of [['', 0], ['sm:', 40], ['md:', 48], ['lg:', 64]] as [string, number][]) {
      let changed = !bp;
      for (const t of keys) {
        if (!t.startsWith(bp) || (!bp && t.includes(':'))) continue;
        const m = /^(grid-cols|gap|gap-x|gap-y)-([\d.]+)$/.exec(t.slice(bp.length));
        if (!m) continue;
        changed = true;
        if (m[1] === 'grid-cols') cols = +m[2];
        if (m[1] === 'gap' || m[1] === 'gap-x') gx = +m[2] * unit;
        if (m[1] === 'gap' || m[1] === 'gap-y') gy = +m[2] * unit;
      }
      const w = (n: number) => `calc(${Math.floor((n / cols) * 1e6) / 1e4}% - ${gx + 0.01}rem)`;
      const rules: Rule[] = changed
        ? [
            makeRule(sel, { 'margin-left': `-${gx / 2}rem`, 'margin-right': `-${gx / 2}rem` }),
            makeRule(`${sel}>*`, { width: w(1), margin: `0 ${gx / 2}rem ${gy}rem` }),
          ]
        : [];
      spans.forEach((t) => {
        const m = /^(\w+:)?col-span-(\d+)$/.exec(t);
        if (m && (m[1] || '') === bp && +m[2] <= cols) rules.push(makeRule(`${sel}>${classSel(t)}`, { width: w(+m[2]) }));
      });
      if (!width) out.push(...rules);
      else if (rules.length) out.push(postcss.atRule({ name: 'media', params: `(min-width:${width}rem)`, nodes: rules }));
    }
  }
  return out;
}

function collectAtRules(root: postcss.Root, name: string) {
  const list: AtRule[] = [];
  root.walkAtRules(name, (a) => void list.push(a));
  return list;
}

export function toLegacyCss(css: string, lists: string[][] = []): string {
  const root = postcss.parse(css);

  // Bung @layer: thứ tự trong file đã đúng thứ tự ưu tiên (base -> components -> utilities)
  collectAtRules(root, 'property').forEach((a) => a.remove());
  collectAtRules(root, 'layer').forEach((a) => (a.nodes?.length ? a.replaceWith(a.nodes) : a.remove()));
  collectAtRules(root, 'supports').forEach((a) => {
    // Giữ khối giá trị mặc định của các biến --tw-*; còn lại (color-mix...) đã có bản dự phòng sẵn
    if (a.params.includes('margin-trim')) a.replaceWith(a.nodes!);
    else a.remove();
  });

  const rules: Rule[] = [];
  root.walkRules((r) => {
    const parent = r.parent as Container;
    if (!(parent.type === 'atrule' && /keyframes$/.test((parent as AtRule).name))) rules.push(r);
  });

  for (const rule of rules) {
    // Tách từng selector: 1 selector lạ sẽ làm hỏng cả cụm trên trình duyệt cũ
    const sels = rule.selectors.map(fixSelector).filter((s): s is string => !!s);
    if (!sels.length) {
      rule.remove();
      continue;
    }

    const decls = rule.nodes.filter((n): n is Declaration => n.type === 'decl');
    for (const d of decls) {
      if (PAIRS[d.prop]) {
        const props = PAIRS[d.prop];
        const parts = postcss.list.space(d.value);
        props.forEach((prop, i) => d.cloneBefore({ prop, value: parts[i] ?? parts[i % 2] ?? parts[0] }));
        d.remove();
      } else if (d.prop === 'animation') {
        // Chrome < 43
        d.cloneBefore({ prop: '-webkit-animation' });
      } else if (d.prop === 'column-gap' || d.prop === 'row-gap') {
        d.cloneBefore({ prop: `grid-${d.prop}` });
      } else if (/^--tw-scale-/.test(d.prop) && d.value.endsWith('%')) {
        d.value = String(parseFloat(d.value) / 100);
      } else if (/^--tw-translate-/.test(d.prop) && d.value === '0') {
        d.value = '0px';
      } else if (d.prop === 'translate' || d.prop === 'scale') {
        d.cloneBefore({ prop: 'transform', value: TRANSFORM });
        d.remove();
      } else if (d.prop === 'rotate') {
        d.cloneBefore({ prop: '--nf-rotate' });
        d.cloneBefore({ prop: 'transform', value: TRANSFORM });
        d.remove();
      } else if (d.prop === '--color-yellow-500') {
        d.value = '#edb200';
      } else if (d.prop === '--tw-gradient-position') {
        d.value = d.value.replace(/ in oklab$/, '');
      }
    }
    rule.walkDecls((d) => {
      d.value = hexToRgba(d.value).replace(/(\d)dvh$/, '$1vh');
    });

    const valueOf = (prop: string) => decls.find((d) => d.prop === prop)?.value;
    const colGap = valueOf('column-gap');
    const rowGap = valueOf('row-gap');
    const gap = valueOf('gap');
    const ratio = valueOf('aspect-ratio');

    const out: (Rule | AtRule)[] = [];
    for (const s of sels) {
      out.push(rule.clone({ selector: s }));
      if (gap) {
        // Chrome < 66 chỉ biết grid-gap; Chrome < 84 chưa có gap cho flex -> giả lập bằng margin
        out.push(
          makeRule(s, { 'grid-gap': gap }),
          makeRule(`.no-flex-gap ${s}.flex:not(.flex-col)>:not(:last-child)`, { 'margin-right': gap }),
          makeRule(`.no-flex-gap ${s}.inline-flex>:not(:last-child)`, { 'margin-right': gap }),
          makeRule(`.no-flex-gap ${s}.inline-flex>svg:first-child`, { 'margin-right': gap }),
          // Nút kiểu [icon + chữ]: chữ không phải phần tử nên icon vẫn là :last-child
          makeRule(`.no-flex-gap ${s}.flex:not(.flex-col):not(.justify-between)>svg:first-child`, { 'margin-right': gap }),
          // Tiêu đề kiểu [vạch màu + chữ]
          makeRule(`.no-flex-gap ${s}.flex:not(.flex-col):not(.justify-between):not(.justify-center)>span:first-child`, { 'margin-right': gap }),
          makeRule(`.no-flex-gap ${s}.flex.flex-wrap>*`, { 'margin-bottom': gap }),
          makeRule(`.no-flex-gap ${s}.flex.flex-col>:not(:last-child)`, { 'margin-bottom': gap })
        );
        // Cột / ẩn trên điện thoại, hàng ngang từ cỡ sm, md, lg trở lên
        for (const [bp, width] of [['sm', 40], ['md', 48], ['lg', 64]]) {
          const at = postcss.atRule({ name: 'media', params: `(min-width:${width}rem)`, nodes: [] });
          at.append(
            makeRule(`.no-flex-gap ${s}.flex.${bp}\\:flex-row>:not(:last-child)`, { 'margin-right': gap, 'margin-bottom': '0' }),
            makeRule(`.no-flex-gap ${s}.hidden.${bp}\\:flex>:not(:last-child)`, { 'margin-right': gap })
          );
          out.push(at);
        }
      }
      if (colGap) out.push(makeRule(`.no-flex-gap ${s}.flex>:not(:last-child)`, { 'margin-right': colGap }));
      if (rowGap) out.push(makeRule(`.no-flex-gap ${s}.flex.flex-wrap>*`, { 'margin-bottom': rowGap }));
      if (ratio && ratio !== 'auto') {
        // Chrome < 88 chưa có aspect-ratio -> giữ tỉ lệ bằng padding
        const [w, h] = ratio.includes('--aspect-video') ? [16, 9] : ratio.split('/').map(Number);
        const at = postcss.atRule({ name: 'supports', params: 'not (aspect-ratio:1/1)', nodes: [] });
        at.append(
          makeRule(`${s}:not(.absolute):not(.fixed)`, { position: 'relative' }),
          makeRule(`${s}::before`, {
            content: '""',
            display: 'block',
            'padding-top': `${+((h / w) * 100).toFixed(4)}%`,
          }),
          makeRule(`${s}>.w-full.h-full`, { position: 'absolute', top: '0', left: '0' })
        );
        out.push(at);
      }
    }
    rule.replaceWith(out);
  }

  // Giá trị mặc định của mọi biến: --tw-* (khối "*") + màu sắc, cỡ chữ (khối :root)
  const defaults: Scope = { '--nf-rotate': '0deg' };
  root.each((n) => {
    if (n.type !== 'rule' || !/^(:root|\*)$/.test(n.selector)) return;
    n.each((d) => {
      // Chrome < 58 không hiểu calc() ra số trần (line-height)
      if (d.type === 'decl' && n.selector === ':root' && d.value.includes('calc(')) d.value = foldCalc(d.value);
    });
    Object.assign(defaults, customProps(n));
  });

  const combos = comboRules(root, lists, defaults);

  // Đặt giá trị tính sẵn ngay trước bản var(): trình duyệt có var() sẽ lấy bản sau
  root.walkDecls((d) => {
    if (d.prop.startsWith('--') || !d.value.includes('var(') || d.parent?.type !== 'rule') return;
    const value = toStatic(d.value, { ...defaults, ...customProps(d.parent as Rule) });
    if (!value) return;
    if (d.prop === 'filter') d.cloneBefore({ prop: '-webkit-filter', value });
    d.cloneBefore({ value });
  });

  // Chrome < 43 cần @-webkit-keyframes
  collectAtRules(root, 'keyframes').forEach((a) => a.cloneBefore({ name: '-webkit-keyframes' }));

  root.append(combos, ...gridRules(lists, defaults['--spacing'] || '0.25rem'));

  return `*,:before,:after{--nf-rotate:0deg}\n${root.toString()}`;
}

/** Chạy ngay trong <head>: chỉ trình duyệt cũ mới nạp thêm CSS dự phòng */
const bootScript = (href: string) =>
  `(function(){var w=window,d=document;` +
  `if(w.CSSLayerBlockRule&&w.CSS&&CSS.supports("translate","none"))return;` +
  // Đo thật thay vì đọc tên trình duyệt: TV Samsung không ghi "Chrome/xx" trong user agent
  `var h=d.documentElement,t=d.createElement("div");` +
  `t.style.cssText="position:absolute;visibility:hidden;display:flex;flex-direction:column;row-gap:1px";` +
  `t.appendChild(d.createElement("i"));t.appendChild(d.createElement("i"));h.appendChild(t);` +
  `var g=t.scrollHeight===1;h.removeChild(t);` +
  `h.className+=" legacy"+(g?"":" no-flex-gap")+(w.CSS&&CSS.supports&&CSS.supports("display","grid")?"":" no-grid");` +
  `var l=d.createElement("link");l.rel="stylesheet";l.href=${JSON.stringify(href)};d.head.appendChild(l)})()`;

export default function legacyCss(): Plugin {
  let base = '/';
  let root = process.cwd();
  let pending: { fileName: string; source: string } | null = null;
  return {
    name: 'netflop-legacy-css',
    apply: 'build',
    enforce: 'post',
    configResolved(c) {
      base = c.base;
      root = c.root;
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const css = Object.values(ctx.bundle || {}).find((f) => /index-[^/]*\.css$/.test(f.fileName));
        // plugin-legacy build 2 lượt, lượt JS cũ không có CSS
        if (!css || css.type !== 'asset') return;
        const source = toLegacyCss(String(css.source), classLists(path.join(root, 'src')));
        const hash = createHash('sha256').update(source).digest('hex').slice(0, 8);
        pending = { fileName: `assets/legacy-${hash}.css`, source };
        return [{ tag: 'script', children: bootScript(base + pending.fileName), injectTo: 'head' }];
      },
    },
    generateBundle: {
      order: 'post',
      handler() {
        if (!pending) return;
        this.emitFile({ type: 'asset', ...pending });
        pending = null;
      },
    },
  };
}
