import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canUploadNewTemplate,
  DEFAULT_HEADER_TOP_PERCENT,
  DEFAULT_SCHEDULE_FONT_PERCENT,
  MAX_TEMPLATE_BYTES,
  normalizeSliderLockSettings,
  TEMPLATE_KEY,
  validateTemplateFileMeta,
  type TemplateRecord,
} from './templateLogic';

test('canUploadNewTemplate allows upload only when no template exists', () => {
  assert.equal(canUploadNewTemplate(null), true);

  const existing: TemplateRecord = {
    id: TEMPLATE_KEY,
    fileName: 'letterhead.png',
    mimeType: 'image/png',
    dataUrl: 'data:image/png;base64,AAA',
    width: 1240,
    height: 1754,
    headerTopPercent: 22,
    updatedAt: 1700000000000,
  };
  assert.equal(canUploadNewTemplate(existing), false);
});

test('validateTemplateFileMeta validates image MIME type and size', () => {
  assert.equal(
    validateTemplateFileMeta({name: 'doc.pdf', type: 'application/pdf', size: 1024}),
    'Please select a valid image file (PNG, JPG, or WebP) for the A4 template.'
  );
  assert.equal(
    validateTemplateFileMeta({name: 'empty.png', type: 'image/png', size: 0}),
    'The selected image file is empty.'
  );
  assert.equal(
    validateTemplateFileMeta({
      name: 'huge.png',
      type: 'image/png',
      size: MAX_TEMPLATE_BYTES + 1,
    }),
    'Template image must be 15 MB or smaller.'
  );
  assert.equal(
    validateTemplateFileMeta({name: 'a4-royal.png', type: 'image/png', size: 512000}),
    null
  );
});

test('normalizeSliderLockSettings persists locked states and works with or without template fallback', () => {
  const defaults = normalizeSliderLockSettings(null);
  assert.deepEqual(defaults, {
    fontPercent: DEFAULT_SCHEDULE_FONT_PERCENT,
    fontLocked: false,
    startPositionPercent: DEFAULT_HEADER_TOP_PERCENT,
    startPositionLocked: false,
  });

  const fromTemplateFallback = normalizeSliderLockSettings({fontLocked: true, fontPercent: 165}, 34);
  assert.deepEqual(fromTemplateFallback, {
    fontPercent: 165,
    fontLocked: true,
    startPositionPercent: 34,
    startPositionLocked: false,
  });

  const lockedWithoutTemplate = normalizeSliderLockSettings({
    fontPercent: 250,
    fontLocked: true,
    startPositionPercent: 22,
    startPositionLocked: true,
  });
  assert.deepEqual(lockedWithoutTemplate, {
    fontPercent: 200,
    fontLocked: true,
    startPositionPercent: 22,
    startPositionLocked: true,
  });
});
