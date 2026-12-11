import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { CITY_MAP, searchCities } from '../data/cities';
import { faNumber } from '../lib/timeline';

interface CityPickerProps {
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
}

interface MenuBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

const MENU_HEIGHT = 300;
const MENU_MIN_WIDTH = 250;
/**
 * شهری که فهرست با آن باز می‌شود (از ۱٫۹۲٫۰): شیراز، چون بیشترین کاربرد را
 * دارد؛ با Enter هم همان انتخاب می‌شود و کاربر لازم نیست اول تایپ کند.
 */
const DEFAULT_FOCUS_CITY = 'shiraz';

const Chevron = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const Search = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
);

/**
 * انتخابگر شهر با جست‌وجوی فارسی (نام، استان یا شناسه‌ی انگلیسی).
 * فهرست در یک لایه‌ی شناور روی بدنه‌ی صفحه رسم می‌شود تا داخل پنل اسکرول‌شونده بریده نشود.
 */
export function CityPicker({ value, onChange, placeholder = 'انتخاب شهر' }: CityPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [box, setBox] = useState<MenuBox | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const city = CITY_MAP[value];
  const results = useMemo(() => searchCities(query, 60), [query]);

  const placement = () => {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    const width = Math.max(MENU_MIN_WIDTH, rect.width);
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.right - width));
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < MENU_HEIGHT + 16 && rect.top > spaceBelow;
    const height = Math.min(MENU_HEIGHT, openUp ? rect.top - 16 : spaceBelow - 16);
    return {
      top: openUp ? Math.max(8, rect.top - Math.min(MENU_HEIGHT, height) - 6) : rect.bottom + 6,
      left,
      width,
      height: Math.max(180, height),
    } satisfies MenuBox;
  };

  const openMenu = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const placed = placement();
    if (!placed) return;
    setBox(placed);
    // فوکوس پیش‌فرض روی شیراز تا با Enter مستقیم انتخاب شود
    const shirazIndex = searchCities('', 60).findIndex((item) => item.id === DEFAULT_FOCUS_CITY);
    setCursor(shirazIndex >= 0 ? shirazIndex : 0);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const close = () => setOpen(false);
    /**
     * اشکال ۱٫۹۱٫۰: بستن با هر اسکرول (حتی اسکرول خود فهرست یا اسکرولِ
     * خودکار فوکوس) باعث می‌شد فهرست همان لحظه بسته شود و انتخاب یا تایپ
     * ممکن نباشد. حالا فقط جای فهرست با اسکرول به‌روز می‌شود و خودش بسته
     * نمی‌شود.
     */
    let frame = 0;
    const follow = (event: Event) => {
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) {
        return;
      }
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const placed = placement();
        if (placed) setBox(placed);
      });
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', follow, true);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', follow, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setCursor(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const option = listRef.current?.children[cursor] as HTMLElement | undefined;
    option?.scrollIntoView?.({ block: 'nearest' });
  }, [cursor, open, results]);

  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!results.length) return;
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      setCursor((current) => (current + delta + results.length) % results.length);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const picked = results[cursor] ?? results[0];
      if (picked) choose(picked.id);
    }
  };

  const menu =
    open && box
      ? createPortal(
          <div
            className="city-menu city-menu-floating"
            ref={menuRef}
            style={{
              top: box.top,
              left: box.left,
              width: box.width,
              height: box.height,
            }}
          >
            <div className="city-search">
              <span className="city-search-icon">
                <Search />
              </span>
              <input
                autoFocus
                value={query}
                placeholder="جست‌وجوی شهر… (مثلاً شیراز)"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCursor(0);
                }}
                onKeyDown={onKeyDown}
              />
            </div>
            <ul className="city-list" role="listbox" ref={listRef}>
              {results.length === 0 ? (
                <li className="city-empty">شهری با این نام پیدا نشد</li>
              ) : (
                results.map((item, index) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={item.id === value}
                      className={`city-option${item.id === value ? ' is-selected' : ''}${
                        index === cursor ? ' is-cursor' : ''
                      }`}
                      onMouseEnter={() => setCursor(index)}
                      onClick={() => choose(item.id)}
                    >
                      <span className="city-option-name">{item.name}</span>
                      <span className="city-option-province">{item.province}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
            <div className="city-menu-foot">
              {faNumber(results.length)} شهر از {faNumber(Object.keys(CITY_MAP).length)} شهر ایران
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={`city-picker${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="city-trigger"
        ref={triggerRef}
        onClick={() => (open ? setOpen(false) : openMenu())}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="city-trigger-text">
          <span className="city-trigger-name">{city?.name ?? placeholder}</span>
          {city ? <span className="city-trigger-province">{city.province}</span> : null}
        </span>
        <span className="city-trigger-chevron">
          <Chevron />
        </span>
      </button>
      {menu}
    </div>
  );
}
