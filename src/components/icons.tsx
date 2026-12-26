import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 18, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const PlayIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M7 4.5v15l13-7.5-13-7.5Z" fill="currentColor" stroke="none" />
  </Base>
);

export const StopIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" />
  </Base>
);

export const PauseIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" />
    <rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" />
  </Base>
);

/**
 * فلش «صحنه‌ی قبل» در رابط راست‌به‌چپ به سمت راست می‌رود (۱٫۹۳٫۰)؛ قبلاً
 * برعکس بود و کاربر جهت حرکت را اشتباه می‌خواند.
 */
export const PrevIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M6 5v14l10-7L6 5Z" fill="currentColor" stroke="none" />
    <path d="M18 5v14" />
  </Base>
);

export const NextIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M18 5v14L8 12l10-7Z" fill="currentColor" stroke="none" />
    <path d="M6 5v14" />
  </Base>
);

export const RestartIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
  </Base>
);

export const DownloadIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 3v12" />
    <path d="m7 11 5 5 5-5" />
    <path d="M5 20h14" />
  </Base>
);

export const HelpIcon = (props: IconProps) => (
  <Base {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.2a2.6 2.6 0 1 1 3.4 2.5c-.6.2-.9.7-.9 1.3v.5" />
    <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
  </Base>
);

export const ExpandIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M9 4H4v5" />
    <path d="M15 4h5v5" />
    <path d="M15 20h5v-5" />
    <path d="M9 20H4v-5" />
  </Base>
);

export const ContractIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 9h5V4" />
    <path d="M20 9h-5V4" />
    <path d="M20 15h-5v5" />
    <path d="M4 15h5v5" />
  </Base>
);

export const VolumeIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 10v4h3l4 3.5v-11L7 10H4Z" />
    <path d="M15.5 9a4 4 0 0 1 0 6" />
    <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
  </Base>
);

export const VolumeOffIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 10v4h3l4 3.5v-11L7 10H4Z" />
    <path d="m16 10 4 4" />
    <path d="m20 10-4 4" />
  </Base>
);

export const CaptionsIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M10 10.5a2 2 0 1 0 0 3" />
    <path d="M16.5 10.5a2 2 0 1 0 0 3" />
  </Base>
);

export const PlusIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </Base>
);

export const TrashIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 7h16" />
    <path d="M9 7V5h6v2" />
    <path d="M6 7l1 12h10l1-12" />
  </Base>
);

export const CopyIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M15 5H6a2 2 0 0 0-2 2v9" />
  </Base>
);

export const UndoIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M9 7 4 12l5 5" />
    <path d="M4 12h9a6 6 0 0 1 6 6v1" />
  </Base>
);

export const RedoIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="m15 7 5 5-5 5" />
    <path d="M20 12h-9a6 6 0 0 0-6 6v1" />
  </Base>
);

export const UpIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="m6 14 6-6 6 6" />
  </Base>
);

export const DownIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="m6 10 6 6 6-6" />
  </Base>
);

export const MapIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="m9 4 6 2 5-2v14l-5 2-6-2-5 2V6l5-2Z" />
    <path d="M9 4v14" />
    <path d="M15 6v14" />
  </Base>
);

export const TypeIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 6h16" />
    <path d="M12 6v12" />
    <path d="M8 18h8" />
  </Base>
);

export const ListIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M9 6h11" />
    <path d="M9 12h11" />
    <path d="M9 18h11" />
    <circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
  </Base>
);

export const ChartIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 20V4" />
    <path d="M4 20h16" />
    <path d="M8 16v-5" />
    <path d="M13 16V8" />
    <path d="M18 16v-8" />
  </Base>
);

export const QuoteIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M9 7c-2.5 0-4 2-4 4.5S6.2 16 8 16c0-3 .5-5 2.5-6.5" />
    <path d="M19 7c-2.5 0-4 2-4 4.5S16.2 16 18 16c0-3 .5-5 2.5-6.5" />
  </Base>
);

export const CheckIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="m5 13 4.5 4.5L19 7" />
  </Base>
);

export const CloseIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="m6 6 12 12" />
    <path d="m18 6-12 12" />
  </Base>
);

export const WarningIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 3 2.5 20h19L12 3Z" />
    <path d="M12 9v5" />
    <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
  </Base>
);

export const MicIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="9" y="3" width="6" height="10" rx="3" />
    <path d="M6 11a6 6 0 0 0 12 0" />
    <path d="M12 17v4" />
    <path d="M8 21h8" />
  </Base>
);

export const SparkIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 3v4" />
    <path d="M12 17v4" />
    <path d="M3 12h4" />
    <path d="M17 12h4" />
    <path d="m6 6 2.5 2.5" />
    <path d="m15.5 15.5 2.5 2.5" />
    <path d="m18 6-2.5 2.5" />
    <path d="m8.5 15.5-2.5 2.5" />
  </Base>
);

export const SaveIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 5a1 1 0 0 1 1-1h11l4 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5Z" />
    <path d="M8 4v5h7V4" />
    <rect x="8" y="13" width="8" height="7" rx="1" />
  </Base>
);

export const CameraIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 8h3l2-2h6l2 2h3v11H4V8Z" />
    <circle cx="12" cy="13" r="3.5" />
  </Base>
);

export const FileIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M6 3h8l4 4v14H6V3Z" />
    <path d="M14 3v5h5" />
  </Base>
);

export const RefreshIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M20 11a8 8 0 1 0-2.3 6.4" />
    <path d="M20 4v7h-7" />
  </Base>
);

export const SwapIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M7 4 4 7l3 3" />
    <path d="M4 7h12a4 4 0 0 1 4 4" />
    <path d="m17 20 3-3-3-3" />
    <path d="M20 17H8a4 4 0 0 1-4-4" />
  </Base>
);

export const TargetIcon = (props: IconProps) => (
  <Base {...props}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="3.4" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </Base>
);

export const TableIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
    <path d="M3 9.5h18M3 14.5h18M9.5 9.5v10" />
  </Base>
);

export const CubeIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 3.2 20 7.6v8.8L12 20.8 4 16.4V7.6z" />
    <path d="M4 7.6 12 12l8-4.4M12 12v8.8" />
  </Base>
);

export const PlayCircleIcon = (props: IconProps) => (
  <Base {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M10.2 8.6 15.6 12l-5.4 3.4z" />
  </Base>
);

export const NewspaperIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M6.5 8h11M6.5 11.5h5M6.5 15h5M14 11.5h3.5M14 15h3.5" />
  </Base>
);

export const CoverIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M3 15.5 8 11l4 3.5L15.5 11 21 15.5" />
    <circle cx="9" cy="8.5" r="1.3" />
  </Base>
);

export const MetronomeIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M9 3h6l4 18H5L9 3Z" />
    <path d="M12 17 17 7" />
  </Base>
);

export const PaletteIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 3a9 9 0 1 0 0 18 2 2 0 0 0 2-2 2 2 0 0 1 2-2h1.5A3.5 3.5 0 0 0 21 13.5C21 7.7 16.97 3 12 3Z" />
    <circle cx="8" cy="9.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="16" cy="9.5" r="1" fill="currentColor" stroke="none" />
  </Base>
);

export const CropIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M6 2v14a2 2 0 0 0 2 2h14" />
    <path d="M2 6h14a2 2 0 0 1 2 2v14" />
  </Base>
);

export const MoveIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 3v18M3 12h18" />
    <path d="m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />
  </Base>
);

export const CalendarIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="3.5" y="5" width="17" height="16" rx="3" />
    <path d="M3.5 10h17" />
    <path d="M8 3v4M16 3v4" />
    <path d="M7.5 14h3M13.5 14h3M7.5 17.5h3" />
  </Base>
);

export const CheckListIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="m3.5 7 2 2 3.5-3.5" />
    <path d="m3.5 15.5 2 2L9 14" />
    <path d="M12.5 7.5H21M12.5 16H21" />
  </Base>
);

export const MinusIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M6 12h12" />
  </Base>
);

export const ShareIcon = (props: IconProps) => (
  <Base {...props}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="M8.6 10.6 15.4 6.9M8.6 13.4l6.8 3.7" />
  </Base>
);

export const HeartIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9Z" />
  </Base>
);

export const CommentIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M20 12a7 7 0 0 1-7 7H8l-4 3v-6.4A7 7 0 0 1 11 5h2a7 7 0 0 1 7 7Z" />
  </Base>
);

export const VerifiedIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="m12 3 2.4 1.8 3-.2 1 2.8 2.4 1.7-1 2.8 1 2.8-2.4 1.7-1 2.8-3-.2L12 21l-2.4-1.8-3 .2-1-2.8L3.2 15l1-2.8-1-2.8L5.6 7.6l1-2.8 3 .2Z" />
    <path d="m9 12 2 2 4-4" />
  </Base>
);

export const ImageIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="3" y="4.5" width="18" height="15" rx="3" />
    <circle cx="8.6" cy="10" r="1.6" />
    <path d="m4 17 5-4.6 4 3.4 3-2.6 4 3.8" />
  </Base>
);

/** قفل لایه — بدنه‌ی قفل با یک قوس بالا (۱٫۸۸٫۰) */
export const LockIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.6" />
    <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
  </Base>
);

/** قفل باز — برای حالت «قفل نیست» */
export const UnlockIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.6" />
    <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.4-1.2" />
  </Base>
);

/** آیکونِ «پنلِ تنظیمات» (۲٫۰٫۵۸): نمایش/پنهان‌کردنِ ستونِ کنارِ برنامه */
export const PanelIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="3.2" y="4.5" width="17.6" height="15" rx="3" />
    <path d="M15.4 4.5v15" />
    <path d="M6.4 9.2h5.4M6.4 12.4h5.4M6.4 15.6h3.4" />
  </Base>
);
