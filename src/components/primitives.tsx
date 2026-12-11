import { forwardRef } from 'react';
import type {
  ChangeEvent,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import type { SceneKind } from '../types';
import {
  CameraIcon,
  ChartIcon,
  CheckListIcon,
  ListIcon,
  ShareIcon,
  MapIcon,
  QuoteIcon,
  SparkIcon,
  TableIcon,
  NewspaperIcon,
  PlayCircleIcon,
  CubeIcon,
  TargetIcon,
  TypeIcon,
} from './icons';

export function Field({
  label,
  hint,
  children,
  inline,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  inline?: boolean;
}) {
  return (
    <label className={`field${inline ? ' field-inline' : ''}`}>
      <span className="field-label">
        {label}
        {hint ? <span className="field-hint">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className ?? ''}`.trim()} />;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function TextArea(props, ref) {
    return (
      <textarea {...props} ref={ref} className={`textarea ${props.className ?? ''}`.trim()} />
    );
  },
);

export function Select({
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select {...props} className={`select ${props.className ?? ''}`.trim()}>
      {children}
    </select>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
}) {
  return (
    <div className="field">
      <div className="field-label">
        <span>{label}</span>
        <span className="field-value">{format ? format(value) : value}</span>
      </div>
      <input
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event: ChangeEvent<HTMLInputElement>) =>
          onChange(Number(event.target.value))
        }
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="toggle">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`switch${checked ? ' is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-dot" />
      </button>
      <span className="toggle-text">
        <span>{label}</span>
        {hint ? <span className="field-hint">{hint}</span> : null}
      </span>
    </label>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? 'is-active' : ''}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function KindIcon({ kind, size = 16 }: { kind: SceneKind; size?: number }) {
  switch (kind) {
    case 'map':
      return <MapIcon size={size} />;
    case 'bullets':
      return <ListIcon size={size} />;
    case 'stats':
      return <ChartIcon size={size} />;
    case 'chart':
      return <ChartIcon size={size} />;
    case 'focus':
      return <TargetIcon size={size} />;
    case 'highlight':
      return <SparkIcon size={size} />;
    case 'gallery':
      return <CameraIcon size={size} />;
    case 'quote':
      return <QuoteIcon size={size} />;
    case 'social':
      return <ShareIcon size={size} />;
    case 'trail':
      return <SparkIcon size={size} />;
    case 'report':
      return <CheckListIcon size={size} />;
    case 'table':
      return <TableIcon size={size} />;
    case 'newspaper':
      return <NewspaperIcon size={size} />;
    case 'clip':
      return <PlayCircleIcon size={size} />;
    case 'spatial':
      return <CubeIcon size={size} />;
    case 'org':
      return <ShareIcon size={size} />;
    case 'board':
      return <ChartIcon size={size} />;
    default:
      return <TypeIcon size={size} />;
  }
}

export const KIND_LABEL: Record<SceneKind, string> = {
  title: 'عنوان',
  map: 'نقشه',
  focus: 'زوم محله',
  highlight: 'هایلایت',
  gallery: 'آلبوم',
  chart: 'نمودار',
  bullets: 'فهرست',
  stats: 'شاخص',
  quote: 'نقل‌قول',
  social: 'سوشال',
  trail: 'لاین‌گرافی',
  report: 'کارها و تقویم',
  table: 'جدول',
  newspaper: 'روزنامه',
  clip: 'کلیپ با رونویس',
  spatial: 'سه‌بعدی',
  org: 'چارت سازمانی',
  board: 'داشبورد',
};

export function IconButton({
  label,
  children,
  onClick,
  disabled,
  variant = 'ghost',
  active,
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: 'ghost' | 'solid' | 'danger';
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={`icon-btn icon-btn-${variant}${active ? ' is-active' : ''}`}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
    >
      {children}
    </button>
  );
}
