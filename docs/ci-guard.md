# «سبز نشده، مرج نشود» — قدم‌های تنظیمِ دروازه روی گیت‌هاب

CI از ۲٫۴۲٫۰ روی هر push اجرا می‌شود (`ci / check`). ولی تا وقتی این بررسی
**required** نشود، گیت‌هاب اجازه می‌دهد شاخهٔ قرمز هم مرج شود. این تنظیم یک
کارِ یک‌بارهٔ صاحبِ مخزن است و از API ممکن نیست (توکنِ برنامه‌ها دسترسیِ
«Administration» ندارد)؛ پس چهار قدمِ زیر در رابطِ گیت‌هاب:

1. `Settings` مخزن → `Branches` (یا `Rules` → `Rulesets` در رابطِ تازه).
2. روی شاخهٔ `main` یک rule بساز: **Add branch protection rule** (نام:
   `ci-guard`). الگو: `main`.
3. تیکِ **Require status checks to pass before merging** را بزن و در جست‌وجو
   `check` را انتخاب کن (همان jobِ workflowِ `ci`). اگر خواستی
   «Require branches to be up to date» را هم روشن کن.
4. `Create` / `Save`. از این پس دکمهٔ سبزِ Merge تا وقتی `ci / check` سبز نشود
   غیرفعال می‌ماند.

## آیا تنظیم شد؟ (۲٫۴۵٫۰)

قدم‌های بالا را یک‌بار انجام دادی، ولی از کجا بدانی گرفته یا نه:

```bash
npm run ci:guard            # وضعیتِ کامل
npm run ci:guard -- --summary   # یک خط، مناسبِ لاگ
npm run ci:guard -- --strict    # خاموش = کدِ ۱، نادانسته = کدِ ۲
```

سه حالت: **روشن** (چکِ `check` اجباری است)، **خاموش** (محافظ هست ولی `check`
در فهرست نیست) و **نادانسته** (توکن دسترسیِ *Administration* ندارد). حالتِ سوم
در CI قدمی *اطلاعی* است و خطا حساب نمی‌شود؛ برای جوابِ قطعی با توکنِ خودت:

```bash
GH_TOKEN=$(gh auth token) npm run ci:guard
```

## اگر با دستور می‌خواهی (با توکنِ خودت، نه توکنِ برنامه)

```bash
gh api -X PUT repos/sajadk2040-create/present-studio/branches/main/protection \
  -H "Accept: application/vnd.github+json" \
  -f "required_status_checks[strict]=false" \
  -f "required_status_checks[contexts][]=check" \
  -f "enforce_admins=false" \
  -f "restrictions=" \
  -f "required_pull_request_reviews="
```

> `enforce_admins=false` یعنی خودت در موارد اضطراری می‌توانی رد شوی؛ اگر
> می‌خواهی حتی برای خودت هم اجباری باشد، `true` بگذار.

## چرا این کار لازم است؟

سه ایرادِ اخیر (کلیک روی عنصرِ اشتباه، نصفه‌روشن شدنِ پوسته، تمرینِ تیره) هر سه
از یک جنس بودند: چیزی که فقط با چشم دیده می‌شد. از ۲٫۴۰٫۰ آن‌ها آزمون دارند و
از ۲٫۴۲٫۰ روی گیت‌هاب هم اجرا می‌شوند؛ قدمِ آخر این است که نتیجه‌شان واقعاً
جلوی merge را بگیرد.

## اکشن‌ها هم‌نسخه بمانند (۲٫۴۳٫۱)

هر سه workflow (`ci`, `publish-fa-tts`, `bake-city-tiles`) از یک نسخهٔ اکشن
استفاده می‌کنند: `actions/checkout@v5` و `actions/setup-node@v5`. نسخهٔ ۴ روی
Node 20 اجرا می‌شد و گیت‌هاب آن را با هشدارِ *«Node.js 20 is deprecated»* روی
Node 24 بالا می‌آورد؛ نسخهٔ ۵ مستقیماً روی رانرِ تازه اجرا می‌شود و هشدار
تمام شده است.

از ۲٫۴۴٫۰ این قاعده خودکار سنجیده می‌شود؛ `npm run ci:lint` بخشی از
`npm run check` است و روی هر push در گیت‌هاب هم اجرا می‌شود:

```bash
npm run ci:lint
```

می‌سنجد: نسخهٔ قفل‌شده (`@v5` یا SHA، نه `@main`)، هم‌نسخگیِ همان اکشن میانِ
فایل‌ها، نبودِ اکشنِ منسوخ، یکسان‌بودنِ `node-version` و نه‌پایین‌تر بودنش از
`engines`، و وجودِ اکشنِ محلی. بازبینیِ دستیِ قدیمی هم بی‌ضرر است:

```bash
grep -rn "uses:" .github/workflows
```

اگر اکشنی را ارتقا دادی، همین کار را در هر سه فایل انجام بده؛ ناهم‌نسخگی
این‌جا همان اشتباهی است که در نسخهٔ ۲٫۴۲٫۰ باعثِ هشدارِ لاگ شد.
