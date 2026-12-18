import test from 'node:test';
import assert from 'node:assert/strict';
import {Style} from '@capacitor/status-bar';
import {
  STATUS_BAR_BACKGROUND_COLOR,
  configureNativeStatusBar,
} from './statusBar';

test('configureNativeStatusBar skips native calls on Web/PWA', async () => {
  const calls: string[] = [];
  const res = await configureNativeStatusBar({
    isNativePlatform: () => false,
    statusBar: {
      setOverlaysWebView: async () => {
        calls.push('overlay');
      },
      setBackgroundColor: async () => {
        calls.push('bg');
      },
      setStyle: async () => {
        calls.push('style');
      },
    },
  });

  assert.equal(res.applied, false);
  assert.deepEqual(calls, []);
});

test('configureNativeStatusBar disables overlay, sets maroon bg, and sets light icons (Style.Dark) on native', async () => {
  const recorded: Record<string, unknown> = {};
  const res = await configureNativeStatusBar({
    isNativePlatform: () => true,
    statusBar: {
      setOverlaysWebView: async (opts) => {
        recorded.overlay = opts.overlay;
      },
      setBackgroundColor: async (opts) => {
        recorded.color = opts.color;
      },
      setStyle: async (opts) => {
        recorded.style = opts.style;
      },
    },
  });

  assert.equal(res.applied, true);
  assert.equal(recorded.overlay, false);
  assert.equal(recorded.color, STATUS_BAR_BACKGROUND_COLOR);
  assert.equal(recorded.style, Style.Dark);
});

test('configureNativeStatusBar stays resilient even if Android 15 rejects setBackgroundColor', async () => {
  let styleApplied = false;
  const res = await configureNativeStatusBar({
    isNativePlatform: () => true,
    statusBar: {
      setOverlaysWebView: async () => {
        throw new Error('Not available on Android 15+');
      },
      setBackgroundColor: async () => {
        throw new Error('Not available on Android 15+');
      },
      setStyle: async () => {
        styleApplied = true;
      },
    },
  });

  assert.equal(res.applied, true);
  assert.equal(styleApplied, true);
});
