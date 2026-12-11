import { CloseIcon, MicIcon, MapIcon, SparkIcon } from './icons';

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-narrow"
        role="dialog"
        aria-modal="true"
        aria-label="راهنما"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>راهنمای سریع</h2>
            <p>میان‌بر‌ها و نکته‌های کاربردی</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon size={18} />
          </button>
        </header>
        <div className="modal-body help-body">
          <section>
            <h3>
              <MapIcon size={16} /> نقشه و مسیرها
            </h3>
            <ul>
              <li>
                دوربین و نشانگرِ مسیر هر دو از یک ساعتِ مشترک پیروی می‌کنند؛ برای
                همین جابه‌جایی نوار زمان یا افت فریم باعث پرش تصویر نمی‌شود.
              </li>
              <li>
                برای دیدن مسیر در صحنه‌ی نقشه، مبدأ و مقصد را در تب «صحنه» انتخاب
                کنید و انحنای مسیر را تنظیم کنید.
              </li>
              <li>شیوه‌ی سفر (جاده‌ای/ریلی/هوایی) روی زمان تقریبی اثر می‌گذارد.</li>
              <li>
                <b>نقشه‌ی آفلاین:</b> یک بار دکمه‌ی «ذخیره‌ی نقشه» را در نوار بالای
                برنامه بزنید (یا در پنجره‌ی نقشه «ذخیره‌ی نقشه برای آفلاین») تا
                کاشی‌ها در مرورگر بمانند و نقشه بدون اینترنت هم بیاید.
              </li>
            </ul>
          </section>
          <section>
            <h3>
              <MicIcon size={16} /> نریشن
            </h3>
            <ul>
              <li>
                متن هر صحنه در تب «صحنه» نوشته می‌شود؛ پخش خودکار آن را می‌خواند و
                زیرنویس هم‌زمان روی صحنه نمایش داده می‌شود.
              </li>
              <li>
                با «مدت خودکار» می‌توانید طول صحنه را بر اساس متن تنظیم کنید تا صدا
                و تصویر هماهنگ بمانند.
              </li>
              <li>
                اگر صدایی پخش نشود، مرورگر تا نخستین کلیک اجازه‌ی صدا نمی‌دهد؛
                یک بار روی «پخش» بزنید.
              </li>
            </ul>
          </section>
          <section>
            <h3>
              <SparkIcon size={16} /> میان‌برها
            </h3>
            <div className="shortcuts">
              <div>
                <kbd>Space</kbd>
                <span>پخش / توقف</span>
              </div>
              <div>
                <kbd>→</kbd> <kbd>←</kbd>
                <span>جابه‌جایی ۲ ثانیه</span>
              </div>
              <div>
                <kbd>Home</kbd>
                <span>ابتدا</span>
              </div>
              <div>
                <kbd>End</kbd>
                <span>انتها</span>
              </div>
              <div>
                <kbd>F</kbd>
                <span>تمام‌صفحه</span>
              </div>
              <div>
                <kbd>N</kbd>
                <span>روشن/خاموش نریشن</span>
              </div>
              <div>
                <kbd>P</kbd>
                <span>حالت تمرین</span>
              </div>
              <div>
                <kbd>Esc</kbd>
                <span>بستن پنجره</span>
              </div>
              <div>
                <kbd>Alt</kbd>+<kbd>۱..۹</kbd>
                <span>اعمال الگوی n اُم روی صحنه</span>
              </div>
              <div>
                <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>۱..۹</kbd>
                <span>همان الگو روی همه‌ی صحنه‌های هم‌نوع</span>
              </div>
            </div>
          </section>
          <section>
            <h3>
              <MicIcon size={16} /> حالت تمرین
            </h3>
            <p>
              دکمه‌ی «تمرین» (یا کلید <kbd>P</kbd>) پنل گوینده را باز می‌کند:
              شمارنده‌ی صحنه، زمان مانده‌ی صحنه و کل ارائه، یادداشت خودتان و
              صحنه‌ی بعد. با «صفحه‌ی دوم» پنل در پنجره‌ی جدا باز می‌شود تا روی
              نمایشگر دوم ببرید؛ یادداشت‌ها در فایل پروژه ذخیره می‌شوند و در
              خروجی ویدیو نمی‌آیند.
            </p>
          </section>
          <section>
            <h3>خروجی</h3>
            <p>
              خروجی ویدیو از بوم ۱۶:۹ با کیفیت تا 2K ساخته می‌شود. به دلیل محدودیت
              مرورگرها صدای گفتار در ویدیو ضبط نمی‌شود؛ فایل SRT برای صداگذاری در
              نرم‌افزارهای تدوین در دسترس است.
            </p>
          </section>
          <p className="credits">
            داده‌ی مرز استان‌ها: Natural Earth (مالکیت عمومی). فونت: وزیرمتن.
          </p>
        </div>
      </div>
    </div>
  );
}
