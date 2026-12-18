export interface HistoryAdapter {
  pushState: (data: unknown, unused: string, url?: string | URL | null) => void;
  replaceState: (data: unknown, unused: string, url?: string | URL | null) => void;
  go: (delta: number) => void;
}

export interface BackLayerEntry {
  id: number;
  onBack: () => void;
}

export interface BackNavigationController {
  pushLayer: (onBack: () => void) => () => void;
  handlePopState: () => boolean;
  getDepth: () => number;
  getPendingPopCount: () => number;
}

export function createBackNavigationController(
  historyAdapter: HistoryAdapter,
  scheduleMicrotask: (fn: () => void) => void = (fn) => queueMicrotask(fn)
): BackNavigationController {
  let nextId = 1;
  const stack: BackLayerEntry[] = [];
  let queuedHistoryPops = 0;
  let flushScheduled = false;
  let pendingProgrammaticPops = 0;

  const flushQueuedPops = () => {
    flushScheduled = false;
    if (queuedHistoryPops <= 0) return;
    const delta = -queuedHistoryPops;
    queuedHistoryPops = 0;
    pendingProgrammaticPops += 1;
    try {
      historyAdapter.go(delta);
    } catch {
      pendingProgrammaticPops = Math.max(0, pendingProgrammaticPops - 1);
    }
  };

  const scheduleHistoryPop = () => {
    queuedHistoryPops += 1;
    if (!flushScheduled) {
      flushScheduled = true;
      scheduleMicrotask(flushQueuedPops);
    }
  };

  const pushLayer = (onBack: () => void): (() => void) => {
    const id = nextId++;
    stack.push({id, onBack});

    if (queuedHistoryPops > 0) {
      queuedHistoryPops -= 1;
      try {
        historyAdapter.replaceState({__sacBackId: id}, '');
      } catch {
        // Ignore history restrictions in sandboxed iframes
      }
    } else {
      try {
        historyAdapter.pushState({__sacBackId: id}, '');
      } catch {
        // Ignore history restrictions in sandboxed iframes
      }
    }

    return () => {
      const idx = stack.findIndex((entry) => entry.id === id);
      if (idx === -1) {
        // Already popped by browser/phone back button
        return;
      }
      stack.splice(idx, 1);
      scheduleHistoryPop();
    };
  };

  const handlePopState = (): boolean => {
    if (pendingProgrammaticPops > 0) {
      pendingProgrammaticPops -= 1;
      return false;
    }

    const top = stack.pop();
    if (!top) {
      return false;
    }

    top.onBack();
    return true;
  };

  return {
    pushLayer,
    handlePopState,
    getDepth: () => stack.length,
    getPendingPopCount: () => pendingProgrammaticPops,
  };
}

let sharedController: BackNavigationController | null = null;
let popstateBound = false;

export function getSharedBackController(): BackNavigationController {
  if (sharedController) {
    return sharedController;
  }

  const adapter: HistoryAdapter =
    typeof window !== 'undefined' && window.history
      ? {
          pushState: (data, unused, url) => window.history.pushState(data, unused, url),
          replaceState: (data, unused, url) => window.history.replaceState(data, unused, url),
          go: (delta) => window.history.go(delta),
        }
      : {
          pushState: () => {},
          replaceState: () => {},
          go: () => {},
        };

  sharedController = createBackNavigationController(adapter);

  if (typeof window !== 'undefined' && !popstateBound) {
    popstateBound = true;
    window.addEventListener('popstate', () => {
      sharedController?.handlePopState();
    });
  }

  return sharedController;
}
