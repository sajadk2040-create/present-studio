import type { SceneKind } from '../types';

/**
 * پیش‌نمایشِ شماتیکِ هر نوع صحنه (۲٫۰٫۵۸).
 *
 * خواستهٔ کاربر: «هرکدام از این صحنه‌ها را با پیش‌نمایش بتوانیم ببینیم قبل از
 * انتخابشان». این پیش‌نمایش عمداً **شماتیک** است (نه رندرِ کاملِ صحنه): سبک
 * است، به فونت/نقشه/شبکه وابسته نیست و در پنلِ باریک هم بدونِ هزینه می‌آید —
 * ولی چیدمانِ همان نوع (کجا عنوان، کجا کارت‌ها، کجا مسیر) را نشان می‌دهد.
 */
const FRAME = (
  <rect x="2" y="2" width="96" height="56" rx="7" className="thumb-frame" />
);

function pieces(kind: SceneKind) {
  switch (kind) {
    case 'map':
      return (
        <>
          <path d="M12 44c10-6 14-16 26-16s16 8 26 8 14-6 22-12" className="thumb-line" />
          <circle cx="12" cy="44" r="3.4" className="thumb-dot" />
          <circle cx="86" cy="24" r="3.4" className="thumb-dot is-accent" />
        </>
      );
    case 'focus':
      return (
        <>
          <path d="M10 46c12-4 16-14 28-14s18 6 28 4" className="thumb-line" />
          <circle cx="52" cy="28" r="13" className="thumb-ring" />
          <circle cx="52" cy="28" r="3" className="thumb-dot is-accent" />
        </>
      );
    case 'highlight':
      return (
        <>
          <rect x="10" y="12" width="52" height="5" rx="2.5" className="thumb-bar" />
          <rect x="10" y="22" width="70" height="5" rx="2.5" className="thumb-bar" />
          <rect x="10" y="32" width="46" height="7" rx="3.5" className="thumb-mark" />
          <rect x="10" y="44" width="60" height="4" rx="2" className="thumb-bar" />
        </>
      );
    case 'gallery':
      return (
        <>
          <rect x="10" y="14" width="26" height="32" rx="4" className="thumb-bar" />
          <rect x="40" y="14" width="26" height="32" rx="4" className="thumb-mark" />
          <rect x="70" y="14" width="20" height="32" rx="4" className="thumb-bar" />
        </>
      );
    case 'chart':
      return (
        <>
          <rect x="12" y="32" width="10" height="16" rx="2" className="thumb-bar" />
          <rect x="26" y="24" width="10" height="24" rx="2" className="thumb-mark" />
          <rect x="40" y="36" width="10" height="12" rx="2" className="thumb-bar" />
          <rect x="54" y="18" width="10" height="30" rx="2" className="thumb-bar" />
          <path d="M70 40 78 26l8 8" className="thumb-line" />
        </>
      );
    case 'table':
      return (
        <>
          {[14, 26, 38].map((y) => (
            <rect key={y} x="10" y={y} width="80" height="8" rx="2.5" className="thumb-bar" />
          ))}
          <path d="M34 12v36M58 12v36" className="thumb-line" />
        </>
      );
    case 'title':
      return (
        <>
          <rect x="18" y="20" width="64" height="9" rx="4.5" className="thumb-mark" />
          <rect x="28" y="34" width="44" height="5" rx="2.5" className="thumb-bar" />
        </>
      );
    case 'bullets':
      return (
        <>
          {[16, 26, 36, 46].map((y, index) => (
            <g key={y}>
              <circle cx="14" cy={y + 2} r="2.6" className={index === 0 ? 'thumb-dot is-accent' : 'thumb-dot'} />
              <rect x="22" y={y} width={index % 2 ? 58 : 68} height="5" rx="2.5" className="thumb-bar" />
            </g>
          ))}
        </>
      );
    case 'stats':
      return (
        <>
          {[10, 38, 66].map((x, index) => (
            <g key={x}>
              <rect x={x} y="16" width="24" height="28" rx="4" className={index === 1 ? 'thumb-mark' : 'thumb-bar'} />
              <rect x={x + 5} y="22" width="14" height="5" rx="2.5" className="thumb-line" />
              <rect x={x + 5} y="32" width="10" height="4" rx="2" className="thumb-line" />
            </g>
          ))}
        </>
      );
    case 'quote':
      return (
        <>
          <path d="M18 20h10v10a8 8 0 0 1-8 8v-5a3 3 0 0 0 3-3h-5z" className="thumb-mark" />
          <rect x="36" y="20" width="50" height="5" rx="2.5" className="thumb-bar" />
          <rect x="36" y="30" width="42" height="5" rx="2.5" className="thumb-bar" />
          <rect x="18" y="42" width="24" height="4" rx="2" className="thumb-line" />
        </>
      );
    case 'social':
      return (
        <>
          <rect x="12" y="10" width="76" height="40" rx="6" className="thumb-bar" />
          <circle cx="24" cy="22" r="5" className="thumb-dot is-accent" />
          <rect x="34" y="18" width="30" height="4" rx="2" className="thumb-line" />
          <rect x="34" y="26" width="44" height="4" rx="2" className="thumb-line" />
          <rect x="20" y="34" width="58" height="9" rx="3" className="thumb-mark" />
        </>
      );
    case 'trail':
      return (
        <>
          <path d="M10 38h80" className="thumb-line" />
          {[16, 34, 52, 70].map((x) => (
            <circle key={x} cx={x} cy="38" r="3.2" className="thumb-dot" />
          ))}
          <rect x="24" y="14" width="20" height="10" rx="3" className="thumb-mark" />
          <rect x="56" y="46" width="20" height="8" rx="3" className="thumb-bar" />
        </>
      );
    case 'report':
      return (
        <>
          {[16, 28, 40].map((y, index) => (
            <g key={y}>
              <rect x="12" y={y} width="7" height="7" rx="2" className={index === 2 ? 'thumb-bar' : 'thumb-mark'} />
              <rect x="24" y={y + 1} width={index === 0 ? 56 : 44} height="5" rx="2.5" className="thumb-bar" />
            </g>
          ))}
        </>
      );
    case 'newspaper':
      return (
        <>
          <rect x="10" y="10" width="80" height="9" rx="2" className="thumb-mark" />
          <path d="M10 24h80M42 24v32M74 24v32" className="thumb-line" />
          <rect x="14" y="30" width="22" height="4" rx="2" className="thumb-bar" />
          <rect x="14" y="38" width="22" height="4" rx="2" className="thumb-bar" />
          <rect x="14" y="46" width="16" height="4" rx="2" className="thumb-bar" />
          <rect x="48" y="30" width="20" height="12" rx="2" className="thumb-bar" />
        </>
      );
    case 'clip':
      return (
        <>
          <rect x="10" y="14" width="80" height="32" rx="4" className="thumb-bar" />
          <path d="M42 24v12l10-6z" className="thumb-mark" />
          <path d="M12 38h76" className="thumb-line" />
        </>
      );
    case 'spatial':
      return (
        <>
          <path d="M50 12 78 26v20L50 60 22 46V26z" className="thumb-line" />
          <path d="M22 26 50 40l28-14M50 40v20" className="thumb-line" />
          <circle cx="50" cy="40" r="3" className="thumb-dot is-accent" />
        </>
      );
    case 'org':
      return (
        <>
          <rect x="40" y="10" width="20" height="9" rx="2.5" className="thumb-mark" />
          <path d="M50 19v8M26 27h48M26 27v6M74 27v6" className="thumb-line" />
          <rect x="18" y="33" width="16" height="8" rx="2.5" className="thumb-bar" />
          <rect x="42" y="33" width="16" height="8" rx="2.5" className="thumb-bar" />
          <rect x="66" y="33" width="16" height="8" rx="2.5" className="thumb-bar" />
        </>
      );
    case 'board':
      return (
        <>
          <rect x="10" y="10" width="34" height="18" rx="4" className="thumb-mark" />
          <rect x="48" y="10" width="42" height="18" rx="4" className="thumb-bar" />
          <rect x="10" y="32" width="80" height="16" rx="4" className="thumb-bar" />
        </>
      );
    default:
      return (
        <>
          <rect x="18" y="20" width="64" height="8" rx="4" className="thumb-bar" />
          <rect x="30" y="34" width="40" height="5" rx="2.5" className="thumb-line" />
        </>
      );
  }
}

export function SceneKindThumb({ kind }: { kind: SceneKind }) {
  return (
    <svg
      className={`kind-thumb kind-${kind}`}
      viewBox="0 0 100 60"
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      {FRAME}
      {pieces(kind)}
    </svg>
  );
}
