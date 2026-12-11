import { useMemo, useRef, useState } from 'react';
import type { MediaItem, OrgNode, OrgSceneData } from '../types';
import { Field, Select, Segmented, Slider, TextInput, Toggle } from './primitives';
import { toFa } from '../lib/timeline';
import { makeOrgNode, normalizeOrg, orgBoxes, orgDepths } from '../lib/org';

/**
 * ویرایشگر چارت سازمانی (از ۱٫۸۱٫۰).
 *
 * پیش‌نمایش همان بوم خروجی است (۱۶:۹ با همان مختصات نرمال). خانه‌ها را می‌شود
 * با موس کشید، از گوشه اندازه‌شان را عوض کرد و با کلیک انتخاب کرد؛ فیلدهای
 * متنی همان خانه‌ی انتخاب‌شده پایین می‌آید تا پنل شلوغ نشود.
 */
export function OrgEditor({
  data,
  media,
  onChange,
}: {
  data: OrgSceneData;
  media: MediaItem[];
  onChange: (next: OrgSceneData) => void;
}) {
  const org = normalizeOrg(data);
  const [selectedId, setSelectedId] = useState<string | null>(org.nodes[0]?.id ?? null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    rect: { x: number; y: number; w: number; h: number };
    nodes: OrgNode[];
  } | null>(null);

  const boxes = useMemo(() => orgBoxes(org), [org]);
  const boxById = useMemo(() => new Map(boxes.map((box) => [box.node.id, box])), [boxes]);
  const depths = useMemo(() => orgDepths(org.nodes), [org]);
  const selected = org.nodes.find((node) => node.id === selectedId) ?? null;

  const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

  const commit = (nodes: OrgNode[], extra: Partial<OrgSceneData> = {}) => {
    onChange({ ...org, nodes, ...extra });
  };

  const startDrag = (
    event: React.PointerEvent,
    node: OrgNode,
    mode: 'move' | 'resize',
  ) => {
    const container = canvasRef.current;
    if (!container) return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedId(node.id);
    const box = boxById.get(node.id);
    if (!box) return;
    const bounds = container.getBoundingClientRect();
    // اولین کشیدن، چیدمان خودکار را به مختصات دستی تبدیل می‌کند
    const seed: OrgNode[] = org.nodes.map((entry) => {
      const computed = boxById.get(entry.id);
      return {
        ...entry,
        x: computed ? computed.x : entry.x ?? 0,
        y: computed ? computed.y : entry.y ?? 0,
        w: computed ? computed.w : entry.w ?? org.boxW,
        h: computed ? computed.h : entry.h ?? org.boxH,
      };
    });
    if (!org.manual) commit(seed, { manual: true });
    dragRef.current = {
      id: node.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      rect: { x: box.x, y: box.y, w: box.w, h: box.h },
      nodes: seed,
    };
    (event.target as Element).setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const drag = dragRef.current;
    const container = canvasRef.current;
    if (!drag || !container) return;
    const bounds = container.getBoundingClientRect();
    const dx = (event.clientX - drag.startX) / Math.max(1, bounds.width);
    const dy = (event.clientY - drag.startY) / Math.max(1, bounds.height);
    const nextRect =
      drag.mode === 'move'
        ? {
            x: clamp(drag.rect.x + dx, 0, 1 - drag.rect.w),
            y: clamp(drag.rect.y + dy, 0, 1 - drag.rect.h),
            w: drag.rect.w,
            h: drag.rect.h,
          }
        : {
            x: drag.rect.x,
            y: drag.rect.y,
            w: clamp(drag.rect.w + dx, 0.1, 1 - drag.rect.x),
            h: clamp(drag.rect.h + dy, 0.12, 1 - drag.rect.y),
          };
    const nodes = drag.nodes.map((node) =>
      node.id === drag.id ? { ...node, ...nextRect } : node,
    );
    dragRef.current = { ...drag, nodes };
    commit(nodes, { manual: true });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const updateNode = (id: string, patch: Partial<OrgNode>) => {
    commit(org.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)));
  };

  const addNode = () => {
    const parentId = selected?.id ?? org.nodes[0]?.id ?? null;
    const node = makeOrgNode('خانه‌ی تازه', parentId);
    commit([...org.nodes, node]);
    setSelectedId(node.id);
  };

  const removeNode = () => {
    if (!selected) return;
    const nodes = org.nodes
      .filter((node) => node.id !== selected.id)
      .map((node) => (node.parentId === selected.id ? { ...node, parentId: selected.parentId } : node));
    commit(nodes);
    setSelectedId(nodes[0]?.id ?? null);
  };

  return (
    <>
      <div
        className="org-canvas"
        ref={canvasRef}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerDown={() => setSelectedId(null)}
      >
        {boxes.map((box) => {
          const item = box.node.mediaId ? media.find((m) => m.id === box.node.mediaId) : null;
          return (
            <div
              key={box.node.id}
              className={`org-card${selected?.id === box.node.id ? ' is-active' : ''}${org.manual ? ' is-draggable' : ''}`}
              style={{
                left: `${box.x * 100}%`,
                top: `${box.y * 100}%`,
                width: `${box.w * 100}%`,
                height: `${box.h * 100}%`,
              }}
              onPointerDown={(event) => startDrag(event, box.node, 'move')}
              role="button"
              tabIndex={0}
              aria-label={box.node.title || 'خانه‌ی چارت'}
            >
              <span className="org-card-body">
                {item ? <img src={item.src} alt={item.name} /> : null}
                <span className="org-card-text">
                  <strong>{box.node.title || 'بدون عنوان'}</strong>
                  {box.node.detail ? <em>{box.node.detail}</em> : null}
                </span>
              </span>
              <span
                className="org-resize"
                onPointerDown={(event) => startDrag(event, box.node, 'resize')}
                aria-hidden="true"
              />
            </div>
          );
        })}
      </div>
      <p className="field-hint">
        خانه را بکشید تا جابه‌جا شود، از گوشه‌ی پایین-چپ اندازه‌اش را عوض کنید. با کلیک،
        فیلدهای همان خانه پایین می‌آید.
      </p>

      <div className="org-actions">
        <button type="button" className="ghost-button" onClick={addNode} disabled={org.nodes.length >= 14}>
          افزودن خانه
        </button>
        <button type="button" className="ghost-button" onClick={removeNode} disabled={!selected}>
          حذف خانه
        </button>
        <Toggle
          label="جایگاه دستی"
          checked={org.manual}
          onChange={(manual) => {
            if (!manual) {
              onChange({ ...org, manual: false });
              return;
            }
            const seed = org.nodes.map((node) => {
              const box = boxById.get(node.id);
              return {
                ...node,
                x: box ? box.x : node.x ?? 0,
                y: box ? box.y : node.y ?? 0,
                w: box ? box.w : node.w ?? org.boxW,
                h: box ? box.h : node.h ?? org.boxH,
              };
            });
            onChange({ ...org, manual: true, nodes: seed });
          }}
        />
      </div>

      {selected ? (
        <div className="org-inspector">
          <span className="field-label">
            خانه‌ی انتخاب‌شده
            <span className="field-hint">نسل {toFa((depths.get(selected.id) ?? 0) + 1)}</span>
          </span>
          <TextInput
            value={selected.title}
            placeholder="عنوان خانه"
            onChange={(event) => updateNode(selected.id, { title: event.target.value })}
          />
          <TextInput
            value={selected.detail}
            placeholder="توضیح کوتاه (اختیاری)"
            onChange={(event) => updateNode(selected.id, { detail: event.target.value })}
          />
          <Select
            value={selected.mediaId ?? ''}
            onChange={(event) =>
              updateNode(selected.id, { mediaId: event.target.value || null })
            }
          >
            <option value="">— بدون تصویر —</option>
            {media.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
          <Select
            value={selected.parentId ?? ''}
            onChange={(event) =>
              updateNode(selected.id, { parentId: event.target.value || null })
            }
          >
            <option value="">— ریشه‌ی چارت —</option>
            {org.nodes
              .filter((node) => node.id !== selected.id)
              .map((node) => (
                <option key={node.id} value={node.id}>
                  زیرِ {node.title || 'بدون عنوان'}
                </option>
              ))}
          </Select>
        </div>
      ) : (
        <p className="field-hint">هیچ خانه‌ای انتخاب نشده؛ برای ویرایش متن روی یک خانه کلیک کنید.</p>
      )}

      <Field label="جهت چارت" hint="عمودی: نسل‌ها از بالا به پایین؛ افقی: از راست به چپ">
        <Segmented
          options={[
            { value: 'vertical', label: 'عمودی' },
            { value: 'horizontal', label: 'افقی' },
          ]}
          value={org.direction}
          onChange={(direction) => onChange({ ...org, direction })}
        />
      </Field>
      <Slider
        label="ورود هر ردیف (ثانیه)"
        value={org.beat}
        min={0.5}
        max={4}
        step={0.1}
        format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
        onChange={(beat) => onChange({ ...org, beat })}
        hint="به نزدیک‌ترین ضرب شبکه‌ی تایم‌لاین گرد می‌شود"
      />
      <Slider
        label="عرض کارت"
        value={org.boxW}
        min={0.12}
        max={0.4}
        step={0.01}
        format={(value) => `${toFa(Math.round(value * 100))}٪`}
        onChange={(boxW) => onChange({ ...org, boxW })}
      />
      <Slider
        label="ارتفاع کارت"
        value={org.boxH}
        min={0.16}
        max={0.5}
        step={0.01}
        format={(value) => `${toFa(Math.round(value * 100))}٪`}
        onChange={(boxH) => onChange({ ...org, boxH })}
      />
      <Field label="خطوط اتصال">
        <Toggle label="نمایش" checked={org.links} onChange={(links) => onChange({ ...org, links })} />
      </Field>
      <Field label="انیمیشن خروج" hint="در پایان صحنه، ردیف‌ها برعکس محو می‌شوند">
        <Toggle label="فعال" checked={org.exit} onChange={(exit) => onChange({ ...org, exit })} />
      </Field>
    </>
  );
}
