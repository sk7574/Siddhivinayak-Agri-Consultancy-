import {Capacitor} from '@capacitor/core';
import {StatusBar, Style} from '@capacitor/status-bar';

export const STATUS_BAR_BACKGROUND_COLOR = '#5C0A1E';

export interface StatusBarAdapter {
  setOverlaysWebView: (options: {overlay: boolean}) => Promise<void>;
  setBackgroundColor: (options: {color: string}) => Promise<void>;
  setStyle: (options: {style: Style}) => Promise<void>;
}

export interface ConfigureStatusBarDeps {
  isNativePlatform: () => boolean;
  statusBar: StatusBarAdapter;
}

export interface ConfigureStatusBarResult {
  applied: boolean;
}

export async function configureNativeStatusBar(
  deps: ConfigureStatusBarDeps = {
    isNativePlatform: () => Capacitor.isNativePlatform(),
    statusBar: StatusBar,
  }
): Promise<ConfigureStatusBarResult> {
  if (!deps.isNativePlatform()) {
    return {applied: false};
  }

  await Promise.allSettled([
    deps.statusBar.setOverlaysWebView({overlay: false}),
    deps.statusBar.setBackgroundColor({color: STATUS_BAR_BACKGROUND_COLOR}),
    // Style.Dark renders light/white status bar icons on dark maroon (#5C0A1E)
    deps.statusBar.setStyle({style: Style.Dark}),
  ]);

  return {applied: true};
}
