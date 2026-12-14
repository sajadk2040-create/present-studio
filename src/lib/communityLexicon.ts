/**
 * فرهنگ تلفظِ **مشترک** (۲٫۱٫۱۹).
 *
 * خواستهٔ کاربر:
 *   «انتقال با فایل مد نظر نیست… این الگوها و تلفظ‌های مشکل‌دار که اصلاح می‌شوند
 *    برای همه قابل استفاده باشد؛ یک راهکار کلی برای این مشکل.»
 *
 * راهکار، سه لایه دارد و هیچ‌کدام فایل دستی نمی‌خواهد:
 *
 *   ۱) **هستهٔ همراهِ برنامه** — همان `COMMUNITY_PRONUNCIATION` در بستهٔ `fa-tts`.
 *      با هر انتشار به‌روز می‌شود و برای همهٔ کاربران، بدون هیچ کاری، فعال است.
 *   ۲) **پروندهٔ زندهٔ سایت** — `pronunciation.json` کنار خودِ برنامه. مدیر سایت
 *      می‌تواند بدون انتشار نسخهٔ تازه، واژه‌های اصلاح‌شده را همان‌جا اضافه کند؛
 *      برنامه در آغاز کار می‌خواندش و در حافظه‌ی مرورگر نگه می‌دارد تا آفلاین هم
 *      بماند.
 *   ۳) **اصلاحِ خودِ کاربر** — الگوهای شخصی، که همیشه بر دو لایهٔ بالا مقدم‌اند.
 *
 * ترتیبِ اولویت (بالاتر = برنده): اصلاحِ کاربر ← پروندهٔ سایت ← هستهٔ همراهِ برنامه.
 */

import { COMMUNITY_PRONUNCIATION } from 'fa-tts';

export type Lexicon = Record<string, string>;

const CACHE_KEY = 'present-studio:community:v1';

/** نشانیِ پروندهٔ زنده؛ با `VITE_PRONUNCIATION_URL` هم قابل تنظیم است */
export function communityUrl(): string {
  const override = (import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_PRONUNCIATION_URL;
  if (override) return override;
  try {
    return new URL('pronunciation.json', document.baseURI).href;
  } catch {
    return 'pronunciation.json';
  }
}

/** ورودیِ پرونده را به الگو تبدیل می‌کند؛ هر دو قالب `{entries:{…}}` و `{word: form}` */
export function parseCommunity(raw: string): { entries: Lexicon; version: string } {
  const entries: Lexicon = {};
  let version = '';
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return { entries, version };
    const record = parsed as Record<string, unknown>;
    if (typeof record.version === 'string') version = record.version;
    const source =
      record.entries && typeof record.entries === 'object'
        ? (record.entries as Record<string, unknown>)
        : record;
    for (const [word, form] of Object.entries(source)) {
      if (typeof form !== 'string') continue;
      const key = word.trim();
      const value = form.trim();
      /** کلیدهای ویژه (`version`، `_note`) واژه نیستند */
      if (!key || !value || key.startsWith('_')) continue;
      if (key === 'version' || key === 'updatedAt') continue;
      entries[key] = value;
    }
  } catch {
    /* پروندهٔ خراب: هیچ‌چیز اضافه نمی‌شود */
  }
  return { entries, version };
}

/** آخرین نسخهٔ خوانده‌شده از سایت (در حافظه‌ی مرورگر می‌ماند) */
export function cachedCommunity(): Lexicon {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    return parseCommunity(raw).entries;
  } catch {
    return {};
  }
}

export function cachedCommunityVersion(): string {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return '';
    return parseCommunity(raw).version;
  } catch {
    return '';
  }
}

/**
 * فرهنگِ مؤثرِ مشترک: هستهٔ همراهِ برنامه + پروندهٔ زندهٔ سایت.
 * (اصلاحِ کاربر جدا و بالاتر از این‌ها اعمال می‌شود.)
 */
export function communityLexicon(): Lexicon {
  return { ...COMMUNITY_PRONUNCIATION, ...cachedCommunity() };
}

export function communitySize(): number {
  return Object.keys(communityLexicon()).length;
}

/** خواندنِ تازه‌ی پروندهٔ سایت و به‌روزرسانیِ حافظه */
export async function refreshCommunity(
  url = communityUrl(),
): Promise<{ ok: boolean; added: number; total: number; version: string; error?: string }> {
  const before = communityLexicon();
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      return {
        ok: false,
        added: 0,
        total: Object.keys(before).length,
        version: cachedCommunityVersion(),
        error: `پاسخ ${response.status}`,
      };
    }
    const raw = await response.text();
    const { entries, version } = parseCommunity(raw);
    if (!Object.keys(entries).length) {
      return {
        ok: false,
        added: 0,
        total: Object.keys(before).length,
        version,
        error: 'پرونده خالی بود',
      };
    }
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ version, entries }));
    } catch {
      /* حافظه پر است؛ همین نشست استفاده می‌شود */
    }
    const after = { ...COMMUNITY_PRONUNCIATION, ...entries };
    let added = 0;
    for (const [word, form] of Object.entries(after)) {
      if (before[word] !== form) added += 1;
    }
    return { ok: true, added, total: Object.keys(after).length, version };
  } catch (error) {
    return {
      ok: false,
      added: 0,
      total: Object.keys(before).length,
      version: cachedCommunityVersion(),
      error: error instanceof Error ? error.message : 'شبکه در دسترس نیست',
    };
  }
}

/** الگویی که کاربر می‌خواهد به فرهنگ مشترک برسد، به‌صورت خطِ آماده */
export function communityEntryLine(word: string, form: string): string {
  return `"${word}": "${form}"`;
}

/**
 * فرستادنِ یک اصلاح به فرهنگ مشترک.
 *
 * سایت می‌تواند یک نقطهٔ پایانیِ کوچک داشته باشد (`VITE_PRONUNCIATION_SUBMIT_URL`
 * — یک Cloudflare Worker یا هر POSTِ ساده) که همان `pronunciation.json` را
 * به‌روز می‌کند. اگر تنظیم نشده باشد، خطِ آماده در حافظهٔ کپی می‌نشیند تا
 * مدیرِ سایت با یک بار چسباندن، آن را برای همه فعال کند.
 */
export async function submitCommunityEntry(
  word: string,
  form: string,
): Promise<{ sent: boolean; message: string }> {
  const line = communityEntryLine(word, form);
  const endpoint = (import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_PRONUNCIATION_SUBMIT_URL;
  if (endpoint) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word, form }),
      });
      if (response.ok) {
        return { sent: true, message: 'به فرهنگ مشترک فرستاده شد؛ پس از تأیید برای همه فعال می‌شود.' };
      }
      return { sent: false, message: `سرورِ فرهنگ مشترک پاسخ ${response.status} داد؛ خطِ آماده کپی شد.` };
    } catch {
      /* شبکه نیست: کپی می‌کنیم */
    }
  }
  try {
    await navigator.clipboard.writeText(`${line},`);
  } catch {
    /* دسترسی به حافظهٔ کپی نیست */
  }
  return {
    sent: false,
    message: 'خطِ آماده کپی شد؛ همان را برای مدیر سایت بفرست تا به فرهنگ مشترک اضافه شود.',
  };
}
