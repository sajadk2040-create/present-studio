/**
 * Browser QA for the reusable-card flow and cross-aspect rendering.
 *
 * Optional; deliberately not part of `npm run check` (CI stays browser-free).
 * Required environment:
 *   BASE_URL=http://your-vite-dev-server
 *   CHROMIUM_EXECUTABLE_PATH=/path/to/chromium
 * Optional:
 *   SCREENSHOT_DIR=/path/to/output   (default: proof/browser-qa, git-ignored)
 *
 * BASE_URL must point to the Vite dev server for the native canvas checks;
 * the app itself never needs to call localhost. Known external map/TTS asset
 * failures are reported separately; local console, page and request errors fail.
 */
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const baseUrl = process.env.BASE_URL?.trim();
const executablePath = process.env.CHROMIUM_EXECUTABLE_PATH?.trim();
if (!baseUrl) throw new Error('BASE_URL is required (Vite dev-server origin for full QA).');
if (!executablePath) throw new Error('CHROMIUM_EXECUTABLE_PATH is required for this optional browser QA.');

const outputDir = process.env.SCREENSHOT_DIR
  ? path.resolve(process.env.SCREENSHOT_DIR)
  : path.resolve('proof/browser-qa');
await mkdir(outputDir, { recursive: true });

const checks = [];
const screenshots = [];
const metrics = {};
const browserErrors = [];
let browserErrorCount = 0;
const externalAssetErrors = new Map();
const externalAssetErrorSamples = [];
let mockedExternalTiles = 0;
const EXTERNAL_TILE_HOSTS = new Set([
  'server.arcgisonline.com',
  'tile.openstreetmap.de',
  'tile.openstreetmap.org',
  'basemaps.cartocdn.com',
]);
const EXTERNAL_ASSET_HOSTS = new Set([
  ...EXTERNAL_TILE_HOSTS,
  'huggingface.co',
  'cdnjs.cloudflare.com',
  'cdn.jsdelivr.net',
  'router.project-osrm.org',
  'routing.openstreetmap.de',
]);
const EXTERNAL_TILE_SUFFIXES = [
  '.tile.openstreetmap.fr',
  '.tile.openstreetmap.org',
  '.basemaps.cartocdn.com',
];
function isExternalTileHost(host) {
  return EXTERNAL_TILE_HOSTS.has(host) || EXTERNAL_TILE_SUFFIXES.some((suffix) => host.endsWith(suffix));
}
function isExternalAssetHost(host) {
  return EXTERNAL_ASSET_HOSTS.has(host) || isExternalTileHost(host);
}
// A transparent pixel keeps this card-focused QA offline and deterministic.
// It is a test-route mock only; application source and map behavior are untouched.
const TRANSPARENT_PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
function check(condition, message) {
  if (!condition) throw new Error(message);
  checks.push(message);
  console.log(`✓ ${message}`);
}
function near(a, b, epsilon = 1e-9) {
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= epsilon;
}
function externalAssetHost(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname;
    return isExternalAssetHost(host) ? host : null;
  } catch {
    return null;
  }
}
function recordExternalAssetError(url, text) {
  const host = externalAssetHost(url) ?? 'unknown-external-asset';
  externalAssetErrors.set(host, (externalAssetErrors.get(host) ?? 0) + 1);
  if (externalAssetErrorSamples.length < 8) externalAssetErrorSamples.push({ host, url, text });
}
function builderOf(json) {
  return json.cardBuilder ?? json.project?.cardBuilder ?? json.data?.cardBuilder;
}
function cardWithSource(builder, sourceId) {
  return builder?.cards?.find((card) => card.blocks?.some((block) => block.sourceId === sourceId));
}
async function makePage(browser, viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({
    viewport,
    acceptDownloads: true,
  });
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (isExternalTileHost(url.hostname)) {
      mockedExternalTiles += 1;
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: TRANSPARENT_PIXEL,
      });
      return;
    }
    await route.continue();
  });
  const page = await context.newPage();
  const recordLocalError = (message) => {
    browserErrorCount += 1;
    if (browserErrors.length < 50) browserErrors.push(message);
  };
  page.on('pageerror', (error) => recordLocalError(`pageerror: ${String(error)}`));
  page.on('requestfailed', (request) => {
    const host = externalAssetHost(request.url());
    if (host) {
      recordExternalAssetError(request.url(), request.failure()?.errorText ?? 'request failed');
      return;
    }
    recordLocalError(`requestfailed: ${request.url()} (${request.failure()?.errorText ?? 'unknown'})`);
  });
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const host = externalAssetHost(message.location().url);
    if (host && /(?:Failed to load resource|net::ERR_|net::)/.test(message.text())) {
      recordExternalAssetError(message.location().url, message.text());
      return;
    }
    recordLocalError(`console: ${message.text()} [${message.location().url || 'inline'}]`);
  });
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'کارت‌ها', exact: true }).waitFor({ state: 'visible' });
  return { context, page };
}
async function click(page, name, exact = true) {
  const button = page.getByRole('button', { name, exact });
  await button.first().waitFor({ state: 'visible' });
  await button.first().click();
}
async function openSelectionInspector(page) {
  const inspector = page.locator('.card-canvas-inspector');
  // Insertion now opens the inspector for immediate editing.  Keep the
  // toolbar's toggle behavior, but don't accidentally close it in QA.
  if (await inspector.count() === 0) await click(page, 'تنظیمات انتخاب');
  await inspector.waitFor({ state: 'visible' });
}
async function addCardBlock(page, label) {
  const root = page.locator('.card-canvas-add-blocks');
  await root.locator('.canvas-popover-trigger').click();
  const choice = root.locator('.canvas-element-choice').filter({ hasText: label }).first();
  await choice.waitFor({ state: 'visible' });
  await choice.click();
}
async function openCardsEditor(page) {
  await click(page, 'کارت‌ها');
  await click(page, /ساخت کارت تازه/, false);
}
async function downloadJson(page) {
  const pending = page.waitForEvent('download');
  await click(page, 'JSON');
  const download = await pending;
  const file = await download.path();
  if (!file) throw new Error('JSON download has no local path.');
  return JSON.parse(await readFile(file, 'utf8'));
}
async function screenshot(page, name) {
  const file = path.join(outputDir, name);
  await page.locator('.card-canvas-canvas').screenshot({ path: file });
  screenshots.push(file);
  return file;
}

async function reusableTextScenario(browser) {
  const { context, page } = await makePage(browser);
  try {
    await openCardsEditor(page);
    await addCardBlock(page, 'متن');
    await page.locator('.card-canvas-library > summary').click();
    await click(page, 'ذخیرهٔ بلوک انتخابی به‌عنوان منبع');
    await page.getByLabel('درج منبع قابل استفاده مجدد').selectOption({ label: 'متن مشترک' });

    const sourceDetails = page.locator('.card-canvas-reusable-item').first();
    await sourceDetails.locator('> summary').click();
    const sourceBody = sourceDetails.locator('.card-canvas-reusable-item-body');
    await sourceBody.getByLabel('نام منبع').fill('منبع مشترک آزمایشی');
    await sourceBody.getByLabel('متن تعریف منبع').fill('متن به‌روز منبع');
    await page.waitForTimeout(150);

    // Select the inserted reference explicitly, rather than relying on the
    // previously selected source block.
    const referenceButtons = page.locator('.card-canvas-block-rail button').filter({ hasText: 'مرجع' });
    await referenceButtons.last().click();
    await openSelectionInspector(page);
    const before = builderOf(await downloadJson(page));
    const beforeItem = before.reusableItems.find((item) => item.name === 'منبع مشترک آزمایشی');
    check(Boolean(beforeItem), 'source definition is saved in the project JSON');
    const beforeCard = cardWithSource(before, beforeItem.id);
    const beforePlacement = beforeCard.blocks.filter((block) => block.sourceId === beforeItem.id).at(-1);
    check(Boolean(beforePlacement), 'reusable reference is inserted as a card block');

    const inspector = page.locator('.card-canvas-inspector');
    await inspector.getByLabel('X (%)', { exact: true }).fill('37');
    await page.waitForTimeout(100);
    await inspector.getByLabel('اندازه قلم (%)', { exact: true }).fill('11');
    await page.waitForTimeout(150);
    await screenshot(page, 'reusable-text.png');

    const after = builderOf(await downloadJson(page));
    const afterItem = after.reusableItems.find((item) => item.id === beforeItem.id);
    const afterCard = cardWithSource(after, beforeItem.id);
    const afterPlacement = afterCard.blocks.filter((block) => block.sourceId === beforeItem.id).at(-1);
    check(afterItem.definition.text === 'متن به‌روز منبع', 'source text update is preserved');
    check(JSON.stringify(afterItem.definition) === JSON.stringify(beforeItem.definition), 'instance edits do not mutate the source definition');
    check(near(afterPlacement.overrides?.rect?.x, 0.37), 'rectangle override belongs only to the selected instance');
    check(near(afterPlacement.overrides?.fontSize, 0.11), 'font override belongs only to the selected instance');
    check(beforePlacement.sourceId === afterPlacement.sourceId, 'source/alias identity remains stable');
    metrics.reusableText = {
      sourceId: beforeItem.id,
      sourceText: afterItem.definition.text,
      overrides: afterPlacement.overrides,
    };
  } finally {
    await context.close();
  }
}

async function openReusableDetails(page, index) {
  const details = page.locator('.card-canvas-reusable-item').nth(index);
  if (!(await details.evaluate((element) => element.open))) {
    await details.locator('> summary').click();
  }
  return details;
}

async function aliasUiScenario(browser) {
  const { context, page } = await makePage(browser);
  try {
    await openCardsEditor(page);
    const addText = () => addCardBlock(page, 'متن');
    await addText();
    await page.locator('.card-canvas-library > summary').click();
    await click(page, 'ذخیرهٔ بلوک انتخابی به‌عنوان منبع');
    await addText();
    await click(page, 'ذخیرهٔ بلوک انتخابی به‌عنوان منبع');

    const items = page.locator('.card-canvas-reusable-item');
    check(await items.count() === 2, 'two reusable text sources are available for alias QA');
    const first = await openReusableDetails(page, 0);
    await first.locator('.card-canvas-reusable-item-body').getByLabel('نام منبع').fill('منبع A');
    const second = await openReusableDetails(page, 1);
    await second.locator('.card-canvas-reusable-item-body').getByLabel('نام منبع').fill('منبع B');
    await second.getByLabel('ساخت alias برای منبع B').selectOption({ label: 'منبع A' });
    await page.waitForTimeout(120);

    let builder = builderOf(await downloadJson(page));
    const sourceA = builder.reusableItems.find((item) => item.name === 'منبع A');
    const sourceB = builder.reusableItems.find((item) => item.name === 'منبع B');
    check(Boolean(sourceA && sourceB), 'both named sources survive the alias UI flow');
    check(sourceB.definition.sourceId === sourceA.id, 'alias definition points to the canonical source');
    check(await page.locator('.card-canvas-reusable-warnings').count() === 0, 'alias UI reports no broken reference or cycle');

    await page.getByLabel('درج منبع قابل استفاده مجدد').selectOption({ label: 'منبع B' });
    await page.locator('.card-canvas-block-rail button').filter({ hasText: 'مرجع' }).last().click();
    await openSelectionInspector(page);
    const beforeOverride = builderOf(await downloadJson(page));
    const beforeA = beforeOverride.reusableItems.find((item) => item.id === sourceA.id);
    const beforeB = beforeOverride.reusableItems.find((item) => item.id === sourceB.id);
    const inspector = page.locator('.card-canvas-inspector');
    await inspector.getByLabel('X (%)', { exact: true }).fill('42');
    await page.waitForTimeout(80);
    await inspector.getByLabel('اندازه قلم (%)', { exact: true }).fill('9');
    await page.waitForTimeout(120);
    await screenshot(page, 'reusable-alias.png');

    builder = builderOf(await downloadJson(page));
    const afterA = builder.reusableItems.find((item) => item.id === sourceA.id);
    const afterB = builder.reusableItems.find((item) => item.id === sourceB.id);
    const aliasPlacement = builder.cards
      .flatMap((card) => card.blocks)
      .filter((block) => block.sourceId === sourceB.id)
      .at(-1);
    check(Boolean(aliasPlacement), 'alias can be inserted as a card reference');
    check(near(aliasPlacement.overrides?.rect?.x, 0.42), 'alias rectangle override is stored on the instance');
    check(near(aliasPlacement.overrides?.fontSize, 0.09), 'alias font override is stored on the instance');
    check(JSON.stringify(afterA.definition) === JSON.stringify(beforeA.definition), 'alias instance edit leaves canonical source unchanged');
    check(JSON.stringify(afterB.definition) === JSON.stringify(beforeB.definition), 'alias instance edit leaves alias definition unchanged');
    check(afterB.definition.sourceId === sourceA.id, 'alias edge remains intact after instance override');
    metrics.aliasUi = {
      sourceAId: sourceA.id,
      sourceBId: sourceB.id,
      aliasSourceId: afterB.definition.sourceId,
      placementOverrides: aliasPlacement.overrides,
    };
  } finally {
    await context.close();
  }
}

async function stageLayoutScenario(browser, targetIndex) {
  const { context, page } = await makePage(browser);
  try {
    await page.waitForFunction(() => localStorage.getItem('present-studio:project:v2'));
    const sceneInfo = await page.evaluate(() => {
      const project = JSON.parse(localStorage.getItem('present-studio:project:v2'));
      const scene = project.scenes.find((entry) => entry.kind === 'stats');
      if (!scene) throw new Error('stats demo scene is missing');
      return { title: scene.title, duration: scene.duration };
    });
    await page.waitForTimeout(450);
    await page.locator('.scene-list').getByText(sceneInfo.title, { exact: false }).first().click();
    await page.waitForTimeout(200);

    // Use the real inspector to put the demo cards in their classic, unzoomed
    // layout.  This gives the two targets on opposite sides without changing
    // localStorage or reloading the page (and its in-flight asset requests).
    await page.locator('.schedule-row.kind-item').first().click();
    await page.waitForTimeout(150);
    await page.locator('.sel-insp').getByText('همهٔ تنظیماتِ صحنه', { exact: true }).click();
    const cardTourToggle = page.locator('.toggle')
      .filter({ hasText: 'دوربینِ کارت‌به‌کارت' })
      .getByRole('switch');
    if (await cardTourToggle.count() && await cardTourToggle.getAttribute('aria-checked') === 'true') {
      await cardTourToggle.click();
      await page.waitForTimeout(150);
    }

    const ruler = page.locator('.schedule-ruler');
    const seekToCards = async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const box = await ruler.boundingBox();
        if (!box) throw new Error('timeline ruler is missing');
        await page.mouse.click(
          box.x + box.width * (1 - 3 / sceneInfo.duration),
          box.y + box.height / 2,
        );
        await page.waitForTimeout(350);
        if (Number(await ruler.getAttribute('aria-valuenow')) === 3) return;
      }
      throw new Error('could not seek to the stats cards');
    };
    await seekToCards();

    const logicalBoxes = [];
    for (let index = 0; index < 2; index += 1) {
      await page.locator('.schedule-row.kind-item').nth(index).click();
      await page.waitForTimeout(150);
      await seekToCards();
      const selection = page.locator('.stage-selection-box').first();
      await selection.waitFor({ state: 'visible', timeout: 5000 });
      await page.waitForTimeout(150);
      logicalBoxes.push(await selection.evaluate((element) => ({
        left: parseFloat(element.style.left),
        top: parseFloat(element.style.top),
        width: parseFloat(element.style.width),
        height: parseFloat(element.style.height),
        title: document.querySelector('.sel-insp-title')?.textContent,
      })));
    }

    // Select the other card before collapsing the panel.  The first click on
    // the target must open a floating drawer without moving the stage or
    // covering the pointer for the second click.
    await page.locator('.schedule-row.kind-item').nth(1 - targetIndex).click();
    await page.waitForTimeout(150);
    await seekToCards();
    if (await page.locator('.panel-handle').getAttribute('aria-expanded') === 'true') {
      await page.locator('.panel-handle').click();
      await page.waitForTimeout(350);
    }
    const frameBefore = await page.locator('.stage-frame').boundingBox();
    if (!frameBefore) throw new Error('stage frame is missing');
    const handleBefore = await page.locator('.panel-handle').boundingBox();
    if (!handleBefore) throw new Error('panel handle is missing');
    const target = logicalBoxes[targetIndex];
    if (!target) throw new Error(`stage target ${targetIndex} is missing`);
    const point = {
      x: frameBefore.x + ((target.left + target.width / 2) / 100) * frameBefore.width,
      y: frameBefore.y + ((target.top + target.height / 2) / 100) * frameBefore.height,
    };
    const viewportWidth = page.viewportSize()?.width ?? 1440;
    const drawerSide = point.x >= viewportWidth - 372 ? 'left' : 'right';
    const rect = async (selector) => {
      const box = await page.locator(selector).boundingBox();
      if (!box) throw new Error(`missing rect: ${selector}`);
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    const sameRect = (a, b, epsilon = 1) => near(a.x, b.x, epsilon) &&
      near(a.y, b.y, epsilon) && near(a.width, b.width, epsilon) &&
      near(a.height, b.height, epsilon);
    const handleClearsTarget = (box) => {
      const outside = point.x < box.x || point.x > box.x + box.width ||
        point.y < box.y || point.y > box.y + box.height;
      const onDrawerSide = drawerSide === 'left'
        ? box.x < viewportWidth / 2
        : box.x >= viewportWidth / 2;
      return outside && onDrawerSide;
    };

    const canvasBefore = await rect('.stage-canvas');
    const canvasBeforeAttr = await page.locator('.stage-canvas').evaluate((canvas) => [canvas.width, canvas.height]);
    const scrollBefore = await page.evaluate(() => ({
      page: window.scrollY,
      workspace: document.querySelector('.workspace')?.scrollTop ?? 0,
      column: document.querySelector('.stage-column')?.scrollTop ?? 0,
    }));
    await page.evaluate(() => {
      const samples = [];
      const start = performance.now();
      const rect = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      };
      window.__stageLayoutStop = false;
      window.__stageLayoutSamples = samples;
      const tick = (now) => {
        samples.push({
          time: now - start,
          frame: rect('.stage-frame'),
          canvas: rect('.stage-canvas'),
          editor: rect('.stage-text-editor'),
          canvasAttr: (() => {
            const canvas = document.querySelector('.stage-canvas');
            return canvas ? [canvas.width, canvas.height] : null;
          })(),
          scroll: {
            page: window.scrollY,
            workspace: document.querySelector('.workspace')?.scrollTop ?? 0,
            column: document.querySelector('.stage-column')?.scrollTop ?? 0,
          },
        });
        if (!window.__stageLayoutStop && now - start < 1200) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    await page.mouse.click(point.x, point.y, { clickCount: 1 });
    await page.waitForTimeout(120);
    const frameAfterFirstClick = await rect('.stage-frame');
    const handleAfterFirstClick = await rect('.panel-handle');
    const sidebarAfterFirstClick = await rect('.sidebar');
    check(sameRect(frameBefore, frameAfterFirstClick), `first click keeps the stage fixed (${drawerSide} drawer)`);
    check(handleClearsTarget(handleAfterFirstClick), `first click keeps the panel toggle clear of the target (${drawerSide} drawer)`);
    const drawerClearsPointer = drawerSide === 'left'
      ? sidebarAfterFirstClick.x + sidebarAfterFirstClick.width <= point.x + 1
      : sidebarAfterFirstClick.x >= point.x - 1;
    check(drawerClearsPointer, `automatically opened ${drawerSide} drawer does not cover the second click`);

    await page.mouse.click(point.x, point.y, { clickCount: 2 });
    await page.locator('.stage-text-editor').waitFor({ state: 'visible', timeout: 5000 });
    const editorBefore = await rect('.stage-text-editor');
    await page.waitForTimeout(400);
    const frameAfter = await rect('.stage-frame');
    const editorAfter = await rect('.stage-text-editor');
    const handleAfter = await rect('.panel-handle');
    const geometrySamples = await page.evaluate(() => {
      window.__stageLayoutStop = true;
      return window.__stageLayoutSamples;
    });
    const stableStage = geometrySamples.length > 5 && geometrySamples.every((sample) =>
      sameRect(sample.frame, frameBefore) &&
      sameRect(sample.canvas, canvasBefore) &&
      JSON.stringify(sample.canvasAttr) === JSON.stringify(canvasBeforeAttr) &&
      JSON.stringify(sample.scroll) === JSON.stringify(scrollBefore));
    const editorSamples = geometrySamples.filter((sample) => sample.editor);
    check(stableStage, `every rendered frame keeps the stage and canvas fixed (${drawerSide} drawer)`);
    check(editorSamples.length > 0 && editorSamples.every((sample) => sameRect(sample.editor, editorBefore)), `inline editor stays fixed in every rendered frame (${drawerSide} drawer)`);
    check(sameRect(frameBefore, frameAfter), `collapsed-panel double-click keeps the stage rectangle fixed (${drawerSide} drawer)`);
    check(sameRect(editorBefore, editorAfter), `inline editor does not jump when its entrance animation ends (${drawerSide} drawer)`);
    check(handleClearsTarget(handleAfter), `automatic settings opening keeps the panel toggle clear of the target (${drawerSide} drawer)`);
    check(await page.locator('.sidebar').getAttribute('aria-hidden') === 'false', `double-click still opens selection settings (${drawerSide} drawer)`);
    check(await page.locator('.sel-insp').count() > 0, `double-click still opens the inline text editor and selection inspector (${drawerSide} drawer)`);
    check(await page.locator('.sel-insp-title').textContent() === target.title, `double-click selects the intended card (${drawerSide} drawer)`);
    metrics.stageLayout = [...(metrics.stageLayout ?? []), {
      drawerSide, targetIndex, frameBefore, frameAfterFirstClick, frameAfter,
      editorBefore, editorAfter, handleBefore, handleAfterFirstClick, handleAfter,
      sidebarAfterFirstClick, point, canvasBefore, canvasBeforeAttr, scrollBefore, geometrySamples,
    }];
    return drawerSide;
  } finally {
    await context.close();
  }
}

async function timelineLayoutScenario(browser) {
  const { context, page } = await makePage(browser);
  try {
    await page.waitForFunction(() => localStorage.getItem('present-studio:project:v2'));
    const sceneInfo = await page.evaluate(() => {
      const project = JSON.parse(localStorage.getItem('present-studio:project:v2'));
      const scene = project.scenes.find((entry) => entry.kind === 'stats');
      if (!scene) throw new Error('stats demo scene is missing');
      return { title: scene.title, duration: scene.duration };
    });
    await page.waitForTimeout(450);
    await page.locator('.scene-list').getByText(sceneInfo.title, { exact: false }).first().click();
    await page.waitForTimeout(200);

    const ruler = page.locator('.schedule-ruler');
    const seekToCards = async () => {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        // Center the ruler before using raw mouse coordinates.  In particular,
        // do not let a locator click scroll the stage while the layout is being
        // measured; that would be a test artifact rather than an app jump.
        await ruler.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await page.waitForTimeout(100);
        const box = await ruler.boundingBox();
        if (!box) throw new Error('timeline ruler is missing');
        await page.mouse.click(
          box.x + box.width * (1 - 3 / sceneInfo.duration),
          box.y + box.height / 2,
        );
        await page.waitForTimeout(350);
        if (Number(await ruler.getAttribute('aria-valuenow')) === 3) return;
      }
      throw new Error('could not seek to the stats cards');
    };
    await seekToCards();

    const row = page.locator('.schedule-row.kind-item').first();
    await row.evaluate((element) => element.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
    await page.waitForTimeout(100);
    let rowBox = await row.boundingBox();
    if (!rowBox) throw new Error('timeline row is missing');
    await page.mouse.click(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2);
    await page.waitForTimeout(150);
    await seekToCards();
    const expectedTitle = await page.locator('.sel-insp-title').textContent();

    if (await page.locator('.panel-handle').getAttribute('aria-expanded') === 'true') {
      await page.locator('.panel-handle').click();
      await page.waitForTimeout(350);
    }
    await row.evaluate((element) => element.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
    await page.waitForTimeout(250);
    rowBox = await row.boundingBox();
    if (!rowBox) throw new Error('collapsed timeline row is missing');

    const snapshot = async (label) => page.evaluate((label) => {
      const rect = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      };
      const workspace = document.querySelector('.workspace');
      const column = document.querySelector('.stage-column');
      const canvas = document.querySelector('.stage-canvas');
      return {
        label,
        frame: rect('.stage-frame'),
        canvas: rect('.stage-canvas'),
        editor: rect('.stage-text-editor'),
        canvasAttr: canvas ? [canvas.width, canvas.height] : null,
        grid: workspace ? getComputedStyle(workspace).gridTemplateColumns : null,
        scroll: {
          page: window.scrollY,
          workspace: workspace?.scrollTop ?? 0,
          column: column?.scrollTop ?? 0,
        },
        floating: workspace?.classList.contains('is-panel-floating') ?? false,
        panelHidden: document.querySelector('.sidebar')?.getAttribute('aria-hidden') ?? null,
        title: document.querySelector('.sel-insp-title')?.textContent ?? null,
      };
    }, label);
    const capture = async (name) => {
      const file = path.join(outputDir, name);
      await page.screenshot({ path: file, animations: 'allow' });
      screenshots.push(file);
      return file;
    };
    const before = await snapshot('before');
    const captures = [await capture('stage-timeline-before.png')];

    // Record actual rendered frames, not just the settled state.  The row has
    // already been scrolled into view, so this raw mouse click cannot scroll it
    // into view a second time and conceal a layout jump.
    await page.evaluate(() => {
      const samples = [];
      const start = performance.now();
      const sample = (time) => {
        const rect = (selector) => {
          const element = document.querySelector(selector);
          if (!element) return null;
          const box = element.getBoundingClientRect();
          return { x: box.x, y: box.y, width: box.width, height: box.height };
        };
        const workspace = document.querySelector('.workspace');
        const column = document.querySelector('.stage-column');
        const canvas = document.querySelector('.stage-canvas');
        samples.push({
          time,
          frame: rect('.stage-frame'),
          canvas: rect('.stage-canvas'),
          editor: rect('.stage-text-editor'),
          canvasAttr: canvas ? [canvas.width, canvas.height] : null,
          grid: workspace ? getComputedStyle(workspace).gridTemplateColumns : null,
          scroll: {
            page: window.scrollY,
            workspace: workspace?.scrollTop ?? 0,
            column: column?.scrollTop ?? 0,
          },
        });
      };
      window.__timelineGeometryStop = false;
      window.__timelineGeometrySamples = samples;
      const tick = (now) => {
        sample(now - start);
        if (!window.__timelineGeometryStop && now - start < 1200) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.mouse.click(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2);
    await page.waitForTimeout(90);
    captures.push(await capture('stage-timeline-during.png'));
    await page.waitForTimeout(450);
    const samples = await page.evaluate(() => {
      window.__timelineGeometryStop = true;
      return window.__timelineGeometrySamples;
    });
    const after = await snapshot('after');
    captures.push(await capture('stage-timeline-after.png'));

    const sameRect = (a, b) => Boolean(a && b) &&
      near(a.x, b.x, 1) && near(a.y, b.y, 1) &&
      near(a.width, b.width, 1) && near(a.height, b.height, 1);
    const stable = samples.length > 5 && samples.every((sample) =>
      sameRect(sample.frame, before.frame) &&
      sameRect(sample.canvas, before.canvas) &&
      JSON.stringify(sample.canvasAttr) === JSON.stringify(before.canvasAttr) &&
      sample.grid === before.grid &&
      JSON.stringify(sample.scroll) === JSON.stringify(before.scroll));
    check(stable, 'timeline selection keeps stage, canvas, grid and scroll fixed in every rendered frame');
    check(after.floating && after.panelHidden === 'false', 'timeline selection opens floating selection settings');
    check(after.title === expectedTitle, 'timeline selection opens the intended layer inspector');
    metrics.timelineLayout = { before, after, samples, captures };
  } finally {
    await context.close();
  }
}

async function cardInspectorLayoutScenario(browser, viewport) {
  const { context, page } = await makePage(browser, viewport);
  const label = `${viewport.width}x${viewport.height}`;
  try {
    await page.waitForFunction(() => localStorage.getItem('present-studio:project:v2'));
    await openCardsEditor(page);
    await addCardBlock(page, 'متن');
    const outline = page.locator('.card-canvas-selection-outline').first();
    await outline.waitFor({ state: 'visible', timeout: 5000 });
    if (await page.locator('.card-canvas-inspector').count()) {
      await page.getByRole('button', { name: 'بستن تنظیمات انتخاب', exact: true }).click();
      await page.waitForTimeout(150);
    }
    // Put the canvas in its final scroll position before measuring.  The
    // double-click itself must not need Playwright's locator auto-scroll.
    await page.evaluate(() => {
      document.querySelector('.stage-column')?.scrollTo({ top: 0, behavior: 'instant' });
      document.querySelector('.card-canvas-editor')?.scrollTo({ top: 0, behavior: 'instant' });
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
    await page.waitForTimeout(300);

    const rect = async (selector) => {
      const box = await page.locator(selector).boundingBox();
      if (!box) throw new Error(`missing rect: ${selector}`);
      return box;
    };
    const frameBefore = await rect('.card-canvas-frame');
    const stageBefore = await rect('.card-canvas-stage');
    const canvasBefore = await rect('.card-canvas-canvas');
    const outlineBox = await outline.boundingBox();
    if (!outlineBox) throw new Error('card selection outline is missing');
    const point = {
      x: outlineBox.x + outlineBox.width / 2,
      y: outlineBox.y + outlineBox.height / 2,
    };
    const canvasAttrBefore = await page.locator('.card-canvas-canvas').evaluate((canvas) => [canvas.width, canvas.height]);
    const scrollBefore = await page.evaluate(() => ({
      page: window.scrollY,
      workspace: document.querySelector('.workspace')?.scrollTop ?? 0,
      column: document.querySelector('.stage-column')?.scrollTop ?? 0,
      editor: document.querySelector('.card-canvas-editor')?.scrollTop ?? 0,
    }));
    const capture = async (name) => {
      const file = path.join(outputDir, `${name}-${label}.png`);
      await page.screenshot({ path: file, animations: 'allow' });
      screenshots.push(file);
      return file;
    };
    const beforeCapture = await capture('card-inspector-before');

    await page.evaluate(() => {
      const samples = [];
      const start = performance.now();
      const rect = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      };
      window.__cardInspectorStop = false;
      window.__cardInspectorSamples = samples;
      const tick = (now) => {
        const canvas = document.querySelector('.card-canvas-canvas');
        samples.push({
          time: now - start,
          frame: rect('.card-canvas-frame'),
          stage: rect('.card-canvas-stage'),
          canvas: rect('.card-canvas-canvas'),
          editor: rect('.card-canvas-inline-text'),
          canvasAttr: canvas ? [canvas.width, canvas.height] : null,
          scroll: {
            page: window.scrollY,
            workspace: document.querySelector('.workspace')?.scrollTop ?? 0,
            column: document.querySelector('.stage-column')?.scrollTop ?? 0,
            editor: document.querySelector('.card-canvas-editor')?.scrollTop ?? 0,
          },
        });
        if (!window.__cardInspectorStop && now - start < 1400) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    // Use the browser's real double-click event sequence, not a locator click
    // that could scroll the canvas and conceal a layout jump.
    await page.mouse.dblclick(point.x, point.y, { delay: 0 });
    await page.locator('.card-canvas-inspector').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('.card-canvas-inline-text').waitFor({ state: 'visible', timeout: 5000 });
    await page.waitForTimeout(90);
    const duringCapture = await capture('card-inspector-during');
    await page.waitForTimeout(400);
    const frameAfter = await rect('.card-canvas-frame');
    const stageAfter = await rect('.card-canvas-stage');
    const canvasAfter = await rect('.card-canvas-canvas');
    const editorAfter = await rect('.card-canvas-inline-text');
    const afterCapture = await capture('card-inspector-after');
    const samples = await page.evaluate(() => {
      window.__cardInspectorStop = true;
      return window.__cardInspectorSamples;
    });

    const sameRect = (a, b) => Boolean(a && b) &&
      near(a.x, b.x, 1) && near(a.y, b.y, 1) &&
      near(a.width, b.width, 1) && near(a.height, b.height, 1);
    const stable = samples.length > 5 && samples.every((sample) =>
      sameRect(sample.frame, frameBefore) &&
      sameRect(sample.stage, stageBefore) &&
      sameRect(sample.canvas, canvasBefore) &&
      JSON.stringify(sample.canvasAttr) === JSON.stringify(canvasAttrBefore) &&
      JSON.stringify(sample.scroll) === JSON.stringify(scrollBefore));
    check(stable, `card inspector keeps frame, stage, canvas and scroll fixed in every rendered frame (${label})`);
    const editorSamples = samples.filter((sample) => sample.editor);
    check(editorSamples.length > 0 && editorSamples.every((sample) => sameRect(sample.editor, editorAfter)), `card inline editor stays fixed after the inspector opens (${label})`);
    check(sameRect(frameBefore, frameAfter) && sameRect(stageBefore, stageAfter) && sameRect(canvasBefore, canvasAfter), `card inspector does not change the settled canvas geometry (${label})`);
    check(await page.locator('.card-canvas-inspector').getAttribute('aria-label') === 'تنظیمات انتخاب روی بوم', `double-click opens the intended card inspector (${label})`);
    check(await page.locator('.card-canvas-inline-text').count() === 1, `double-click still opens the inline card editor (${label})`);
    metrics.cardInspectorLayout = [...(metrics.cardInspectorLayout ?? []), {
      label, point, frameBefore, frameAfter, stageBefore, stageAfter,
      canvasBefore, canvasAfter, canvasAttrBefore, editorAfter,
      scrollBefore, beforeCapture, duringCapture, afterCapture, samples,
    }];
  } finally {
    await context.close();
  }
}

async function nativeFrameScenario(browser) {
  const { context, page } = await makePage(browser);
  try {
    const result = await page.evaluate(async () => {
      const motion = await import('/src/lib/cardMotion.ts');
      const renderer = await import('/src/lib/cardRenderer.ts');
      await document.fonts.ready;

      const sourceFrame = { width: 1280, height: 684 };
      const sourceBlock = motion.normalizeBlock({
        id: 'native-source-block',
        kind: 'text',
        text: 'Native reusable text',
        rect: { x: 0.1, y: 0.2, width: 0.5, height: 0.25 },
        fontSize: 0.08,
        opacity: 0.85,
      }, 0);
      const source = motion.createReusableItem(sourceBlock, 'Native source', sourceFrame);
      const sourceDefinitionSnapshot = JSON.stringify(source.definition);
      const aliasSeed = motion.createReusableItem(
        { ...sourceBlock, id: 'native-alias-seed' },
        'Native alias',
        sourceFrame,
      );
      const alias = motion.aliasReusableItem(aliasSeed, source, [source, aliasSeed]);
      if (!alias) throw new Error('Could not create the native alias fixture.');
      const items = [source, alias];

      const makeCard = (aspect = 'wide') => {
        const base = motion.defaultCard(aspect);
        return motion.normalizeCard({
          ...base,
          initial: 'open',
          blocks: [],
          open: { ...base.open, contentOpacity: 1 },
          closed: { ...base.closed, contentOpacity: 0.2 },
        });
      };
      const insert = (card, item, aspect = 'wide') => motion.insertReusableItem(
        card,
        item,
        items,
        motion.aspectSize(aspect),
      );
      const render = (card, aspect = 'wide', state = 'open') => {
        const frame = motion.aspectSize(aspect);
        const canvas = document.createElement('canvas');
        canvas.width = frame.width;
        canvas.height = frame.height;
        const ctx = canvas.getContext('2d');
        renderer.renderCardFrame(ctx, card, [], [], 0, frame, {
          background: false,
          baseState: state,
          reusableItems: items,
        });
        return {
          data: canvas.toDataURL('image/png'),
          width: canvas.width,
          height: canvas.height,
          pixels: ctx.getImageData(0, 0, canvas.width, canvas.height).data,
        };
      };
      const compare = (a, b) => {
        let differentChannels = 0;
        let maxChannelDelta = 0;
        for (let index = 0; index < a.pixels.length; index += 1) {
          const delta = Math.abs(a.pixels[index] - b.pixels[index]);
          if (delta) {
            differentChannels += 1;
            maxChannelDelta = Math.max(maxChannelDelta, delta);
          }
        }
        return { differentChannels, maxChannelDelta, equal: a.data === b.data };
      };

      const wideSource = insert(makeCard(), source);
      const wideAlias = insert(makeCard(), alias);
      const wideSourceFrame = render(wideSource.card);
      const wideAliasFrame = render(wideAlias.card);
      const aliasComparison = compare(wideSourceFrame, wideAliasFrame);

      const vertical = insert(makeCard('vertical'), source, 'vertical');
      const verticalFrame = render(vertical.card, 'vertical');
      const resolvedVertical = motion.resolveCardBlock(vertical.block, items);
      const verticalLogical = motion.aspectSize('vertical');
      const targetWidth = vertical.card.open.frame.width * verticalLogical.width;
      const targetHeight = vertical.card.open.frame.height * verticalLogical.height;
      const sourceRatio = (sourceBlock.rect.width * sourceFrame.width)
        / (sourceBlock.rect.height * sourceFrame.height);
      const targetRatio = (resolvedVertical.rect.width * targetWidth)
        / (resolvedVertical.rect.height * targetHeight);

      // Updating the canonical source must flow through the alias without
      // changing the alias's local placement or source identity.
      const updatedSource = {
        ...source,
        definition: { ...source.definition, text: 'Updated native text' },
      };
      const resolvedAlias = motion.resolveCardBlock(alias.definition, [updatedSource, alias]);

      // Two instances of one source deliberately receive different local
      // rectangle and font values; neither edit may mutate the definition.
      const firstInsert = insert(makeCard(), source);
      const first = motion.updateBlock(firstInsert.card, firstInsert.block.id, {
        rect: { ...firstInsert.block.rect, x: 0.08 },
        fontSize: 0.06,
      });
      const secondInsert = insert(makeCard(), source);
      const second = motion.updateBlock(secondInsert.card, secondInsert.block.id, {
        rect: { ...secondInsert.block.rect, x: 0.5 },
        fontSize: 0.12,
      });
      const firstResolved = motion.resolveCardBlock(
        first.blocks.find((block) => block.sourceId === source.id),
        items,
      );
      const secondResolved = motion.resolveCardBlock(
        second.blocks.find((block) => block.sourceId === source.id),
        items,
      );
      const firstFrame = render(first);
      const secondFrame = render(second);
      const instanceComparison = compare(firstFrame, secondFrame);

      // Keep every other visual property identical so this pair isolates
      // content opacity rather than frame position or card color.
      const opacityCard = makeCard();
      opacityCard.blocks = [firstInsert.block];
      opacityCard.closed = { ...opacityCard.open, contentOpacity: 0.2 };
      const opacityOpen = render(opacityCard, 'wide', 'open');
      const opacityClosed = render(opacityCard, 'wide', 'closed');
      const opacityComparison = compare(opacityOpen, opacityClosed);
      let openRed = 0;
      let closedRed = 0;
      const pixelCount = opacityOpen.pixels.length / 4;
      for (let index = 0; index < opacityOpen.pixels.length; index += 4) {
        openRed += opacityOpen.pixels[index];
        closedRed += opacityClosed.pixels[index];
      }

      return {
        frames: [
          { name: 'native-wide-source.png', ...wideSourceFrame, pixels: undefined },
          { name: 'native-wide-alias.png', ...wideAliasFrame, pixels: undefined },
          { name: 'native-vertical-source.png', ...verticalFrame, pixels: undefined },
          { name: 'native-instance-a.png', ...firstFrame, pixels: undefined },
          { name: 'native-instance-b.png', ...secondFrame, pixels: undefined },
          { name: 'native-opacity-open.png', ...opacityOpen, pixels: undefined },
          { name: 'native-opacity-closed.png', ...opacityClosed, pixels: undefined },
        ],
        metrics: {
          aliasComparison,
          aliasSourceId: alias.definition.sourceId,
          aliasResolvedText: resolvedAlias.text,
          sourceText: source.definition.text,
          sourceDefinition: source.definition,
          sourceRatio,
          targetRatio,
          verticalRect: resolvedVertical.rect,
          verticalOverrides: vertical.block.overrides,
          instanceComparison,
          firstRect: firstResolved.rect,
          secondRect: secondResolved.rect,
          firstFontSize: firstResolved.fontSize,
          secondFontSize: secondResolved.fontSize,
          instanceSourceUnchanged: JSON.stringify(source.definition) === sourceDefinitionSnapshot,
          opacityOpen: motion.sampleCard(opacityCard, [], 0, { baseState: 'open' }).current.contentOpacity,
          opacityClosed: motion.sampleCard(opacityCard, [], 0, { baseState: 'closed' }).current.contentOpacity,
          opacityComparison,
          opacityMeanRedOpen: openRed / pixelCount,
          opacityMeanRedClosed: closedRed / pixelCount,
          dimensions: {
            wide: [wideSourceFrame.width, wideSourceFrame.height],
            vertical: [verticalFrame.width, verticalFrame.height],
          },
        },
      };
    });

    for (const frame of result.frames) {
      const file = path.join(outputDir, frame.name);
      const encoded = frame.data.split(',')[1];
      if (!encoded) throw new Error(`Native frame ${frame.name} has no PNG data.`);
      await writeFile(file, Buffer.from(encoded, 'base64'));
      screenshots.push(file);
    }
    const m = result.metrics;
    check(m.aliasComparison.equal, 'native source and alias frames are pixel-identical');
    check(m.aliasResolvedText === 'Updated native text', 'alias follows an updated canonical source');
    check(m.aliasSourceId === m.sourceDefinition.id, 'alias retains the canonical source reference');
    check(m.dimensions.wide[0] === 1600 && m.dimensions.wide[1] === 900, 'wide native frame is 1600×900');
    check(m.dimensions.vertical[0] === 900 && m.dimensions.vertical[1] === 1600, 'vertical native frame is 900×1600');
    check(near(m.sourceRatio, m.targetRatio), 'native cross-aspect geometry preserves pixel aspect ratio');
    check(!m.instanceComparison.equal && m.instanceComparison.differentChannels > 0, 'per-instance rectangle/font edits change the rendered frame');
    check(m.firstFontSize !== m.secondFontSize && m.firstRect.x !== m.secondRect.x, 'rectangle and font overrides remain instance-local');
    check(m.instanceSourceUnchanged, 'native instance edits do not mutate the source definition');
    check(m.opacityOpen === 1 && m.opacityClosed === 0.2, 'native open/closed content opacity samples remain 1/0.2');
    check(m.opacityComparison.differentChannels > 0 && m.opacityMeanRedClosed < m.opacityMeanRedOpen, 'native closed frame visibly fades content');
    metrics.native = m;
  } finally {
    await context.close();
  }
}

async function crossAspectScenario(browser) {
  const { context, page } = await makePage(browser);
  try {
    await openCardsEditor(page);
    await addCardBlock(page, 'شکل');
    await page.locator('.card-canvas-library > summary').click();
    await click(page, 'ذخیرهٔ بلوک انتخابی به‌عنوان منبع');
    await page.getByLabel('نسبت قاب کارت').selectOption('vertical');
    await page.getByLabel('درج منبع قابل استفاده مجدد').selectOption({ label: 'شکل مشترک' });
    await page.waitForTimeout(150);
    await screenshot(page, 'reusable-vertical.png');

    const builder = builderOf(await downloadJson(page));
    const item = builder.reusableItems.find((entry) => entry.name === 'شکل مشترک');
    check(Boolean(item), 'shape source is available for cross-aspect review');
    const card = cardWithSource(builder, item.id);
    const inserted = card.blocks.filter((block) => block.sourceId === item.id).at(-1);
    const sourceFrame = item.sourceFrame;
    const sourceRect = item.definition.rect;
    const logical = card.open.frame.aspect === 'vertical' ? { width: 900, height: 1600 } : { width: 1600, height: 900 };
    const targetWidth = card.open.frame.width * logical.width;
    const targetHeight = card.open.frame.height * logical.height;
    // A reusable rectangle can be partial when overrides.rect exists. Merge
    // definition + overrides before doing any geometry calculation.
    const insertedRect = { ...item.definition.rect, ...(inserted.overrides?.rect ?? {}) };
    const sourceRatio = (sourceRect.width * sourceFrame.width) / (sourceRect.height * sourceFrame.height);
    const targetRatio = (insertedRect.width * targetWidth) / (insertedRect.height * targetHeight);
    check(card.open.frame.aspect === 'vertical', 'cross-aspect scenario uses a vertical card frame');
    check(near(sourceRatio, targetRatio), 'source and target preserve the same pixel aspect ratio');
    check(card.initial === 'closed', 'card initial playback state remains closed');
    check(card.open.contentOpacity === 1 && card.closed.contentOpacity === 0.2, 'open/closed content opacity remains 1/0.2');
    metrics.crossAspect = {
      aspect: card.open.frame.aspect,
      sourceFrame,
      sourceRect,
      insertedRect,
      sourceRatio,
      targetRatio,
      initial: card.initial,
      openContent: card.open.contentOpacity,
      closedContent: card.closed.contentOpacity,
    };
  } finally {
    await context.close();
  }
}

async function workspaceLayoutScenario(browser) {
  const { context, page } = await makePage(browser);
  try {
    await page.waitForFunction(() => localStorage.getItem('present-studio:project:v2'));
    await page.evaluate(() => document.fonts.ready);
    const rect = async (selector) => {
      const box = await page.locator(selector).boundingBox();
      if (!box) throw new Error(`missing rect: ${selector}`);
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    const sameRect = (a, b) => Boolean(a && b) &&
      near(a.x, b.x, 1) && near(a.y, b.y, 1) &&
      near(a.width, b.width, 1) && near(a.height, b.height, 1);
    const snapshot = async () => ({
      workspaceClass: await page.locator('.workspace').getAttribute('class'),
      grid: await page.locator('.workspace').evaluate((element) => getComputedStyle(element).gridTemplateColumns),
      sidebar: await rect('.sidebar'),
      frame: await rect('.stage-frame'),
      canvas: await rect('.stage-canvas'),
      stored: await page.evaluate(() => localStorage.getItem('present-studio.workspace-layout.v1')),
    });
    const dragHandle = async (dx) => {
      const handle = await page.locator('.panel-resize-handle').boundingBox();
      if (!handle) throw new Error('panel resize handle is missing');
      const x = handle.x + handle.width / 2;
      const y = handle.y + Math.min(100, handle.height / 2);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(300);
    };

    const initial = await snapshot();
    check(near(initial.sidebar.width, 372), 'workspace layout starts with the default panel width');
    check((await page.locator('.panel-resize-handle').count()) === 1, 'workspace layout exposes a dedicated panel resize handle');

    await dragHandle(-90);
    const docked = await snapshot();
    check(near(docked.sidebar.width, 462), 'docked panel can be resized by dragging its edge');
    check(docked.grid.startsWith('462px'), 'docked resize updates the workspace grid from the shared layout state');
    check(docked.stored?.includes('"panelWidth":462') && docked.stored?.includes('"panelWidthCustom":true'), 'custom panel width is persisted');

    await page.locator('.panel-handle').click();
    await page.waitForTimeout(300);
    const collapsed = await snapshot();
    check(collapsed.grid.startsWith('0px'), 'custom panel width does not override collapsed layout');

    const collapsedFrame = await page.locator('.stage-frame').boundingBox();
    if (!collapsedFrame) throw new Error('collapsed stage frame is missing');
    await page.mouse.dblclick(
      collapsedFrame.x + collapsedFrame.width * 0.72,
      collapsedFrame.y + collapsedFrame.height * 0.38,
      { delay: 0 },
    );
    await page.waitForTimeout(300);
    const floating = await snapshot();
    check(floating.workspaceClass?.includes('is-panel-floating'), 'double-click opens the floating workspace drawer');

    const floatingFrame = floating.frame;
    const floatingCanvas = floating.canvas;
    const floatingWidth = floating.sidebar.width;
    await dragHandle(-60);
    const floatingResized = await snapshot();
    check(near(floatingResized.sidebar.width, floatingWidth + 60), 'floating panel can also be resized manually');
    check(sameRect(floatingResized.frame, floatingFrame) && sameRect(floatingResized.canvas, floatingCanvas), 'floating panel resize keeps stage and canvas fixed');

    await page.locator('.panel-resize-handle').focus();
    await page.keyboard.press('Home');
    await page.waitForTimeout(300);
    const reset = await snapshot();
    check(near(reset.sidebar.width, 372) && reset.stored?.includes('"panelWidthCustom":false'), 'Home resets panel width and restores the responsive default');
    metrics.workspaceLayout = { initial, docked, collapsed, floating, floatingResized, reset };
  } finally {
    await context.close();
  }
}

let browser;
let browserVersion = 'unknown';
try {
  browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox'],
  });
  browserVersion = browser.version();
  await reusableTextScenario(browser);
  await aliasUiScenario(browser);
  const stageLayoutSides = [
    await stageLayoutScenario(browser, 0),
    await stageLayoutScenario(browser, 1),
  ];
  check(new Set(stageLayoutSides).size === 2, 'stage layout scenarios cover both drawer sides');
  await timelineLayoutScenario(browser);
  await workspaceLayoutScenario(browser);
  await cardInspectorLayoutScenario(browser, { width: 1440, height: 1000 });
  await cardInspectorLayoutScenario(browser, { width: 390, height: 844 });
  await nativeFrameScenario(browser);
  await crossAspectScenario(browser);
  const localErrorSummary = browserErrorCount === 0
    ? 'none'
    : `${browserErrorCount} error(s), samples: ${JSON.stringify(browserErrors.slice(0, 5))}`;
  check(browserErrorCount === 0, `local browser console/page/request errors: ${localErrorSummary}`);
  const report = {
    status: 'passed',
    baseUrl,
    browser: { version: browserVersion, executablePath },
    checkCount: checks.length,
    checks,
    metrics,
    screenshots,
    mockedExternalTiles,
    externalAssetErrors: Object.fromEntries(externalAssetErrors),
    externalAssetErrorSamples,
    localErrorCount: browserErrorCount,
    errors: browserErrors,
  };
  const reportPath = path.join(outputDir, 'report.json');
  await writeFile(reportPath, JSON.stringify(report, null, 2), 'utf8');
  console.log(`\nBrowser QA passed: ${checks.length} checks`);
  console.log(`Report: ${reportPath}`);
} catch (error) {
  const reportPath = path.join(outputDir, 'report.json');
  await writeFile(reportPath, JSON.stringify({
    status: 'failed',
    baseUrl,
    browser: { version: browserVersion, executablePath },
    checkCount: checks.length,
    checks,
    metrics,
    screenshots,
    mockedExternalTiles,
    externalAssetErrors: Object.fromEntries(externalAssetErrors),
    externalAssetErrorSamples,
    localErrorCount: browserErrorCount,
    errors: browserErrors,
    failure: String(error),
  }, null, 2), 'utf8').catch(() => undefined);
  console.error(`Browser QA failed: ${String(error)}`);
  console.error(`Report: ${reportPath}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
}
