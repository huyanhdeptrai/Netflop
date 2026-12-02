import { createHash } from 'crypto';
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

function collectAtRules(root: postcss.Root, name: string) {
  const list: AtRule[] = [];
  root.walkAtRules(name, (a) => void list.push(a));
  return list;
}

export function toLegacyCss(css: string): string {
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
          // Nút kiểu [icon + chữ]: chữ không phải phần tử nên icon vẫn là :last-child
          makeRule(`.no-flex-gap ${s}.flex:not(.flex-col):not(.justify-between)>svg:first-child`, { 'margin-right': gap }),
          makeRule(`.no-flex-gap ${s}.flex.flex-wrap>*`, { 'margin-bottom': gap }),
          makeRule(`.no-flex-gap ${s}.flex.flex-col>:not(:last-child)`, { 'margin-bottom': gap })
        );
        // Cột trên điện thoại, hàng ngang từ cỡ md trở lên
        const md = postcss.atRule({ name: 'media', params: '(min-width:48rem)', nodes: [] });
        md.append(
          makeRule(`.no-flex-gap ${s}.flex.md\\:flex-row>:not(:last-child)`, { 'margin-right': gap, 'margin-bottom': '0' })
        );
        out.push(md);
      }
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

  return `*,:before,:after{--nf-rotate:0deg}\n${root.toString()}`;
}

/** Chạy ngay trong <head>: chỉ trình duyệt cũ mới nạp thêm CSS dự phòng */
const bootScript = (href: string) =>
  `(function(){var w=window,d=document;` +
  `if(w.CSSLayerBlockRule&&w.CSS&&CSS.supports("translate","none"))return;` +
  `var m=/Chrom(?:e|ium)\\/(\\d+)/.exec(navigator.userAgent);` +
  `d.documentElement.className+=" legacy"+(m&&+m[1]<84?" no-flex-gap":"");` +
  `var l=d.createElement("link");l.rel="stylesheet";l.href=${JSON.stringify(href)};d.head.appendChild(l)})()`;

export default function legacyCss(): Plugin {
  let base = '/';
  let pending: { fileName: string; source: string } | null = null;
  return {
    name: 'netflop-legacy-css',
    apply: 'build',
    enforce: 'post',
    configResolved(c) {
      base = c.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const css = Object.values(ctx.bundle || {}).find((f) => /index-[^/]*\.css$/.test(f.fileName));
        // plugin-legacy build 2 lượt, lượt JS cũ không có CSS
        if (!css || css.type !== 'asset') return;
        const source = toLegacyCss(String(css.source));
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
