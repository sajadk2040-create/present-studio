#!/usr/bin/env node
/** Pure checks for element package schemas, overrides and validation. */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'element-packages-'));
const entry = path.join(dir, 'entry.ts');
const outfile = path.join(dir, 'bundle.mjs');
await writeFile(entry, `export * from ${JSON.stringify(path.resolve('src/lib/elementPackages.ts'))};\nexport * from ${JSON.stringify(path.resolve('src/lib/cardData.ts'))};`);
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const model = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });
const near = (a, b) => Math.abs(a - b) < 0.0001;

add('registry شامل پنج پکیج مخصوص است', model.ELEMENT_PACKAGES.map((entry) => entry.id).join(',') === 'radio,toggle,progress,pie,donut');
add('progress schema دامنه و قسمت‌های مخصوص خود را دارد', ['min', 'max', 'value'].every((id) => model.getElementPackage('progress').config.some((field) => field.id === id)) && model.getElementPackage('progress').parts.some((part) => part.id === 'fill'));
add('pie schema points و تنظیمات legend/hole را دارد', model.getElementPackage('pie').config.some((field) => field.id === 'points') && model.getElementPackage('donut').config.some((field) => field.id === 'holeRatio'));

const progressBase = model.defaultProgressData();
const progress = model.resolveElementPackageConfig('progress', progressBase, { max: 200, value: 80 }, { min: 20, max: 100, value: 40 });
add('progress override کارت و صحنه بدون mutate base merge می‌شود', progress.min === 20 && progress.max === 100 && progress.value === 40 && progressBase.max === 100 && progressBase.value === 65, JSON.stringify({ progress, progressBase }));
add('progress normalized value در میانه با easing نمونه‌برداری می‌شود', near(model.resolveElementPackageConfig('progress', progressBase, { value: 50 }).value, 50));
add('progress invalid domain و out-of-range warning می‌دهد', model.elementConfigWarnings('progress', { ...progressBase, min: 100, max: 100, value: 120 }).includes('progress-domain') && model.elementConfigWarnings('progress', { ...progressBase, value: 120 }).includes('progress-value'));

const radioBase = model.defaultRadioData();
const radio = model.resolveElementPackageConfig('radio', radioBase, { selectedId: 'radio-option-2' }, { options: [{ ...radioBase.options[0], label: 'گزینه به‌روز' }] });
add('radio selectedId و option label override می‌شوند', radio.selectedId === 'radio-option-2' && radio.options[0].label === 'گزینه به‌روز' && radioBase.options[0].label === 'گزینه ۱');
add('radio انتخاب نامعتبر warning می‌دهد', model.elementConfigWarnings('radio', { ...radioBase, selectedId: 'missing' }).includes('radio-selection'));
const keyed = model.mergeKeyedElementCollection(radioBase.options, [{ ...radioBase.options[0], label: 'به‌روز' }, { id: 'radio-option-3', label: 'گزینه ۳', value: 'option-3' }], ['radio-option-2']);
add('keyed collection update/add/remove با stable id انجام می‌شود', keyed.length === 2 && keyed[0].label === 'به‌روز' && keyed.some((entry) => entry.id === 'radio-option-3') && !keyed.some((entry) => entry.id === 'radio-option-2'));

const pieBase = model.normalizeChartData({ kind: 'pie', points: [{ id: 'slice-a', label: 'A', value: 2 }, { id: 'slice-b', label: 'B', value: 3 }] });
const pie = model.resolveElementPackageConfig('pie', pieBase, { showLegend: false }, { points: [{ ...pieBase.points[0], value: 5 }, { id: 'slice-c', label: 'C', value: 1 }] });
add('pie scene points و showLegend override می‌شوند و kind ثابت می‌ماند', pie.kind === 'pie' && pie.showLegend === false && pie.points.length === 2 && pie.points[0].id === 'slice-a' && pie.points[0].value === 5 && pie.points[1].id === 'slice-c');
add('pie منفی و empty warning می‌دهد', model.elementConfigWarnings('pie', { ...pieBase, points: [{ id: 'bad', label: 'Bad', value: -1 }] }).includes('pie-negative') && model.elementConfigWarnings('pie', { ...pieBase, points: [{ id: 'zero', label: 'Zero', value: 0 }] }).includes('pie-empty'));

const toggle = model.resolveElementPackageConfig('toggle', model.defaultToggleData(), { on: true }, { label: 'فعال‌سازی' });
add('toggle on و label override می‌شوند', toggle.on === true && toggle.label === 'فعال‌سازی');

const merged = model.mergeElementConfig({ nested: { a: 1, b: 2 }, list: [1, 2] }, { nested: { b: 3 }, list: [4] });
add('merge plain object را recursive و array را replace می‌کند', merged.nested.a === 1 && merged.nested.b === 3 && JSON.stringify(merged.list) === '[4]');

const layered = model.resolveElementPackagePlacement('progress', {
  theme: { value: 10, min: 0, accent: '#theme' },
  packageDefaults: { value: 20, label: 'package' },
  card: { value: 30, label: 'card' },
  scene: { value: 40 },
});
add('theme package card scene merge order is explicit and tokens survive', layered.config.value === 40 && layered.config.label === 'card' && layered.tokens.accent === '#theme', JSON.stringify(layered));
const noPlacementOverride = model.resolveElementPackagePlacement('progress', {
  theme: { value: 10, label: 'theme', accent: '#theme-token' },
  packageDefaults: { value: 20, label: 'package' },
});
add('theme is the lowest layer and package defaults apply without card/scene overrides',
  noPlacementOverride.config.value === 20 && noPlacementOverride.config.label === 'package' && noPlacementOverride.tokens.accent === '#theme-token',
  JSON.stringify(noPlacementOverride));
add('package fields have defaults versions and immutable registry', model.ELEMENT_PACKAGES.every((pkg) => pkg.version === 1 && pkg.config.every((field) => Object.prototype.hasOwnProperty.call(field, 'defaultValue'))) && Object.isFrozen(model.ELEMENT_PACKAGES) && Object.isFrozen(model.getElementPackage('progress').config));
add('field validation checks numeric metadata and unknown permissions', model.elementConfigFieldError('donut', 'holeRatio', 2) === 'out-of-range' && model.canOverrideElementField('progress', 'missing', 'scene') === false);

let failed = 0;
for (const check of checks) {
  if (!check.ok) failed += 1;
  console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail && !check.ok ? ` — ${check.detail}` : ''}`);
}
console.log(`\n${checks.length - failed}/${checks.length} Element Package check(s) passed.`);
if (failed) process.exitCode = 1;
