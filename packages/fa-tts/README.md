# fa-tts — گفتار عصبی فارسی در مرورگر، بدون سرور

کتابخانه‌ی کوچک و مستقل برای خواندن متن فارسی با **صدای عصبی طبیعی**، تمام‌وقت داخل
مرورگر. نه سرور، نه پایتون، نه کلید API: مدل یک‌بار دانلود و در مرورگر (OPFS) ذخیره
می‌شود و از آن به بعد آفلاین هم کار می‌کند.

- مدل: [Piper](https://github.com/rhasspy/piper) (VITS) با صداهای فارسی `fa_IR-amir-medium` و `fa_IR-gyro-medium`
- اجرا: ONNX Runtime Web (WASM) — بدون GPU هم کار می‌کند
- پشتیبان: اگر مدل در دسترس نبود، از گفتار خود مرورگر (Web Speech API) استفاده می‌شود
- آماده‌سازی متن: رقم‌ها و درصدها به واژه («۳۷٪» → «سی و هفت درصد»)، یکدست‌سازی نویسه‌ها، شکستن جمله

## نصب

```bash
npm i fa-tts
```

یا مستقیم از GitHub (بدون انتشار در npm):

```bash
npm i github:sajadk2040-create/present-studio#workspace=packages/fa-tts
```

بدون باندلر (تگ ساده):

```html
<script src="./dist/fa-tts.umd.cjs"></script>
<script>
  const tts = FaTts.createFaTts();
  tts.speak('سلام، این یک آزمایش گفتار فارسی است.');
</script>
```

## استفاده

```ts
import { createFaTts } from 'fa-tts';

const tts = createFaTts({
  voiceId: 'fa_IR-amir-medium',       // یا fa_IR-gyro-medium
  onProgress: (p) => console.log(`${p.percent}%`), // پیشرفت دانلود مدل
  onWarning: (msg) => console.warn(msg),
});

// اختیاری: دانلود پیش‌دستانه‌ی مدل (حدود ۶۰ مگابایت، یک‌بار برای همیشه)
await tts.prepare();

// خواندن؛ اگر مدل آماده نبود، خودش تلاش می‌کند و در نهایت به گفتار مرورگر می‌افتد
await tts.speak('ظرفیت انتقال روزانه ۳۷ درصد افزایش یافت.');

// یا فایل صوتی بگیر (WAV)
const wav = await tts.synthesize('گزارش امروز آماده است.');
const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
```

### API

| متد | کار |
| --- | --- |
| `createFaTts(options)` | ساخت نمونه؛ `options` شامل `voiceId`، `allowDownload`، `numbersToWords`، `maxSentenceLength`، `onProgress`، `onWarning` |
| `tts.prepare()` | دانلود/بررسی مدل؛ `true` اگر آماده باشد |
| `tts.isModelStored()` | آیا مدل در همین مرورگر ذخیره شده است |
| `tts.synthesize(text)` | تبدیل جمله به WAV (`ArrayBuffer`) |
| `tts.speak(text, { rate, volume, preferModel })` | خواندن کامل متن (جمله‌به‌جمله) |
| `tts.stop()` | توقف خواندن |
| `tts.clearModel()` | حذف مدل ذخیره‌شده |
| `tts.engine` | `'piper' | 'webspeech' | 'none'` |

توابع کمکی: `normalizePersianText`، `splitSentences`، `numberToPersianWords`،
`storedVoices`، `supportsInBrowserModel`.

## پیش‌نیازهای مرورگر

- WebAssembly + Web Worker (همه‌ی مرورگرهای امروزی)
- برای کش مدل: Origin Private File System (کروم/اج جدید، سافاری ۱۷+). بدون آن هم کار
  می‌کند، فقط مدل هر بار دانلود می‌شود.
- فایل مدل و رانتایم wasm از CDN و Hugging Face بارگیری می‌شوند؛ فقط نخستین بار
  اینترنت لازم است.

## مجوز

MIT. مدل‌های Piper اثر Rhasspy Piper با مجوز MIT هستند؛ رانتایم از
[`@diffusionstudio/vits-web`](https://github.com/diffusionstudio/vits-web) می‌آید.
