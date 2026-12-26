---
name: persian-copy
description: "برای ویرایش ایمن متن فارسی UI، نریشن و زیرنویس Present Studio؛ حفظ واقعیت‌ها، منابع، کد، اعداد و نشانه‌گذاری RTL استفاده کن."
license: MIT
source: https://github.com/siawash1991/persian-agent-skills/tree/d287521d9d80ae874c878e8273a0e72790db0d4e/skills/persian-unslop
---

# Persian copy — Present Studio

این فایل راهنمای محلی و اقتباس‌شده از `persian-unslop` است. برای طبیعی‌تر کردن متن فارسی به کار می‌رود؛ fact-checking، ترجمه یا تولید اطلاعات تازه نیست. هیچ اسکریپت بالادستی اجرا نمی‌شود.

## دامنه و freeze

برای UI copy، narration، subtitles و documentation فارسی استفاده کن. قبل از ویرایش این spans را حفظ کن:

- code، inline code، JSON/YAML/XML، command، path، log و stack trace؛
- URL، citation، quote، نام، brand، version، عدد، تاریخ، درصد، currency و unit؛
- `dir="rtl"`، `dir="ltr"`، `lang="fa"`، bidi marks و HTML attributes؛
- UI labelهای دقیق، identifiers، source/alias کارت‌ها و کلیدهای override.

مگر کاربر صریح اجازه دهد، text حقوقی/قراردادی، دوز پزشکی، متن مذهبی، quote و code را rewrite نکن؛ فقط flag کن.

## Editing contract

1. فقط filler، cliché، translated-English syntax و wording مبهم را اصلاح کن.
2. facts، ادعاها، میزان certainty، caveatها، citation و رابطه‌ی علت/معلول را دقیق حفظ کن.
3. digit فارسی/لاتین، Latin tokens و ساختار Markdown/HTML را جابه‌جا یا ترجمه نکن.
4. نیم‌فاصله‌ی واقعی `U+200C` و punctuation فارسی را بررسی کن؛ فاصله‌ی دوگانه را بدون تغییر معنا حذف کن.
5. اگر بهبود به اطلاعات تازه یا تغییر protected span نیاز دارد، توقف کن و دلیل را کوتاه بگو.

## Check and output

قبل از تحویل، protected tokens، اعداد، منابع، quoteها، code و RTL markup را با ورودی مقایسه کن. برای narration/subtitle، `npm run persian:check` و در صورت نیاز `lex:check` و تست‌های مرتبط را اجرا کن و فقط نتیجه‌ی واقعی را گزارش کن؛ هرگز نتیجه‌ی اجرا‌نشده را pass اعلام نکن.

فقط متن نهایی مجاز و حداکثر سه خط درباره‌ی تغییرات مهم را بده. اگر تغییری لازم نیست، «بدون تغییر لازم» بگو.
