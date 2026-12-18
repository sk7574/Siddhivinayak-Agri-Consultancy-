export type MainTab = 'home' | 'products' | 'schedule' | 'history' | 'settings';

export interface NavTabItem {
  id: MainTab;
  label: string;
}

export const MAIN_TABS: readonly NavTabItem[] = [
  {id: 'home', label: 'Home'},
  {id: 'products', label: 'Products'},
  {id: 'schedule', label: 'Schedule'},
  {id: 'history', label: 'History'},
  {id: 'settings', label: 'Settings'},
] as const;
