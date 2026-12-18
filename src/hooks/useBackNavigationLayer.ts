import {useEffect, useRef} from 'react';
import {getSharedBackController} from '../utils/backNavigation';

/**
 * Registers an active UI layer (modal, preview screen, or sub-tab) onto the shared
 * LIFO back-navigation stack so phone/browser Back closes only the top-most layer.
 */
export function useBackNavigationLayer(isOpen: boolean, onBack: () => void): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!isOpen) return;
    const controller = getSharedBackController();
    const cleanup = controller.pushLayer(() => {
      onBackRef.current();
    });
    return cleanup;
  }, [isOpen]);
}
