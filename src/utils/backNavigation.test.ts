import assert from 'node:assert/strict';
import test from 'node:test';
import {createBackNavigationController, type HistoryAdapter} from './backNavigation.ts';

function createFakeHistoryEnv() {
  const entries: unknown[] = [{initial: true}];
  let index = 0;
  let onPop: (() => void) | null = null;
  const scheduled: Array<() => void> = [];

  const adapter: HistoryAdapter = {
    pushState(data) {
      entries.splice(index + 1);
      entries.push(data);
      index = entries.length - 1;
    },
    replaceState(data) {
      entries[index] = data;
    },
    go(delta) {
      index = Math.max(0, Math.min(entries.length - 1, index + delta));
      onPop?.();
    },
  };

  const controller = createBackNavigationController(adapter, (fn) => {
    scheduled.push(fn);
  });
  onPop = () => controller.handlePopState();

  const flushMicrotasks = () => {
    while (scheduled.length > 0) {
      const fn = scheduled.shift()!;
      fn();
    }
  };

  const pressPhoneBack = () => {
    if (index > 0) {
      index -= 1;
    }
    return controller.handlePopState();
  };

  return {
    controller,
    getHistoryLength: () => index + 1,
    flushMicrotasks,
    pressPhoneBack,
  };
}

test('Preview Back returns to Edit without exiting app, and Popup Back closes only Popup first', () => {
  const env = createFakeHistoryEnv();
  const {controller} = env;

  let activeTab: 'home' | 'schedule' = 'schedule';
  let mode: 'edit' | 'preview' = 'preview';
  let popupOpen = true;

  const removeTab = controller.pushLayer(() => {
    activeTab = 'home';
  });
  const removePreview = controller.pushLayer(() => {
    mode = 'edit';
  });
  const removePopup = controller.pushLayer(() => {
    popupOpen = false;
  });

  assert.equal(env.getHistoryLength(), 4);
  assert.equal(controller.getDepth(), 3);

  // 1st Phone Back closes ONLY popup, keeping preview screen open
  assert.equal(env.pressPhoneBack(), true);
  assert.equal(popupOpen, false);
  assert.equal(mode, 'preview');
  assert.equal(activeTab, 'schedule');
  removePopup(); // React cleanup after popup closed via popstate
  env.flushMicrotasks();
  assert.equal(env.getHistoryLength(), 3);

  // 2nd Phone Back closes Preview -> returns to Schedule Edit screen
  assert.equal(env.pressPhoneBack(), true);
  assert.equal(mode, 'edit');
  assert.equal(activeTab, 'schedule');
  removePreview();
  env.flushMicrotasks();
  assert.equal(env.getHistoryLength(), 2);

  // 3rd Phone Back returns from Schedule Edit -> Home
  assert.equal(env.pressPhoneBack(), true);
  assert.equal(activeTab, 'home');
  removeTab();
  env.flushMicrotasks();
  assert.equal(env.getHistoryLength(), 1);
  assert.equal(controller.getDepth(), 0);
});

test('In-app Back button keeps browser history clean so subsequent Phone Back works identically', () => {
  const env = createFakeHistoryEnv();
  const {controller} = env;

  let activeTab: 'home' | 'schedule' = 'schedule';
  let mode: 'edit' | 'preview' = 'preview';

  const removeTab = controller.pushLayer(() => {
    activeTab = 'home';
  });
  const removePreview = controller.pushLayer(() => {
    mode = 'edit';
  });

  assert.equal(env.getHistoryLength(), 3);

  // User taps in-app "Back to Edit"
  mode = 'edit';
  removePreview();
  env.flushMicrotasks();

  assert.equal(mode, 'edit');
  assert.equal(env.getHistoryLength(), 2);
  assert.equal(controller.getDepth(), 1);

  // Subsequent Phone Back goes cleanly to Home (does NOT exit or double-pop)
  assert.equal(env.pressPhoneBack(), true);
  assert.equal(activeTab, 'home');
  removeTab();
  env.flushMicrotasks();
  assert.equal(env.getHistoryLength(), 1);
});

test('Closing popup and preview in same commit collapses history cleanly via single go(-2)', () => {
  const env = createFakeHistoryEnv();
  const {controller} = env;

  const removeTab = controller.pushLayer(() => {});
  const removePreview = controller.pushLayer(() => {});
  const removePopup = controller.pushLayer(() => {});

  assert.equal(env.getHistoryLength(), 4);
  removePopup();
  removePreview();
  env.flushMicrotasks();

  assert.equal(env.getHistoryLength(), 2);
  assert.equal(controller.getDepth(), 1);
  assert.equal(controller.getPendingPopCount(), 0);

  removeTab();
  env.flushMicrotasks();
  assert.equal(env.getHistoryLength(), 1);
});

test('Closing one modal and opening another in same tick uses replaceState without queueing back', () => {
  const env = createFakeHistoryEnv();
  const {controller} = env;

  let modalBClosed = false;
  const removeA = controller.pushLayer(() => {});
  assert.equal(env.getHistoryLength(), 2);

  removeA();
  const removeB = controller.pushLayer(() => {
    modalBClosed = true;
  });
  env.flushMicrotasks();

  assert.equal(env.getHistoryLength(), 2);
  assert.equal(controller.getDepth(), 1);
  assert.equal(env.pressPhoneBack(), true);
  assert.equal(modalBClosed, true);
  removeB();
  env.flushMicrotasks();
  assert.equal(env.getHistoryLength(), 1);
});
