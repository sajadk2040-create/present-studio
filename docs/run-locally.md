# اجرای محلی پریزنتیشن استودیو

اجرای برنامه روی رایانه‌ی خودتان سه مزیت دارد:

- نقشه‌ی خیابانی (کاشی‌های OpenStreetMap/CARTO/Esri) بدون محدودیت پیش‌نمایش ابری باز می‌شود.
- سرور نریشن Chatterbox روی همان دستگاه است و مرورگر جلوی اتصال `http://127.0.0.1` را نمی‌گیرد.
- پروژه‌ها و تصاویر در حافظه‌ی مرورگر خودتان می‌مانند.

---

## ۱) پیش‌نیازها

| مورد | نسخه | لینک |
| --- | --- | --- |
| Node.js | ۲۰٫۱۹ یا بالاتر (۲۲ هم خوب است) | <https://nodejs.org> |
| Python (فقط برای نریشن Chatterbox) | ۳٫۱۰ تا ۳٫۱۲ | <https://www.python.org> |
| Git | هر نسخه‌ای (اگر از ZIP استفاده می‌کنید لازم نیست) | <https://git-scm.com> |

نسخه‌ی نصب‌شده را چک کنید:

```bash
node -v
npm -v
```

## ۲) گرفتن کد

**با Git (پیشنهادی):**

```bash
git clone https://github.com/sajadk2040-create/present-studio.git
cd present-studio
git checkout arena/92e33578-present-studio
```

**یا بدون Git:** در صفحه‌ی مخزن، شاخه‌ی `arena/92e33578-present-studio` را انتخاب کنید،
دکمه‌ی سبز **Code → Download ZIP** را بزنید و فایل را از حالت فشرده خارج کنید.

## ۳) اجرا

### ویندوز

روی فایل `start-local.bat` دوبار کلیک کنید. (اگر وابستگی‌ها نصب نباشند، خودش
`npm install` را اجرا می‌کند.)

**یا دستی** در PowerShell / CMD داخل پوشه‌ی پروژه:

```bat
npm install
npm run dev
```

### macOS و لینوکس

```bash
chmod +x start-local.sh
./start-local.sh
```

**یا دستی:**

```bash
npm install
npm run dev
```

سپس در مرورگر باز کنید: **<http://localhost:5173>**

> بار اول `npm install` چند دقیقه طول می‌کشد و پوشه‌ی `node_modules` ساخته می‌شود.
> اجراهای بعدی فقط `npm run dev` است.

## ۴) نریشن فارسی طبیعی (اختیاری)

در یک ترمینال **دیگر** (ترمینال اول را نبندید):

```bash
cd tools/chatterbox
python -m venv .venv
source .venv/bin/activate        # ویندوز: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn server:app --host 127.0.0.1 --port 8765
```

یا از ریشه‌ی پروژه: `npm run tts` (بعد از نصب وابستگی‌های پایتون).

در برنامه: تب **نریشن** → منبع صدا: **سرور Chatterbox** → آدرس `http://127.0.0.1:8765`
→ **بررسی اتصال**. راهنمای کامل: [`../tools/chatterbox/README.md`](../tools/chatterbox/README.md)

## ۵) ساخت نسخه‌ی نهایی (اختیاری)

```bash
npm run build      # خروجی در پوشه‌ی dist
npm run preview    # نمایش خروجی روی http://localhost:4173
```

پوشه‌ی `dist` را می‌توانید روی هر هاست استاتیک (Nginx، GitHub Pages، Netlify …)
بگذارید؛ برنامه به‌جز کاشی‌های نقشه و مسیریابی OSRM، به سرویس دیگری نیاز ندارد.

---

## رفع اشکال

**«npm: command not found» یا خطای نسخه‌ی Node**
Node 20.19+ نصب کنید و ترمینال را ببندید و باز کنید (`node -v` را دوباره چک کنید).

**`npm install` گیر می‌کند یا خطای شبکه می‌دهد (اینترنت ایران)**
آینه‌ی npm را تنظیم کنید:

```bash
npm config set registry https://registry.npmmirror.com
npm install
```

**پورت ۵۱۷۳ اشغال است**
Vite خودش پورت بعدی را می‌گیرد؛ آدرسی که در خروجی ترمینال چاپ می‌شود را باز کنید.
یا صریح: `npm run dev -- --port 5200`

**صفحه سفید است**
`Ctrl+Shift+R` بزنید (کش قدیمی). اگر باز هم سفید بود، خروجی ترمینال `npm run dev` را
ببینید؛ معمولاً یعنی `npm install` کامل نشده است.

**نقشه‌ی خیابانی نمی‌آید**
در خودِ نقشه دکمه‌ی «آزمایش دسترسی» را بزنید:
- اگر «دسترسی برقرار است» آمد، با دکمه‌ی «منبع نقشه» منبع دیگری را امتحان کنید.
- اگر «درخواست مسدود شد» آمد، شبکه/فیلتر جلوی دامنه‌ی کاشی‌ها را گرفته؛ از VPN یا
  منبع دیگر استفاده کنید. تا آن موقع، «ورود دستی مختصات» (پیست لینک گوگل‌مپ یا عدد
  عرض/طول) همیشه کار می‌کند.

**سرور Chatterbox وصل نمی‌شود**
`http://127.0.0.1:8765/health` را در مرورگر باز کنید؛ اگر JSON نیامد، خروجی ترمینال
`uvicorn` را ببینید (اگر `ModuleNotFoundError` دارد، `pip install -r requirements.txt`
را کامل اجرا کنید).

**در ویندوز `start-local.bat` بلافاصله بسته می‌شود**
فایل را از داخل CMD اجرا کنید تا پیام خطا بماند: `start-local.bat`
