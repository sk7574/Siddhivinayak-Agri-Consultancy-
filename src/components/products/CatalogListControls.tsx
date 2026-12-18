import React from 'react';
import {Search, X} from 'lucide-react';
import type {ProductSortFilter} from '../../utils/productLogic';

interface CatalogListControlsProps {
  idPrefix: string;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  sortBy: ProductSortFilter;
  onSortChange: (val: ProductSortFilter) => void;
  searchPlaceholder: string;
  accentColor: 'maroon' | 'emerald';
}

const SORT_OPTIONS: ReadonlyArray<{value: ProductSortFilter; label: string}> = [
  {value: 'az', label: 'A-Z'},
  {value: 'za', label: 'Z-A'},
  {value: 'recent_added', label: 'Recently Added'},
  {value: 'recent_used', label: 'Recently Used'},
];

export const CatalogListControls: React.FC<CatalogListControlsProps> = ({
  idPrefix,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  searchPlaceholder,
  accentColor,
}) => {
  const activeFilterBg =
    accentColor === 'maroon'
      ? 'border-[#5C0A1E] bg-[#5C0A1E] text-[#FFF8EC]'
      : 'border-[#0B3D2E] bg-[#0B3D2E] text-[#FFF8EC]';
  const focusBorder =
    accentColor === 'maroon' ? 'focus:border-[#5C0A1E]' : 'focus:border-[#0B3D2E]';

  return (
    <div className="mt-4 space-y-3">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2B2118]/50"
          aria-hidden="true"
        />
        <input
          id={`${idPrefix}-search`}
          data-testid={`${idPrefix}-search-input`}
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className={`min-h-[44px] w-full rounded-xl border border-[#E8D5A3] bg-[#FFF8EC]/60 py-2 pl-10 pr-10 text-sm text-[#2B2118] placeholder:text-[#2B2118]/45 focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C9A227]/40 ${focusBorder}`}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#2B2118]/60 hover:bg-[#E8D5A3]/50 hover:text-[#2B2118]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label={`${idPrefix} sort filters`}
        className="flex flex-wrap gap-2"
      >
        {SORT_OPTIONS.map((option) => {
          const isActive = sortBy === option.value;
          return (
            <button
              key={option.value}
              type="button"
              data-testid={`${idPrefix}-filter-${option.value}`}
              aria-pressed={isActive}
              onClick={() => onSortChange(option.value)}
              className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? activeFilterBg
                  : 'border-[#E8D5A3] bg-[#FFF8EC] text-[#2B2118] hover:bg-[#E8D5A3]/40'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
