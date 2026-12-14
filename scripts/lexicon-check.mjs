/**
 * آزمونِ «الگوهای تلفظ» (۲٫۱٫۱۸).
 *
 * چیزی كه کاربر گزارش كرد:
 *   «با زدن دکمهٔ اعراب‌گذاری خودکار، كلمات به واژگان تلفظ اضافه می‌شوند به همان
 *    اشتباه اولیه، و پس از اصلاح من هم دیگر آن واژگان تغییر نمی‌كنند.»
 *
 * این آزمون همان سه قاعده را می‌سنجد:
 *   ۱) خروجیِ اعراب‌گذاری خودکار هیچ الگویی نمی‌سازد.
 *   ۲) اصلاحِ دستیِ کاربر الگو می‌سازد و بر شکلِ خودکارِ متن مقدم است.
 *   ۳) الگوهای خودکارِ مانده از نسخه‌های قبل، یک‌بار پاک می‌شوند؛ الگوی واقعی نه.
 *
 * اجرا: npm run lex:check
 */
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const dir = await mkdtemp(path.join(tmpdir(), 'lex-check-'));
const outfile = path.join(dir, 'lexicon.mjs');
const ttsOut = path.join(dir, 'fa-tts.mjs');
const communityOut = path.join(dir, 'community.mjs');

const cleanup = () => rm(dir, { recursive: true, force: true });

let tts;
let lex;
let shared;
try {
  await build({
    entryPoints: [path.join(root, 'packages/fa-tts/src/index.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: ttsOut,
    external: ['@diffusionstudio/vits-web', 'onnxruntime-web'],
    logLevel: 'error',
  });
  await build({
    entryPoints: [path.join(root, 'src/lib/lexicon.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile,
    alias: { 'fa-tts': path.join(root, 'packages/fa-tts/src/index.ts') },
    external: ['@diffusionstudio/vits-web', 'onnxruntime-web'],
    logLevel: 'error',
  });
  tts = await import(pathToFileURL(ttsOut).href);
  /** حافظه‌ی مرورگر در Node شبیه‌سازی می‌شود (الگوها همان‌جا ذخیره می‌شوند) */
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
    key: (index) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  };
  lex = await import(pathToFileURL(outfile).href);
  await build({
    entryPoints: [path.join(root, 'src/lib/communityLexicon.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: communityOut,
    alias: { 'fa-tts': path.join(root, 'packages/fa-tts/src/index.ts') },
    external: ['@diffusionstudio/vits-web', 'onnxruntime-web'],
    logLevel: 'error',
  });
  shared = await import(pathToFileURL(communityOut).href);
} finally {
  await cleanup();
}

let failed = 0;
const report = (ok, line) => {
  if (!ok) failed += 1;
  console.log(`${ok ? '✓' : '✗'} ${line}`);
};

const options = { ezafe: true, sukun: true };
const sentence = 'مسیر تهران به مشهد، پرترددترین کریدور شرق کشور است.';
/** همان متنی که دکمهٔ «اعراب‌گذاری خودکار» داخل کادر می‌نویسد */
const auto = tts.diacritize(sentence, { ezafe: true, sukun: true });

/** ۱) خروجیِ کاملِ خودکار، الگو نمی‌سازد */
const fromAuto = lex.extractPatterns(auto, options);
report(
  Object.keys(fromAuto).length === 0,
  Object.keys(fromAuto).length
    ? `الگوی خودکار ساخته شد: ${JSON.stringify(fromAuto)}`
    : 'خروجیِ اعراب‌گذاری خودکار الگو نمی‌سازد',
);

/** ۲) یک اصلاحِ دستی، دقیقاً همان واژه را الگو می‌کند */
const corrected = auto.replace('مَشهَد', 'مِشهِد');
const fromFix = lex.extractPatterns(corrected, options);
report(
  fromFix['مشهد'] === 'مِشهِد' && Object.keys(fromFix).length === 1,
  Object.keys(fromFix).length === 1 && fromFix['مشهد'] === 'مِشهِد'
    ? 'اصلاحِ دستی الگو شد: مشهد = مِشهِد'
    : `الگوی اصلاح‌شده درست نیست: ${JSON.stringify(fromFix)}`,
);

/** ۳) الگوی خودکارِ قدیمی پاک می‌شود، الگوی کاربر می‌ماند */
const pruned = lex.pruneAutoPatterns(
  { مسیر: lex.autoPattern('مسیر', options), مشهد: 'مِشهِد' },
  options,
);
report(
  pruned.removed === 1 && pruned.lexicon['مسیر'] === undefined && pruned.lexicon['مشهد'] === 'مِشهِد',
  pruned.removed === 1
    ? 'الگوی خودکارِ قدیمی پاک شد و الگوی کاربر ماند'
    : `پاک‌سازی نادرست: ${JSON.stringify(pruned)}`,
);

/** ۴) مهاجرت یک‌باره: حافظه پاک می‌شود و بار دوم کاری نمی‌کند */
lex.saveGlobalLexicon({ مسیر: lex.autoPattern('مسیر', options), مشهد: 'مِشهِد' });
const first = lex.migrateLexiconOnce(options);
const second = lex.migrateLexiconOnce(options);
const after = lex.loadGlobalLexicon();
report(
  first.removed === 1 && second.removed === 0 && after['مسیر'] === undefined && after['مشهد'] === 'مِشهِد',
  `مهاجرت: ${first.removed} پاک‌شده، بار دوم ${second.removed}، مانده: ${Object.keys(after).join('، ') || 'هیچ'}`,
);

/** ۵) برون‌بری/درون‌بری: متن خطی و JSON هر دو خوانده می‌شوند */
const text = lex.lexiconToText({ مدیرعامل: 'مُدیرعامِل', پهلوی: 'پَهلوی' });
const parsedText = lex.parseLexiconText(text);
const parsedJson = lex.parseLexiconText(JSON.stringify({ مدیرعامل: 'مُدیرعامِل' }));
report(
  parsedText['مدیرعامل'] === 'مُدیرعامِل' &&
    parsedText['پهلوی'] === 'پَهلوی' &&
    parsedJson['مدیرعامل'] === 'مُدیرعامِل',
  'برون‌بری/درون‌بری هر دو قالب را می‌خواند',
);

/** ۶) ادغام: تازه برنده است و شمارش درست است */
const merged = lex.mergeLexicons({ مدیرعامل: 'مُدیرعامِل' }, { مدیرعامل: 'مُدیرِعامل', پهلوی: 'پَهلوی' });
report(
  merged.lexicon['مدیرعامل'] === 'مُدیرِعامل' && merged.added === 1 && merged.changed === 1,
  `ادغام: ${merged.added} تازه، ${merged.changed} اصلاح`,
);

/** ۷) الگوی کاربر بر شکلِ خودکارِ متن مقدم است، ولی اصلاحِ دستیِ متن نه */
const withPattern = tts.prepareForSpeech(auto, {
  lexicon: { مشهد: 'مِشهِد' },
  ezafeMode: 'smart',
  sukun: true,
});
report(
  withPattern.includes('مِشهِد'),
  withPattern.includes('مِشهِد')
    ? 'الگوی کاربر روی شکلِ خودکارِ متن نشست'
    : `الگوی کاربر اعمال نشد: ${withPattern}`,
);

/** اصلاحِ دستیِ داخلِ متن (که با خروجیِ خودکار فرق دارد) دست نمی‌خورد */
const manual = tts.prepareForSpeech('مِشهِد را ببین', {
  lexicon: { مشهد: 'مِشهِد' },
  ezafeMode: 'smart',
  sukun: true,
});
report(
  manual.includes('مِشهِد'),
  manual.includes('مِشهِد') ? 'اصلاحِ دستیِ داخلِ متن حفظ شد' : `اصلاحِ دستی گم شد: ${manual}`,
);

/** ۸) یادگیری از متن‌ها: الگوی تازه به حافظه می‌رود و دفعهٔ بعد هم می‌ماند */
lex.clearGlobalLexicon();
const learned = lex.learnPatterns([corrected], {}, options);
const stored = lex.loadGlobalLexicon();
report(
  learned.added === 1 && stored['مشهد'] === 'مِشهِد',
  learned.added === 1
    ? 'یادگیری در حافظه‌ی مرورگر ذخیره شد'
    : `یادگیری ناموفق: ${JSON.stringify(learned.lexicon)}`,
);

/** ۹) فرهنگ مشترک: قالبِ پرونده، اولویت و به‌روزرسانی */
const parsedCommunity = shared.parseCommunity(
  JSON.stringify({ _note: 'x', version: 'v1', entries: { کریدور: 'کُریدور' } }),
);
report(
  parsedCommunity.version === 'v1' &&
    parsedCommunity.entries['کریدور'] === 'کُریدور' &&
    Object.keys(parsedCommunity.entries).length === 1,
  Object.keys(parsedCommunity.entries).length === 1
    ? 'پروندهٔ فرهنگ مشترک درست خوانده شد (کلیدهای ویژه نادیده)'
    : `پرونده بد خوانده شد: ${JSON.stringify(parsedCommunity)}`,
);

const flat = shared.parseCommunity(JSON.stringify({ کریدور: 'کُریدور' }));
report(
  flat.entries['کریدور'] === 'کُریدور',
  flat.entries['کریدور'] === 'کُریدور' ? 'قالبِ سادهٔ «واژه: شکل» هم خوانده می‌شود' : 'قالب ساده خوانده نشد',
);

/** هستهٔ همراهِ برنامه همیشه هست و پروندهٔ سایت رویش می‌نشیند */
localStorage.setItem(
  'present-studio:community:v1',
  JSON.stringify({ version: 'v2', entries: { کریدور: 'کُریدور' } }),
);
const effective = shared.communityLexicon();
report(
  effective['کریدور'] === 'کُریدور' && effective['پرترددترین'] === 'پُر تَرَد دُد تَرینْ',
  effective['کریدور'] === 'کُریدور' && effective['پرترددترین']
    ? 'پروندهٔ سایت روی هستهٔ همراهِ برنامه می‌نشیند'
    : `ترکیبِ فرهنگ مشترک نادرست: ${JSON.stringify(effective)}`,
);

/** شکلِ فرهنگِ مشترک، «اصلاحِ کاربر» حساب نمی‌شود */
const sharedPatterns = lex.extractPatterns('کُریدور شرق', {
  ...options,
  shared: effective,
});
report(
  Object.keys(sharedPatterns).length === 0,
  Object.keys(sharedPatterns).length === 0
    ? 'شکل‌های فرهنگ مشترک الگوی شخصی نمی‌سازند'
    : `از فرهنگ مشترک الگو ساخته شد: ${JSON.stringify(sharedPatterns)}`,
);

/** ۱۳) پاک‌سازیِ الگوها از حرکت‌های پایانِ واژه (۲٫۱٫۲۱) */
const sanitized = lex.sanitizeLexicon({ تردد: 'تَرَدُدِ', مسیر: 'مَسیرْ', پهلوی: 'پَهلوی' });
report(
  sanitized.lexicon['تردد'] === 'تَرَدُد' &&
    sanitized.lexicon['مسیر'] === 'مَسیر' &&
    sanitized.lexicon['پهلوی'] === 'پَهلوی' &&
    sanitized.changed === 2,
  sanitized.changed === 2
    ? 'کسره/سکونِ پایانِ الگو پاک شد و اصلاحِ واقعی ماند'
    : `پاک‌سازی نادرست: ${JSON.stringify(sanitized)}`,
);

/** ۱۴) الگوی کهنهٔ خودِ برنامه در مهاجرت کنار می‌رود (۲٫۱٫۲۲) */
const legacyDropped = lex.dropLegacyShared(
  { پرترددترین: 'پُر تَر دُدِ تَرینْ', پهلو: 'پَهلوی' },
  { aggressive: true },
);
report(
  legacyDropped.lexicon['پرترددترین'] === undefined &&
    legacyDropped.lexicon['پهلو'] === 'پَهلوی' &&
    legacyDropped.removed === 1,
  legacyDropped.removed === 1
    ? 'الگوی کهنهٔ «پرترددترین» کنار رفت و الگوی واقعی ماند'
    : `پاک‌سازیِ کهنه نادرست: ${JSON.stringify(legacyDropped)}`,
);

/** ۱۵) شکل‌های هم‌حروف هم کهنه‌اند — با تشدید یا بی‌فاصله (۲٫۱٫۲۳) */
const variantsDropped = lex.dropLegacyShared({
  پرترددترین: 'پُرتَرَدُدترین',
  'پرتردد ترین': 'پُر تَرَدُّد تَرینْ',
  پهلو: 'پَهلوی',
});
report(
  variantsDropped.lexicon['پرترددترین'] === undefined &&
    variantsDropped.lexicon['پرتردد ترین'] === undefined &&
    variantsDropped.lexicon['پهلو'] === 'پَهلوی' &&
    variantsDropped.removed === 2,
  variantsDropped.removed === 2
    ? 'شکل‌های هم‌حروف (تشدید/بی‌فاصله) هم کنار رفتند'
    : `فیلترِ هم‌حروف ناقص است: ${JSON.stringify(variantsDropped)}`,
);

/** اصلاحِ واقعیِ کاربر (حروفِ متفاوت) هرگز قربانی نمی‌شود */
const realFixKept = lex.dropLegacyShared({ کریدور: 'کُریدورِ شَرقی', پرترددترین: 'پُر تَرَد دُد' });
report(
  realFixKept.lexicon['کریدور'] === 'کُریدورِ شَرقی',
  realFixKept.lexicon['کریدور'] === 'کُریدورِ شَرقی'
    ? 'اصلاحِ واقعیِ کاربر ماند'
    : `اصلاحِ کاربر پاک شد: ${JSON.stringify(realFixKept)}`,
);

/** ۱۶) حافظهٔ کهنهٔ پروندهٔ سایت روی هستهٔ تازه نمی‌نشیند (۲٫۱٫۲۳) */
localStorage.setItem(
  'present-studio:community:v1',
  JSON.stringify({
    version: '2026-12-08',
    entries: { پرترددترین: 'پُر تَر دُد تَرینْ', کریدور: 'کُریدور' },
  }),
);
const staleShared = shared.communityLexicon();
report(
  staleShared['پرترددترین'] === 'پُر تَرَد دُد تَرینْ',
  staleShared['پرترددترین'] === 'پُر تَرَد دُد تَرینْ'
    ? 'نسخهٔ کهنهٔ حافظه کنار رفت و شکلِ تازهٔ هسته ماند'
    : `حافظهٔ کهنه برنده شد: ${staleShared['پرترددترین']}`,
);

/** شکلِ کهنه از حافظه هم اعمال نمی‌شود، هرچند نسخه‌اش تازه باشد */
localStorage.setItem(
  'present-studio:community:v1',
  JSON.stringify({
    version: '2026-12-08.2',
    entries: { پرترددترین: 'پُر تَرَدُد تَرینْ' },
  }),
);
const legacyFromCache = shared.communityLexicon();
report(
  legacyFromCache['پرترددترین'] === 'پُر تَرَد دُد تَرینْ',
  legacyFromCache['پرترددترین'] === 'پُر تَرَد دُد تَرینْ'
    ? 'شکلِ کهنهٔ حافظه هرگز اعمال نمی‌شود'
    : `شکلِ کهنه از حافظه اعمال شد: ${legacyFromCache['پرترددترین']}`,
);

/** پروندهٔ تازه‌تر از هسته، حقِ خودش را دارد (مدیر سایت بدون انتشار نسخه) */
localStorage.setItem(
  'present-studio:community:v1',
  JSON.stringify({ version: '2027-01-01', entries: { پرترددترین: 'پُر تَرَد دُد تَرینْ' } }),
);
report(
  shared.communityLexicon()['پرترددترین'] === 'پُر تَرَد دُد تَرینْ',
  'پروندهٔ تازه‌تر از هسته همان‌طور اعمال می‌شود',
);

const total = 19;
console.log('');
console.log(failed ? `نتیجه: ${failed} انتظار برآورده نشد.` : `نتیجه: همه‌ی ${total} بررسی درست است.`);
process.exit(failed ? 1 : 0);
