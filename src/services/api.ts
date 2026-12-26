import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* ------------------------------------------------------------------ */
/*  Nguồn dữ liệu                                                      */
/*  - Server 1 (chính): KKPhim  https://phimapi.com                    */
/*  - Server 2 (phụ):   NguonC  https://phim.nguonc.com/api            */
/*  - Server 3 (phụ):   VSMov   https://vsmov.com/api                  */
/* ------------------------------------------------------------------ */

export const API_BASE_URL = 'https://phimapi.com';
export const NGUONC_BASE_URL = 'https://phim.nguonc.com/api';
export const VSMOV_BASE_URL = 'https://vsmov.com/api';
// CDN ảnh chính thức của KKPhim (img.phimapi.com đã chết, trả 404)
const KK_IMAGE_CDN = 'https://phimimg.com';

export type MovieSource = 'kkphim' | 'nguonc' | 'vsmov';

/** Tên server hiển thị, cố định theo từng nguồn */
export const SERVER_LABELS: Record<MovieSource, string> = {
  kkphim: 'Chính thất',
  nguonc: 'Hiền Hồ',
  vsmov: 'VF3 (không quảng cáo nè)',
};

export const DEFAULT_SERVER_LABEL = SERVER_LABELS.kkphim;

/** Thứ tự server khi xem: Chính thất -> VF3 -> Hiền Hồ (không có tập thì nhảy theo thứ tự này) */
const SERVER_ORDER: MovieSource[] = ['kkphim', 'vsmov', 'nguonc'];

export interface TmdbInfo {
  id?: string | number | null;
  type?: string | null;
  season?: number | null;
  vote_average?: number;
  vote_count?: number;
}

export interface Movie {
  _id: string;
  name: string;
  slug: string;
  origin_name: string;
  /** Ảnh dọc (2:3) */
  poster_url: string;
  /** Ảnh ngang (16:9) */
  thumb_url: string;
  year: number;
  modified: {
    time: string;
  };
  type?: string;
  lang?: string;
  quality?: string;
  episode_current?: string;
  tmdb?: TmdbInfo;
  imdb?: { id?: string | null; vote_average?: number; vote_count?: number };
  source?: MovieSource;
}

export interface EpisodeItem {
  name: string;
  slug: string;
  filename: string;
  link_embed: string;
  link_m3u8: string;
}

export interface EpisodeServer {
  server_group?: string; // "Server 1" | "Server 2"
  server_name: string;   // "Vietsub" | "Thuyết minh" | "Lồng tiếng"
  source?: MovieSource;
  server_data: EpisodeItem[];
}

export interface MovieDetail extends Movie {
  content: string;
  type: string;
  status: string;
  time: string;
  episode_current: string;
  episode_total: string;
  quality: string;
  lang: string;
  notify: string;
  showtimes: string;
  actor: string[];
  director: string[];
  category: { id: string; name: string; slug: string }[];
  country: { id: string; name: string; slug: string }[];
  trailer_url?: string;
  episodes: EpisodeServer[];
}

/* ------------------------------------------------------------------ */
/*  Hiển thị tập                                                       */
/* ------------------------------------------------------------------ */

export const formatEpisodeDisplay = (name?: string | number) => {
  if (!name) return '';
  const str = String(name).trim();
  if (str.toLowerCase().startsWith('tập')) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
  if (/^\d+$/.test(str)) {
    return `Tập ${str}`;
  }
  return str;
};

export const cleanEpisodeName = (name?: string | number) => {
  if (!name) return '';
  return String(name).replace(/^tập\s*/i, '').replace(/^0+(?=\d)/, '').trim();
};

/* ------------------------------------------------------------------ */
/*  Gộp tập giữa các server (nguồn ra tập sớm / muộn khác nhau)          */
/* ------------------------------------------------------------------ */

export type EpisodeSource = { svIdx: number; ep: EpisodeItem };
export type MergedEpisode = { key: string; label: string; sources: EpisodeSource[] };

/** Khoá so khớp tập giữa các server: "Tập 01" / "tap-01" / "1" → "1" */
export const episodeKey = (ep: { name?: string; slug?: string } | null | undefined): string => {
  const fromName = cleanEpisodeName(ep?.name);
  const fromSlug = String(ep?.slug || '').replace(/^tap-0*(?=\d)/i, '').replace(/^tap-/i, '');
  return (fromName || fromSlug).toLowerCase().trim();
};

const episodeNumber = (key: string): number => {
  const m = key.match(/^(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : NaN;
};

/**
 * Độ ưu tiên khi phải đổi server (số nhỏ = ưu tiên hơn):
 * server đang xem → cùng nguồn (cùng định dạng trước) → nguồn tiếp theo theo SERVER_ORDER
 * (Chính thất → VF3 → Hiền Hồ), trong mỗi nguồn ưu tiên cùng định dạng.
 */
export function serverRank(
  servers: { server_group?: string; server_name: string }[],
  curIdx: number,
  idx: number
): number {
  if (idx === curIdx) return 0;
  const group = (s?: { server_group?: string }) => s?.server_group || DEFAULT_SERVER_LABEL;
  const cur = servers[curIdx];
  const s = servers[idx];
  const sameFormat = s?.server_name === cur?.server_name ? 0 : 1;
  if (group(s) === group(cur)) return 1 + sameFormat * 0.5;
  // Thứ tự nguồn = thứ tự xuất hiện trong danh sách server (đã xếp theo SERVER_ORDER)
  const groups = Array.from(new Set(servers.map((x) => group(x))));
  return 2 + groups.indexOf(group(s)) * 2 + sameFormat;
}

/** Chọn nguồn tốt nhất cho một tập theo serverRank */
export function pickEpisodeSource(
  item: MergedEpisode,
  servers: { server_group?: string; server_name: string }[],
  curIdx: number
): EpisodeSource {
  return item.sources.reduce((best, s) =>
    serverRank(servers, curIdx, s.svIdx) < serverRank(servers, curIdx, best.svIdx) ? s : best
  );
}

/** Danh sách tập hợp nhất từ mọi server, sắp theo số tập */
export function buildMergedEpisodes(servers: { server_data?: EpisodeItem[] }[]): MergedEpisode[] {
  const map = new Map<string, MergedEpisode>();
  servers.forEach((srv, svIdx) => {
    (srv.server_data || []).forEach((ep) => {
      const key = episodeKey(ep);
      if (!key) return;
      let item = map.get(key);
      if (!item) {
        item = { key, label: cleanEpisodeName(ep.name) || ep.name || key, sources: [] };
        map.set(key, item);
      }
      if (!item.sources.some((s) => s.svIdx === svIdx)) item.sources.push({ svIdx, ep });
    });
  });
  // Tập không có số (Full, Đặc biệt...) giữ thứ tự gốc và nằm cuối
  return Array.from(map.values()).sort((a, b) => {
    const na = episodeNumber(a.key);
    const nb = episodeNumber(b.key);
    if (isNaN(na) && isNaN(nb)) return 0;
    if (isNaN(na)) return 1;
    if (isNaN(nb)) return -1;
    return na - nb;
  });
}

/** "Tập 14" → 14, "Hoàn Tất (16/16)" → 16, "Full" → NaN */
export const episodeProgress = (label?: string): number => {
  if (!label) return NaN;
  const nums = (String(label).replace(/\/\s*\d+/g, '').match(/\d+/g) || [])
    .map(Number)
    .filter((n) => n < 1000); // bỏ 1080p, 2160p...
  return nums.length ? Math.max(...nums) : NaN;
};

/** Chọn nhãn tập mới hơn giữa 2 nguồn */
export const laterEpisodeLabel = (a?: string, b?: string): string | undefined => {
  const na = episodeProgress(a);
  const nb = episodeProgress(b);
  if (!isNaN(nb) && (isNaN(na) || nb > na)) return b;
  return a || b;
};

/* ------------------------------------------------------------------ */
/*  Nhãn và chữ hiển thị trên thẻ phim                                  */
/* ------------------------------------------------------------------ */

const MIN_VOTES = 5;

/** Điểm thật từ IMDb, không có thì lấy TMDB. Quá ít lượt chấm thì không hiện */
export const getRating = (m: Pick<Movie, 'imdb' | 'tmdb'>): { score: string; source: 'IMDb' | 'TMDB'; votes: number } | null => {
  for (const [source, info] of [['IMDb', m.imdb], ['TMDB', m.tmdb]] as const) {
    const score = Number(info?.vote_average) || 0;
    const votes = Number(info?.vote_count) || 0;
    if (score > 0 && votes >= MIN_VOTES) return { score: score.toFixed(1), source, votes };
  }
  return null;
};

/** Phim nào cũng có Vietsub nên chỉ gắn nhãn khi có thêm thuyết minh / lồng tiếng */
export const audioBadge = (lang?: string): string => {
  const dubbed = /thuyết minh/i.test(lang || '');
  const voiced = /lồng tiếng/i.test(lang || '');
  if (dubbed && voiced) return 'TM + Lồng tiếng';
  return dubbed ? 'Thuyết minh' : voiced ? 'Lồng tiếng' : '';
};

/** "Hoàn Tất (16/16)" → "Trọn bộ 16 tập", phim lẻ "Full" thì khỏi ghi */
export const shortEpisode = (label?: string): string => {
  if (!label || /^full$/i.test(label.trim())) return '';
  if (/trailer/i.test(label)) return 'Sắp chiếu';
  const done = label.match(/hoàn tất\s*\((\d+)/i);
  return done ? `Trọn bộ ${done[1]} tập` : label;
};

/** Mô tả từ API là HTML của bên thứ ba: chỉ lấy phần chữ */
export const plainText = (html?: string): string => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html.replace(/<\/(p|div)>|<br\s*\/?>/gi, '$&\n'), 'text/html');
  return (doc.body.textContent || '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
};

/* ------------------------------------------------------------------ */
/*  Ảnh                                                                */
/* ------------------------------------------------------------------ */

export const IMAGE_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="#1f1f1f"/><text x="100" y="155" font-family="Arial,sans-serif" font-size="20" font-weight="900" fill="#E5097F" text-anchor="middle" opacity=".6">NETFLOP</text></svg>'
  );

export const getImageUrl = (url?: string) => {
  // API có lúc trả {} thay cho link ảnh: gọi .replace lên đó là sập cả trang
  if (!url || typeof url !== 'string') return IMAGE_PLACEHOLDER;

  if (/^https?:\/\//i.test(url)) {
    // Các domain cũ / chết của KKPhim -> CDN hiện tại
    return url.replace(/\/\/(img\.phimapi\.com|images\.kkphim\.com)\//i, '//phimimg.com/');
  }

  // Đường dẫn tương đối của KKPhim (v1 API): "uploads/movies/..." hoặc "upload/vod/..."
  const cleanPath = url.replace(/^\/+/, '');
  if (/^uploads?\//i.test(cleanPath)) {
    return `${KK_IMAGE_CDN}/${cleanPath}`;
  }
  return `${KK_IMAGE_CDN}/uploads/movies/${cleanPath}`;
};

export const handleImageError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
  const target = e.currentTarget;
  // Chỉ fallback 1 lần để không bị loop vô hạn khi placeholder cũng lỗi
  if (target.dataset.fallback === '1') return;
  target.dataset.fallback = '1';
  target.src = IMAGE_PLACEHOLDER;
};

/* ------------------------------------------------------------------ */
/*  Fetch helper: timeout + cache trong bộ nhớ + gộp request trùng      */
/* ------------------------------------------------------------------ */

const responseCache = new Map<string, { expires: number; promise: Promise<any> }>();
const DEFAULT_TTL = 5 * 60 * 1000;

async function getJSON<T = any>(url: string, { ttl = DEFAULT_TTL, timeout = 10000 } = {}): Promise<T | null> {
  const now = Date.now();
  const cached = responseCache.get(url);
  if (cached && cached.expires > now) return cached.promise;

  const promise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();

  responseCache.set(url, { expires: now + ttl, promise });
  // Không cache kết quả lỗi để lần sau còn thử lại
  promise.then((data) => {
    if (data === null) responseCache.delete(url);
  });

  // Dọn bớt cache khi quá lớn
  if (responseCache.size > 300) {
    for (const [key, value] of responseCache) {
      if (value.expires <= now) responseCache.delete(key);
    }
  }
  return promise;
}

/* ------------------------------------------------------------------ */
/*  Chuẩn hoá dữ liệu                                                  */
/* ------------------------------------------------------------------ */

const removeDiacritics = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

export const slugify = (s: string) =>
  removeDiacritics(String(s || ''))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const normalizeTitle = (s?: string) =>
  removeDiacritics(String(s || ''))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const toYear = (v: unknown): number => {
  const n = parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n > 1900 ? n : 0;
};

const splitList = (v: unknown): string[] => {
  const list = Array.isArray(v) ? v.map(String) : typeof v === 'string' ? v.split(',') : [];
  // Có nguồn ghi hẳn chữ "Đang cập nhật" thay vì để trống
  return list.map(s => s.trim()).filter(s => s && !/^đang cập nhật$/i.test(s));
};

type FilmRef = Pick<Movie, 'name' | 'origin_name' | 'year'> & { tmdb?: TmdbInfo };

/**
 * Hai bản ghi (từ 2 nguồn khác nhau) có phải cùng 1 phim không.
 * Ưu tiên so TMDB id (+ season), nếu thiếu thì so tên gốc/tên + năm.
 */
export function isSameFilm(a: FilmRef, b: FilmRef): boolean {
  const aId = a.tmdb?.id ? String(a.tmdb.id) : '';
  const bId = b.tmdb?.id ? String(b.tmdb.id) : '';
  if (aId && bId) {
    if (aId !== bId) return false;
    const aType = a.tmdb?.type || '';
    const bType = b.tmdb?.type || '';
    if (aType && bType && aType !== bType) return false;
    const aSeason = a.tmdb?.season ?? null;
    const bSeason = b.tmdb?.season ?? null;
    if (aSeason !== null && bSeason !== null) return Number(aSeason) === Number(bSeason);
    // Một bên không ghi phần (VSMov hay để null): phim lẻ thì coi là trùng,
    // phim bộ phần >1 thì phải khớp thêm tên để không gộp nhầm Phần 1 với Phần 2
    const known = aSeason ?? bSeason;
    if (known === null || Number(known) <= 1) return true;
    return titlesMatch(a, b);
  }

  const yearOk = !a.year || !b.year || Math.abs(a.year - b.year) <= 1;
  if (!yearOk) return false;
  return titlesMatch(a, b);
}

function titlesMatch(a: FilmRef, b: FilmRef): boolean {
  const aOrigin = normalizeTitle(a.origin_name);
  const bOrigin = normalizeTitle(b.origin_name);
  const aName = normalizeTitle(a.name);
  const bName = normalizeTitle(b.name);
  return (!!aOrigin && aOrigin === bOrigin) || (!!aName && aName === bName);
}

/** Map 1 item danh sách/tìm kiếm của NguonC sang cấu trúc Movie chung */
const mapNguoncItem = (item: any): Movie => ({
  _id: `nc-${item.slug}`,
  name: item.name,
  slug: item.slug,
  origin_name: item.original_name || item.name,
  // NguonC ngược với KKPhim: thumb_url là ảnh dọc, poster_url là ảnh ngang
  poster_url: item.thumb_url || item.poster_url || '',
  thumb_url: item.poster_url || item.thumb_url || '',
  year: toYear(item.year) || toYear(item.created?.slice?.(0, 4)),
  modified: { time: item.modified || item.created || '' },
  lang: item.language || undefined,
  quality: item.quality || undefined,
  episode_current: item.current_episode || undefined,
  tmdb: item.tmdb ? { id: item.tmdb.id, type: item.tmdb.type, season: item.tmdb.season } : undefined,
  source: 'nguonc',
});

/** VSMov trả {} khi phim thiếu ảnh, coi như không có để còn lấy ảnh kia thay */
const imageOrEmpty = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Map 1 item danh sách/tìm kiếm của VSMov (định dạng giống KKPhim nhưng ảnh đặt ngược) */
const mapVsmovItem = (item: any): Movie => ({
  _id: `vs-${item.slug}`,
  name: item.name,
  slug: item.slug,
  origin_name: item.origin_name || item.name,
  // VSMov: thumb_url là ảnh dọc, poster_url là ảnh ngang
  poster_url: imageOrEmpty(item.thumb_url) || imageOrEmpty(item.poster_url),
  thumb_url: imageOrEmpty(item.poster_url) || imageOrEmpty(item.thumb_url),
  year: toYear(item.year),
  modified: { time: item.modified?.time || '' },
  type: item.type || undefined,
  lang: item.lang || undefined,
  quality: item.quality || undefined,
  episode_current: item.episode_current || undefined,
  tmdb: item.tmdb ? { id: item.tmdb.id, type: item.tmdb.type, season: item.tmdb.season } : undefined,
  source: 'vsmov',
});

const withKkSource = (items: any[]): Movie[] =>
  (items || []).map((m) => ({ ...m, source: 'kkphim' as const }));

interface ListResult {
  status: boolean | string;
  items: Movie[];
  pagination: { totalItems: number; totalItemsPerPage: number; currentPage: number; totalPages: number };
  data: {
    items: Movie[];
    params: { pagination: { totalItems: number; totalItemsPerPage: number; currentPage: number; totalPages: number } };
  };
}

/** Trả về 1 object đọc được theo cả 2 kiểu cũ (`res.items` và `res.data.items`) */
const makeListResult = (
  items: Movie[],
  p: { totalItems?: number; totalItemsPerPage?: number; currentPage?: number; totalPages?: number } = {}
): ListResult => {
  const perPage = p.totalItemsPerPage || items.length || 1;
  const totalItems = p.totalItems ?? items.length;
  const pagination = {
    totalItems,
    totalItemsPerPage: perPage,
    currentPage: p.currentPage || 1,
    totalPages: p.totalPages || Math.max(1, Math.ceil(totalItems / perPage)),
  };
  return {
    status: 'success',
    items,
    pagination,
    data: { items, params: { pagination } },
  };
};

const emptyList = (page = 1) => makeListResult([], { totalItems: 0, currentPage: page, totalPages: 1 });

const nguoncListToResult = (res: any, page: number): ListResult | null => {
  if (!res || res.status !== 'success' || !Array.isArray(res.items) || res.items.length === 0) return null;
  const items = res.items.map(mapNguoncItem);
  return makeListResult(items, {
    totalItems: res.paginate?.total_items,
    totalItemsPerPage: res.paginate?.items_per_page,
    currentPage: res.paginate?.current_page || page,
    totalPages: res.paginate?.total_page,
  });
};

const kkListToResult = (res: any, page: number): ListResult | null => {
  if (!res) return null;
  const raw = res.data?.items || res.items;
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const p = res.data?.params?.pagination || res.pagination || {};
  return makeListResult(withKkSource(raw), {
    totalItems: p.totalItems,
    totalItemsPerPage: p.totalItemsPerPage,
    currentPage: p.currentPage || page,
    totalPages: p.totalPages,
  });
};

/* ------------------------------------------------------------------ */
/*  Danh sách (KKPhim là chính, lỗi thì fallback NguonC)               */
/* ------------------------------------------------------------------ */

// Slug danh mục KKPhim -> NguonC (chỉ những danh mục NguonC có)
const NGUONC_CATEGORY_MAP: Record<string, string> = {
  'phim-bo': 'phim-bo',
  'phim-le': 'phim-le',
  'tv-shows': 'tv-shows',
  'hoat-hinh': 'hoat-hinh',
};

/**
 * Hai danh mục này cả KKPhim lẫn NguonC đều đã bỏ (404), nên lọc từ danh sách phim bộ
 * theo nhãn tập: "Tập 10" là còn đang chiếu, "Hoàn Tất (8/8)" là đã trọn bộ.
 * Mỗi trang lọc ra số phim hơi khác nhau; limit chọn sao cho còn lại chừng 20 phim.
 */
const isFinished = (m: Movie) => /hoàn tất|full|trọn bộ/i.test(m.episode_current || '');
const DERIVED_CATEGORIES: Record<string, { limit: number; keep: (m: Movie) => boolean }> = {
  'phim-bo-dang-chieu': { limit: 64, keep: (m) => !isFinished(m) },
  'phim-bo-hoan-thanh': { limit: 32, keep: isFinished },
};

const fetchDerivedCategory = async (category: string, page: number): Promise<ListResult> => {
  const { limit, keep } = DERIVED_CATEGORIES[category];
  const res = kkListToResult(await getJSON(`${API_BASE_URL}/v1/api/danh-sach/phim-bo?page=${page}&limit=${limit}`), page);
  if (!res) return emptyList(page);
  // Không biết tổng số phim sau khi lọc nên để 0, chỉ giữ số trang
  return makeListResult(res.items.filter(keep), { ...res.pagination, totalItems: 0 });
};

const vsmovListToResult = (res: any, page: number): ListResult | null => {
  if (!res?.status || !Array.isArray(res.items) || res.items.length === 0) return null;
  const p = res.pagination || {};
  return makeListResult(res.items.map(mapVsmovItem), {
    totalItems: p.totalItems,
    totalItemsPerPage: p.totalItemsPerPage,
    currentPage: p.currentPage || page,
    totalPages: p.totalPages,
  });
};

async function listWithFallback(kkUrl: string, ncUrl: string | null, page: number, vsUrl: string | null = null) {
  const kk = kkListToResult(await getJSON(kkUrl), page);
  if (kk) return kk;
  if (ncUrl) {
    const nc = nguoncListToResult(await getJSON(ncUrl), page);
    if (nc) return nc;
  }
  if (vsUrl) {
    const vs = vsmovListToResult(await getJSON(vsUrl), page);
    if (vs) return vs;
  }
  return emptyList(page);
}

export const fetchMovies = (page = 1) =>
  listWithFallback(
    `${API_BASE_URL}/danh-sach/phim-moi-cap-nhat?page=${page}`,
    `${NGUONC_BASE_URL}/films/phim-moi-cap-nhat?page=${page}`,
    page,
    `${VSMOV_BASE_URL}/danh-sach/phim-moi-cap-nhat?page=${page}`
  );

export const fetchMoviesV1 = (page = 1) =>
  listWithFallback(
    `${API_BASE_URL}/v1/api/danh-sach/phim-moi-cap-nhat?page=${page}`,
    `${NGUONC_BASE_URL}/films/phim-moi-cap-nhat?page=${page}`,
    page
  );

export const fetchCategoryMovies = (category: string, page = 1) => {
  if (category === 'phim-moi-cap-nhat' || category === 'phim-moi') return fetchMovies(page);
  if (DERIVED_CATEGORIES[category]) return fetchDerivedCategory(category, page);
  const nc = NGUONC_CATEGORY_MAP[category];
  return listWithFallback(
    `${API_BASE_URL}/v1/api/danh-sach/${category}?page=${page}`,
    nc ? `${NGUONC_BASE_URL}/films/danh-sach/${nc}?page=${page}` : null,
    page
  );
};

export const fetchGenreMovies = (genre: string, page = 1) =>
  listWithFallback(
    `${API_BASE_URL}/v1/api/the-loai/${genre}?page=${page}`,
    `${NGUONC_BASE_URL}/films/the-loai/${genre}?page=${page}`,
    page
  );

export const fetchCountryMovies = (country: string, page = 1) =>
  listWithFallback(
    `${API_BASE_URL}/v1/api/quoc-gia/${country}?page=${page}`,
    `${NGUONC_BASE_URL}/films/quoc-gia/${country}?page=${page}`,
    page
  );

export const fetchGenresList = () => getJSON(`${API_BASE_URL}/v1/api/the-loai`, { ttl: 60 * 60 * 1000 });

export const fetchCountriesList = () => getJSON(`${API_BASE_URL}/v1/api/quoc-gia`, { ttl: 60 * 60 * 1000 });

/* ------------------------------------------------------------------ */
/*  Tìm kiếm: gộp 3 nguồn theo thứ tự ưu tiên, bỏ phim trùng            */
/* ------------------------------------------------------------------ */

interface SearchPage {
  items: Movie[];
  totalItems: number;
  totalPages: number;
}

const searchKk = async (keyword: string, page: number, limit: number): Promise<SearchPage> => {
  const res = await getJSON(
    `${API_BASE_URL}/v1/api/tim-kiem?keyword=${encodeURIComponent(keyword)}&page=${page}&limit=${limit}`
  );
  const items: Movie[] = withKkSource(res?.data?.items || []);
  const p = res?.data?.params?.pagination || {};
  return { items, totalItems: Number(p.totalItems) || items.length, totalPages: Number(p.totalPages) || 1 };
};

const searchNguonc = async (keyword: string, page: number): Promise<SearchPage> => {
  const res = await getJSON(
    `${NGUONC_BASE_URL}/films/search?keyword=${encodeURIComponent(keyword)}&page=${page}`
  );
  const items: Movie[] = res?.status === 'success' && Array.isArray(res.items) ? res.items.map(mapNguoncItem) : [];
  return {
    items,
    totalItems: Number(res?.paginate?.total_items) || items.length,
    totalPages: Number(res?.paginate?.total_page) || 1,
  };
};

const searchVsmov = async (keyword: string, page: number, limit: number): Promise<SearchPage> => {
  const res = await getJSON(
    `${VSMOV_BASE_URL}/tim-kiem?keyword=${encodeURIComponent(keyword)}&page=${page}&limit=${limit}`
  );
  const items: Movie[] = res?.status && Array.isArray(res.items) ? res.items.map(mapVsmovItem) : [];
  return {
    items,
    totalItems: Number(res?.pagination?.totalItems) || items.length,
    totalPages: Number(res?.pagination?.totalPages) || 1,
  };
};

export const searchMovies = async (keyword: string, page = 1, limit = 24) => {
  const cleanKeyword = keyword.trim();
  if (!cleanKeyword) return emptyList(page);

  // Thứ tự = thứ tự ưu tiên: KKPhim -> NguonC -> VSMov
  const pages = await Promise.all([
    searchKk(cleanKeyword, page, limit),
    searchNguonc(cleanKeyword, page),
    searchVsmov(cleanKeyword, page, limit),
  ]);

  const items: Movie[] = [];
  let duplicates = 0;
  for (const p of pages) {
    for (const m of p.items) {
      const dup = items.find((x) => x.slug === m.slug || isSameFilm(x, m));
      if (dup) {
        duplicates++;
        // Giữ phim của nguồn ưu tiên nhưng hiện tập mới nhất trong các nguồn
        dup.episode_current = laterEpisodeLabel(dup.episode_current, m.episode_current);
      } else items.push({ ...m });
    }
  }

  return makeListResult(items, {
    // Số tổng là ước lượng: tổng các nguồn trừ số phim trùng thấy được ở trang hiện tại
    totalItems: Math.max(items.length, pages.reduce((s, p) => s + p.totalItems, 0) - duplicates),
    totalItemsPerPage: limit,
    currentPage: page,
    totalPages: Math.max(1, ...pages.map((p) => p.totalPages)),
  });
};

/* ------------------------------------------------------------------ */
/*  Chi tiết phim: Chính thất (KKPhim) + Hiền Hồ (NguonC) + VF3 (VSMov) */
/* ------------------------------------------------------------------ */

const DETAIL_TTL = 10 * 60 * 1000;

/** "Vietsub #1" -> "Vietsub", "#Hà Nội (Vietsub)" -> "Vietsub" */
const cleanAudioLabel = (name: string) => {
  if (!name) return 'Bản chuẩn';
  const inParens = name.match(/\(([^)]+)\)/);
  let clean = (inParens ? inParens[1] : name)
    .replace(/Server\s*\d+/gi, '')
    .replace(/KKPhim|NguonC|VSMov/gi, '')
    .replace(/#\s*\d+/g, '')
    .replace(/[#\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean.length < 2) return 'Bản chuẩn';
  // Thống nhất kiểu chữ giữa các nguồn: "Thuyết Minh" / "thuyết minh" -> "Thuyết minh"
  // "Vietsub A.I" -> "Vietsub AI" (chỉ khi "ai" đứng riêng thành 1 từ)
  clean = clean.toLocaleLowerCase('vi').replace(/(^|\s)a\.?\s?i\.?(?=\s|$)/g, '$1AI');
  return clean.charAt(0).toLocaleUpperCase('vi') + clean.slice(1);
};

type ServerWithoutGroup = Omit<EpisodeServer, 'server_group'>;

/** Định dạng tập kiểu KKPhim/VSMov: [{ server_name, server_data: [{ link_embed, link_m3u8 }] }] */
const parseKkStyleEpisodes = (episodes: any[], source: MovieSource): ServerWithoutGroup[] =>
  (episodes || [])
    .map((srv: any) => ({
      server_name: cleanAudioLabel(srv.server_name),
      source,
      server_data: (srv.server_data || [])
        .filter((ep: any) => ep && (ep.link_embed || ep.link_m3u8))
        .map((ep: any) => ({
          name: String(ep.name ?? '').trim(),
          slug: ep.slug || slugify(`tap-${ep.name}`),
          filename: ep.filename || '',
          link_embed: ep.link_embed || '',
          link_m3u8: ep.link_m3u8 || '',
        })),
    }))
    .filter((srv) => srv.server_data.length > 0);

const parseNguoncEpisodes = (episodes: any[]): ServerWithoutGroup[] =>
  (episodes || [])
    .map((srv: any) => ({
      server_name: cleanAudioLabel(srv.server_name),
      source: 'nguonc' as const,
      server_data: (srv.items || [])
        .filter((ep: any) => ep && (ep.embed || ep.m3u8))
        .map((ep: any) => ({
          name: String(ep.name ?? '').trim(),
          slug: ep.slug || slugify(`tap-${ep.name}`),
          filename: ep.name || '',
          link_embed: ep.embed || '',
          link_m3u8: ep.m3u8 || '',
        })),
    }))
    .filter((srv) => srv.server_data.length > 0);

/** Đánh tên định dạng trùng trong cùng 1 server: Vietsub, Vietsub 2... */
const dedupeLabels = (servers: ServerWithoutGroup[]) => {
  const seen = new Map<string, number>();
  return servers.map((srv) => {
    const count = (seen.get(srv.server_name) || 0) + 1;
    seen.set(srv.server_name, count);
    return count > 1 ? { ...srv, server_name: `${srv.server_name} ${count}` } : srv;
  });
};

const parseNguoncMeta = (m: any) => {
  const categories: { id: string; name: string; slug: string }[] = [];
  const countries: { id: string; name: string; slug: string }[] = [];
  let format = '';
  Object.values(m?.category || {}).forEach((group: any) => {
    const groupName = group?.group?.name;
    const list = Array.isArray(group?.list) ? group.list : [];
    if (groupName === 'Thể loại') {
      list.forEach((it: any) => categories.push({ id: it.id, name: it.name, slug: slugify(it.name) }));
    } else if (groupName === 'Quốc gia') {
      list.forEach((it: any) => countries.push({ id: it.id, name: it.name, slug: slugify(it.name) }));
    } else if (groupName === 'Định dạng' && list[0]) {
      format = list[0].name || '';
    }
  });
  return { categories, countries, format };
};

type MovieInfo = Omit<MovieDetail, 'episodes'>;

const mapNguoncDetail = (m: any): MovieInfo => {
  const { categories, countries, format } = parseNguoncMeta(m);
  const f = slugify(format);
  const isAnimation = categories.some((c) => c.slug === 'hoat-hinh');
  const type =
    f === 'tv-shows' ? 'tvshows'
    : isAnimation ? 'hoathinh'
    : f === 'phim-bo' || Number(m.total_episodes) > 1 ? 'series'
    : 'single';

  return {
    ...mapNguoncItem(m),
    content: m.description || '',
    type,
    status: m.current_episode || '',
    time: m.time || '',
    episode_current: m.current_episode || '',
    episode_total: m.total_episodes ? String(m.total_episodes) : '',
    quality: m.quality || 'HD',
    lang: m.language || 'Vietsub',
    notify: '',
    showtimes: '',
    actor: splitList(m.casts),
    director: splitList(m.director),
    category: categories,
    country: countries,
  };
};

const mapVsmovDetail = (m: any): MovieInfo => ({
  ...m,
  ...mapVsmovItem(m),
  content: m.content || '',
  type: m.type || 'single',
  status: m.status || '',
  // VSMov có lúc trả "86" thay vì "86 phút"
  time: /^\d+$/.test(String(m.time || '').trim()) ? `${String(m.time).trim()} phút` : m.time || '',
  episode_current: m.episode_current || '',
  episode_total: m.episode_total ? String(m.episode_total) : '',
  quality: m.quality || 'HD',
  lang: m.lang || 'Vietsub',
  notify: m.notify || '',
  showtimes: m.showtimes || '',
  actor: splitList(m.actor),
  director: splitList(m.director),
  category: Array.isArray(m.category) ? m.category.map((c: any) => ({ ...c, id: String(c.id) })) : [],
  country: Array.isArray(m.country) ? m.country.map((c: any) => ({ ...c, id: String(c.id) })) : [],
});

/** Kết quả chuẩn hoá của 1 nguồn cho 1 phim */
interface SourceDetail {
  source: MovieSource;
  ref: FilmRef;
  movie: MovieInfo;
  servers: ServerWithoutGroup[];
}

const fetchKkDetail = async (slug: string): Promise<SourceDetail | null> => {
  const res = await getJSON(`${API_BASE_URL}/phim/${encodeURIComponent(slug)}`, { ttl: DETAIL_TTL });
  if (!((res?.status === true || res?.status === 'success') && res?.movie)) return null;
  const m = res.movie;
  const movie: MovieInfo = {
    ...m,
    year: toYear(m.year),
    actor: splitList(m.actor),
    director: splitList(m.director),
    category: m.category || [],
    country: m.country || [],
    source: 'kkphim',
  };
  return {
    source: 'kkphim',
    ref: { name: m.name, origin_name: m.origin_name, year: toYear(m.year), tmdb: m.tmdb },
    movie,
    servers: parseKkStyleEpisodes(res.episodes, 'kkphim'),
  };
};

const fetchNguoncDetail = async (slug: string): Promise<SourceDetail | null> => {
  const res = await getJSON(`${NGUONC_BASE_URL}/film/${encodeURIComponent(slug)}`, { ttl: DETAIL_TTL });
  if (!(res?.status === 'success' && res?.movie)) return null;
  const m = res.movie;
  return {
    source: 'nguonc',
    ref: { name: m.name, origin_name: m.original_name, year: toYear(m.year), tmdb: m.tmdb },
    movie: mapNguoncDetail(m),
    servers: parseNguoncEpisodes(m.episodes),
  };
};

const fetchVsmovDetail = async (slug: string): Promise<SourceDetail | null> => {
  const res = await getJSON(`${VSMOV_BASE_URL}/phim/${encodeURIComponent(slug)}`, { ttl: DETAIL_TTL });
  if (!(res?.status && res?.movie)) return null;
  const m = res.movie;
  return {
    source: 'vsmov',
    ref: { name: m.name, origin_name: m.origin_name, year: toYear(m.year), tmdb: m.tmdb },
    movie: mapVsmovDetail(m),
    servers: parseKkStyleEpisodes(res.episodes, 'vsmov'),
  };
};

/** Cấu hình từng nguồn, theo đúng thứ tự Server 1, 2, 3 */
const SOURCES: {
  id: MovieSource;
  detail: (slug: string) => Promise<SourceDetail | null>;
  search: (keyword: string) => Promise<SearchPage>;
}[] = [
  { id: 'kkphim', detail: fetchKkDetail, search: (kw) => searchKk(kw, 1, 20) },
  { id: 'nguonc', detail: fetchNguoncDetail, search: (kw) => searchNguonc(kw, 1) },
  { id: 'vsmov', detail: fetchVsmovDetail, search: (kw) => searchVsmov(kw, 1, 20) },
];

/** Thông tin một phim chỉ từ nguồn của nó, nhẹ hơn fetchMovieDetail (dùng cho banner trang chủ) */
export const fetchMovieInfo = async (movie: Movie): Promise<MovieInfo | null> => {
  const src = SOURCES.find((s) => s.id === movie.source) || SOURCES[0];
  return (await src.detail(movie.slug))?.movie || null;
};

/** Khi slug khác nhau giữa các nguồn: tìm theo tên rồi khớp TMDB / tên gốc + năm */
async function findBySearch(src: (typeof SOURCES)[number], ref: FilmRef): Promise<SourceDetail | null> {
  const keywords = Array.from(new Set([ref.name, ref.origin_name].filter(Boolean)));
  for (const kw of keywords) {
    const { items } = await src.search(kw);
    const match = items.find((it) => isSameFilm(ref, it));
    if (match) {
      const detail = await src.detail(match.slug);
      if (detail && isSameFilm(ref, detail.ref)) return detail;
    }
  }
  return null;
}

/** Lấp các trường còn trống của `base` bằng dữ liệu từ `extra` */
const fillMissing = <T extends Record<string, any>>(base: T, extra: Partial<T>): T => {
  const out: Record<string, any> = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const cur = out[key];
    const isEmpty = cur === undefined || cur === null || cur === '' || (Array.isArray(cur) && cur.length === 0);
    if (isEmpty && value !== undefined && value !== null && value !== '') out[key] = value;
  }
  return out as T;
};

type DetailResult =
  | { status: true; movie: MovieDetail; episodes: EpisodeServer[]; sources: MovieSource[] }
  | { status: false; msg: string };

const detailCache = new Map<string, { expires: number; promise: Promise<DetailResult> }>();

async function loadMovieDetail(slug: string): Promise<DetailResult> {
  // 1. Gọi cả 3 nguồn theo slug cùng lúc
  const bySlug = await Promise.all(SOURCES.map((s) => s.detail(slug)));

  // 2. Phim "gốc" = nguồn ưu tiên cao nhất có slug này
  const anchor = bySlug.find(Boolean);
  if (!anchor) return { status: false, msg: 'Không tìm thấy phim' };

  // 3. Nguồn nào trùng slug nhưng khác phim thì bỏ; nguồn nào thiếu thì tìm theo tên
  const details = await Promise.all(
    SOURCES.map(async (src, i) => {
      const d = bySlug[i];
      if (d === anchor) return d;
      if (d && isSameFilm(anchor.ref, d.ref)) return d;
      return findBySearch(src, anchor.ref);
    })
  );
  const found = details.filter((d): d is SourceDetail => !!d);

  // 4. Thông tin phim lấy theo nguồn ưu tiên cao nhất, chỗ trống lấy từ nguồn sau
  const [primary, ...rest] = found;
  let movie: MovieInfo = primary.movie;
  for (const d of rest) {
    const { _id, slug: _s, source: _src, poster_url, thumb_url, ...info } = d.movie;
    movie = fillMissing(movie, info);
    if (!movie.poster_url) movie.poster_url = poster_url;
    if (!movie.thumb_url) movie.thumb_url = thumb_url;
  }
  // Tập hiện tại = tập mới nhất trong các nguồn (nguồn ưu tiên có thể ra muộn hơn)
  const latestLabel = found.reduce<string | undefined>(
    (acc, d) => laterEpisodeLabel(acc, d.movie.episode_current),
    movie.episode_current
  );
  const maxEp = Math.max(
    0,
    ...found.flatMap((d) => d.servers.flatMap((s) => s.server_data.map((ep) => episodeNumber(episodeKey(ep)))))
      .filter((n) => !isNaN(n))
  );
  const episodeCurrent =
    maxEp > 1 && (isNaN(episodeProgress(latestLabel)) || maxEp > episodeProgress(latestLabel))
      ? `Tập ${maxEp}`
      : latestLabel || movie.episode_current;
  // Giữ đúng slug người dùng truy cập để URL / lịch sử / yêu thích ổn định
  movie = { ...movie, slug, episode_current: episodeCurrent };

  // 5. Tên server cố định theo nguồn, xếp theo SERVER_ORDER -> chỉ số `sv` trên URL ổn định
  const ordered = [...found].sort((a, b) => SERVER_ORDER.indexOf(a.source) - SERVER_ORDER.indexOf(b.source));
  const episodes: EpisodeServer[] = ordered.flatMap((d) =>
    dedupeLabels(d.servers).map((srv) => ({ ...srv, server_group: SERVER_LABELS[d.source] }))
  );
  const sources = Array.from(new Set(episodes.map((e) => e.source!))) as MovieSource[];

  return { status: true, movie: { ...movie, episodes } as MovieDetail, episodes, sources };
}

export const fetchMovieDetail = async (slug: string): Promise<any> => {
  const now = Date.now();
  const cached = detailCache.get(slug);
  if (cached && cached.expires > now) return cached.promise;

  const promise = loadMovieDetail(slug).catch((e) => {
    console.error('Fetch movie detail error:', e);
    return { status: false as const, msg: 'Không tìm thấy phim' };
  });
  detailCache.set(slug, { expires: now + DETAIL_TTL, promise });
  promise.then((r) => {
    if (!r.status) detailCache.delete(slug);
  });
  return promise;
};

export const CATEGORIES = [
  { slug: 'phim-moi-cap-nhat', name: 'Phim Mới Cập Nhật' },
  { slug: 'phim-bo', name: 'Phim Bộ' },
  { slug: 'phim-le', name: 'Phim Lẻ' },
  { slug: 'phim-vietsub', name: 'Phim Vietsub' },
  { slug: 'phim-thuyet-minh', name: 'Phim Thuyết Minh' },
  { slug: 'phim-long-tieng', name: 'Phim Lồng Tiếng' },
  { slug: 'phim-bo-dang-chieu', name: 'Phim Bộ Đang Chiếu' },
  { slug: 'phim-bo-hoan-thanh', name: 'Phim Trọn Bộ' },
  { slug: 'phim-sap-chieu', name: 'Phim Sắp Chiếu' },
  { slug: 'hoat-hinh', name: 'Hoạt Hình' },
  { slug: 'tv-shows', name: 'TV Shows' },
  { slug: 'subteam', name: 'Subteam' }
];

export const GENRES = [
  { slug: 'hanh-dong', name: 'Hành Động' },
  { slug: 'co-trang', name: 'Cổ Trang' },
  { slug: 'chien-tranh', name: 'Chiến Tranh' },
  { slug: 'vien-tuong', name: 'Viễn Tưởng' },
  { slug: 'kinh-di', name: 'Kinh Dị' },
  { slug: 'tai-lieu', name: 'Tài Liệu' },
  { slug: 'tam-ly', name: 'Tâm Lý' },
  { slug: 'tinh-cam', name: 'Tình Cảm' },
  { slug: 'hinh-su', name: 'Hình Sự' },
  { slug: 'vo-thuat', name: 'Võ Thuật' },
  { slug: 'hai-huoc', name: 'Hài Hước' },
  { slug: 'phieu-luu', name: 'Phiêu Lưu' },
  { slug: 'khoa-hoc', name: 'Khoa Học' },
  { slug: 'am-nhac', name: 'Âm Nhạc' },
  { slug: 'than-thoai', name: 'Thần Thoại' },
  { slug: 'gia-dinh', name: 'Gia Đình' },
  { slug: 'chinh-kich', name: 'Chính Kịch' },
  { slug: 'hoc-duong', name: 'Học Đường' },
  { slug: 'the-thao', name: 'Thể Thao' },
  { slug: 'bi-an', name: 'Bí Ẩn' },
  { slug: 'kinh-dien', name: 'Kinh Điển' },
  { slug: 'lich-su', name: 'Lịch Sử' },
  { slug: 'tre-em', name: 'Trẻ Em' },
  { slug: 'mien-tay', name: 'Miền Tây' }
];

/** Không để trong menu, nhưng trang chi tiết phim có dẫn tới */
export const OTHER_GENRES = [
  { slug: 'phim-ngan', name: 'Ngắn' },
  { slug: 'phim-18', name: '18+' }
];

export const OTHER_COUNTRIES = [
  { slug: 'au-my', name: 'Âu Mỹ' },
  { slug: 'bo-dao-nha', name: 'Bồ Đào Nha' },
  { slug: 'chau-phi', name: 'Châu Phi' },
  { slug: 'malaysia', name: 'Malaysia' },
  { slug: 'na-uy', name: 'Na Uy' },
  { slug: 'nam-phi', name: 'Nam Phi' },
  { slug: 'uae', name: 'UAE' },
  { slug: 'ukraina', name: 'Ukraina' },
  { slug: 'y', name: 'Ý' },
  { slug: 'dan-mach', name: 'Đan Mạch' },
  { slug: 'a-rap-xe-ut', name: 'Ả Rập Xê Út' },
  { slug: 'quoc-gia-khac', name: 'Quốc Gia Khác' }
];

export const COUNTRIES = [
  { slug: 'trung-quoc', name: 'Trung Quốc' },
  { slug: 'han-quoc', name: 'Hàn Quốc' },
  { slug: 'nhat-ban', name: 'Nhật Bản' },
  { slug: 'my', name: 'Mỹ' },
  { slug: 'viet-nam', name: 'Việt Nam' },
  { slug: 'thai-lan', name: 'Thái Lan' },
  { slug: 'hong-kong', name: 'Hồng Kông' },
  { slug: 'dai-loan', name: 'Đài Loan' },
  { slug: 'an-do', name: 'Ấn Độ' },
  { slug: 'anh', name: 'Anh' },
  { slug: 'phap', name: 'Pháp' },
  { slug: 'canada', name: 'Canada' },
  { slug: 'duc', name: 'Đức' },
  { slug: 'tay-ban-nha', name: 'Tây Ban Nha' },
  { slug: 'tho-nhi-ky', name: 'Thổ Nhĩ Kỳ' },
  { slug: 'ha-lan', name: 'Hà Lan' },
  { slug: 'indonesia', name: 'Indonesia' },
  { slug: 'nga', name: 'Nga' },
  { slug: 'mexico', name: 'Mexico' },
  { slug: 'ba-lan', name: 'Ba Lan' },
  { slug: 'uc', name: 'Úc' },
  { slug: 'thuy-dien', name: 'Thụy Điển' },
  { slug: 'thuy-si', name: 'Thụy Sĩ' },
  { slug: 'brazil', name: 'Brazil' },
  { slug: 'philippines', name: 'Philippines' }
];
