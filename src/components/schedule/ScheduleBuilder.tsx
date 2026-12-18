import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarPlus,
  Droplets,
  Eye,
  Layers,
  RotateCcw,
  Sprout,
  Trash2,
  User,
} from 'lucide-react';
import {RoyalProductPicker} from './RoyalProductPicker';
import {ScheduleA4Preview} from './ScheduleA4Preview';
import {getAllBasalDoses, getAllProducts} from '../../db/storage';
import {formatSmartDose, type ProductRecord} from '../../utils/productLogic';
import {
  addNextDateBlock,
  addProductToDateBlock,
  createInitialScheduleDraft,
  filterStrictCategoryProducts,
  formatCalendarDateForInput,
  getDateBlockChannelItems,
  getLineDisplayDose,
  getScheduleCategoryLabel,
  getScheduleSummary,
  hasScheduleCategoryProgress,
  isLineDoseModified,
  isLineDoseValid,
  normalizeScheduleDateDisplay,
  removeDateBlock,
  removeLineFromDraft,
  resetLineDoseToOriginal,
  switchScheduleCategoryAndClear,
  updateDateBlockText,
  updateLineTemporaryDose,
  validateScheduleBeforePreview,
  type LineScope,
  type ScheduleCategory,
  type ScheduleDraft,
  type ScheduleLineItem,
} from '../../utils/scheduleLogic';

interface ScheduleLineRowProps {
  item: ScheduleLineItem;
  onDoseChange: (raw: string) => void;
  onReset: () => void;
  onRemove: () => void;
}

const ScheduleLineRow: React.FC<ScheduleLineRowProps> = ({
  item,
  onDoseChange,
  onReset,
  onRemove,
}) => {
  const modified = isLineDoseModified(item);
  const valid = isLineDoseValid(item);
  const baseUnitHint = item.formulation === 'Powder' ? 'GM' : 'ML';

  return (
    <li className="py-3 first:pt-1 last:pb-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 flex-1 break-words text-sm sm:text-base font-semibold text-[#2B2118]">
          {item.name}
        </span>
        <span className="shrink-0 whitespace-nowrap text-sm sm:text-base font-bold tabular-nums text-[#5C0A1E]">
          {getLineDisplayDose(item)}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#2B2118]/75">
            <span>Dose ({baseUnitHint}):</span>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={item.doseRaw}
              onChange={(e) => onDoseChange(e.target.value)}
              aria-label={`Temporary dose for ${item.name}`}
              className="w-24 rounded-lg border border-[#E8D5A3] bg-[#FFF8EC] px-2.5 py-1.5 text-xs sm:text-sm font-semibold tabular-nums text-[#2B2118] focus:border-[#5C0A1E] focus:outline-none"
            />
          </label>

          {modified && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E8D5A3] bg-[#FFF8EC] px-2 py-1 text-xs font-medium text-[#0B3D2E] hover:border-[#0B3D2E]"
              title={`Restore original dose (${formatSmartDose(item.originalDoseValue, item.formulation)})`}
            >
              <RotateCcw className="h-3 w-3 shrink-0" />
              <span>Reset ({formatSmartDose(item.originalDoseValue, item.formulation)})</span>
            </button>
          )}

          {!valid && (
            <span className="text-xs font-medium text-[#5C0A1E]">Enter dose &gt; 0</span>
          )}
        </div>

        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${item.name}`}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#5C0A1E]/80 transition-colors hover:bg-[#5C0A1E]/10 hover:text-[#5C0A1E]"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" />
          <span>Remove</span>
        </button>
      </div>
    </li>
  );
};

export const ScheduleBuilder: React.FC = () => {
  const idCounterRef = useRef(1);
  const nextId = (prefix: string) => {
    idCounterRef.current += 1;
    return `${prefix}_${Date.now()}_${idCounterRef.current}`;
  };

  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [draft, setDraft] = useState<ScheduleDraft>(() => createInitialScheduleDraft('date_initial_1'));
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [basalDoses, setBasalDoses] = useState<ProductRecord[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pendingCategorySwitch, setPendingCategorySwitch] = useState<ScheduleCategory | null>(null);

  useEffect(() => {
    let active = true;
    const loadCatalogs = async () => {
      try {
        const [loadedProducts, loadedBasal] = await Promise.all([
          getAllProducts(),
          getAllBasalDoses(),
        ]);
        if (active) {
          setProducts(loadedProducts);
          setBasalDoses(loadedBasal);
        }
      } catch {
        if (active) {
          setLoadError('Unable to load saved Products and Basal Doses from device storage.');
        }
      } finally {
        if (active) {
          setLoadingCatalog(false);
        }
      }
    };
    void loadCatalogs();
    return () => {
      active = false;
    };
  }, []);

  const handleCategoryClick = (nextCategory: ScheduleCategory) => {
    setValidationError(null);
    if (draft.category === nextCategory) return;

    if (draft.category !== null && hasScheduleCategoryProgress(draft)) {
      setPendingCategorySwitch(nextCategory);
      return;
    }

    setDraft((prev) => ({...prev, category: nextCategory}));
  };

  const confirmCategorySwitch = () => {
    if (!pendingCategorySwitch) return;
    setDraft((prev) => switchScheduleCategoryAndClear(prev, pendingCategorySwitch, nextId('date')));
    setPendingCategorySwitch(null);
    setValidationError(null);
  };

  const handleOpenPreview = () => {
    const check = validateScheduleBeforePreview(draft);
    if (!check.ok) {
      setValidationError(check.error);
      setMode('edit');
      return;
    }
    setValidationError(null);
    setMode('preview');
  };

  const handleSelectDateProduct = (dateId: string, product: ProductRecord) => {
    if (!draft.category) return;
    setDraft((prev) =>
      addProductToDateBlock(prev, dateId, draft.category!, product, nextId('line'))
    );
  };

  const handleDoseChange = (scope: LineScope, lineId: string, raw: string) => {
    setDraft((prev) => updateLineTemporaryDose(prev, scope, lineId, raw));
  };

  const handleResetDose = (scope: LineScope, lineId: string) => {
    setDraft((prev) => resetLineDoseToOriginal(prev, scope, lineId));
  };

  const handleRemoveLine = (scope: LineScope, lineId: string) => {
    setDraft((prev) => removeLineFromDraft(prev, scope, lineId));
  };

  const handleResetSchedule = () => {
    setDraft(createInitialScheduleDraft(nextId('date'), null));
    setValidationError(null);
  };

  const summary = getScheduleSummary(draft);
  const strictCategoryProducts = filterStrictCategoryProducts(
    products,
    basalDoses,
    draft.category
  );

  const selectedCount =
    draft.category === 'spray'
      ? summary.sprayCount
      : draft.category === 'basal'
        ? summary.basalCount
        : draft.category === 'drip'
          ? summary.dripCount
          : 0;

  return (
    <>
      <div className="space-y-5">
        {/* Mode Switcher: Selection vs A4 Preview */}
        <div
          role="tablist"
          aria-label="Schedule builder steps"
          className="grid grid-cols-2 rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-1.5 shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'edit'}
            onClick={() => setMode('edit')}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              mode === 'edit'
                ? 'bg-[#5C0A1E] text-[#FFF8EC] shadow-sm'
                : 'text-[#5C0A1E] hover:bg-[#FFF8EC]'
            }`}
          >
            1. Select Products
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'preview'}
            onClick={handleOpenPreview}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              mode === 'preview'
                ? 'bg-[#5C0A1E] text-[#FFF8EC] shadow-sm'
                : 'text-[#5C0A1E] hover:bg-[#FFF8EC]'
            }`}
          >
            2. A4 Preview
          </button>
        </div>

        {mode === 'preview' ? (
          <ScheduleA4Preview draft={draft} onBackToEdit={() => setMode('edit')} />
        ) : (
          <>
            {/* Farmer Details & Mandatory Category Selection Card */}
            <section
              aria-labelledby="schedule-farmer-heading"
              className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#5C0A1E] text-[#E8D5A3]">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="schedule-farmer-heading"
                    className="font-display text-xl font-bold text-[#5C0A1E]"
                  >
                    Create Farmer Schedule
                  </h2>
                  <p className="text-xs sm:text-sm text-[#2B2118]/75">
                    Enter farmer name, choose one schedule category, then add dates and products.
                  </p>
                </div>
              </div>

              {loadError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[#5C0A1E]/25 bg-[#5C0A1E]/10 px-4 py-3 text-sm text-[#5C0A1E]"
                >
                  {loadError}
                </div>
              )}

              {validationError && (
                <div
                  role="alert"
                  data-testid="schedule-preview-error"
                  className="mt-4 flex items-start gap-2 rounded-xl border-2 border-[#5C0A1E]/40 bg-[#5C0A1E]/10 px-4 py-3 text-sm font-semibold text-[#5C0A1E]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              <div className="mt-5">
                <label
                  htmlFor="farmer-name-input"
                  className="block text-sm font-semibold text-[#5C0A1E]"
                >
                  Farmer Name (Required)
                </label>
                <input
                  id="farmer-name-input"
                  type="text"
                  value={draft.farmerName}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setDraft((prev) => ({...prev, farmerName: nextName}));
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="e.g. Ramesh Patil (Plot No. 2)"
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#E8D5A3] bg-[#FFF8EC] px-4 py-2.5 text-sm sm:text-base text-[#2B2118] placeholder:text-[#2B2118]/45 focus:border-[#5C0A1E] focus:outline-none"
                />
              </div>

              {/* Mandatory 3 Category Selection Buttons */}
              <div className="mt-5">
                <span className="block text-sm font-semibold text-[#5C0A1E]">
                  Schedule Category (Required)
                </span>
                <div
                  role="group"
                  aria-label="Schedule category"
                  className="mt-2 grid grid-cols-3 gap-2"
                >
                  <button
                    type="button"
                    data-testid="schedule-category-spray"
                    aria-pressed={draft.category === 'spray'}
                    onClick={() => handleCategoryClick('spray')}
                    className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                      draft.category === 'spray'
                        ? 'border-[#5C0A1E] bg-[#5C0A1E] text-[#FFF8EC] shadow-sm'
                        : 'border-[#E8D5A3] bg-[#FFF8EC] text-[#2B2118] hover:border-[#C9A227] hover:bg-[#E8D5A3]/35'
                    }`}
                  >
                    <Droplets className="h-4 w-4 shrink-0" />
                    <span>Spray</span>
                  </button>

                  <button
                    type="button"
                    data-testid="schedule-category-basal"
                    aria-pressed={draft.category === 'basal'}
                    onClick={() => handleCategoryClick('basal')}
                    className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                      draft.category === 'basal'
                        ? 'border-[#0B3D2E] bg-[#0B3D2E] text-[#FFF8EC] shadow-sm'
                        : 'border-[#E8D5A3] bg-[#FFF8EC] text-[#2B2118] hover:border-[#C9A227] hover:bg-[#E8D5A3]/35'
                    }`}
                  >
                    <Layers className="h-4 w-4 shrink-0" />
                    <span>Basal Dose</span>
                  </button>

                  <button
                    type="button"
                    data-testid="schedule-category-drip"
                    aria-pressed={draft.category === 'drip'}
                    onClick={() => handleCategoryClick('drip')}
                    className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                      draft.category === 'drip'
                        ? 'border-[#0B3D2E] bg-[#0B3D2E] text-[#FFF8EC] shadow-sm'
                        : 'border-[#E8D5A3] bg-[#FFF8EC] text-[#2B2118] hover:border-[#C9A227] hover:bg-[#E8D5A3]/35'
                    }`}
                  >
                    <Sprout className="h-4 w-4 shrink-0" />
                    <span>Drip</span>
                  </button>
                </div>
              </div>
            </section>

            {draft.category === null ? (
              <section
                data-testid="select-category-prompt"
                className="rounded-2xl border border-[#C9A227]/70 bg-[#FFF8EC] p-5 text-center shadow-sm"
              >
                <p className="text-sm font-semibold text-[#5C0A1E]">
                  Select Spray, Basal Dose, or Drip above to add date-wise products.
                </p>
                <p className="mt-1 text-xs text-[#2B2118]/75">
                  Each schedule belongs strictly to one selected category.
                </p>
              </section>
            ) : (
              <>
                {/* Date Blocks — Only Active Single Category Section Shown */}
                {draft.dates.map((dateBlock, index) => {
                  const dateItems = getDateBlockChannelItems(dateBlock, draft.category!);
                  const isSpray = draft.category === 'spray';
                  const isBasal = draft.category === 'basal';

                  const sectionTitle = isSpray
                    ? 'Spray Products'
                    : isBasal
                      ? 'Basal Dose Products'
                      : 'Drip Products';

                  const sectionUnitHint = isSpray
                    ? 'For 200 Litre Water'
                    : isBasal
                      ? 'Basal Schedule'
                      : 'Per Acre';

                  const pickerTriggerLabel = isSpray
                    ? 'Select Spray product to add...'
                    : isBasal
                      ? 'Select Basal Dose to add...'
                      : 'Select Drip product to add...';

                  const emptyDateText = isSpray
                    ? 'No spray products selected for this date yet.'
                    : isBasal
                      ? 'No basal doses selected for this date yet.'
                      : 'No drip products selected for this date yet.';

                  return (
                    <section
                      key={dateBlock.id}
                      aria-labelledby={`date-block-heading-${dateBlock.id}`}
                      className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-[#E8D5A3]/75 pb-3">
                        <h3
                          id={`date-block-heading-${dateBlock.id}`}
                          className="font-display text-lg font-bold text-[#5C0A1E]"
                        >
                          Date {index + 1}
                          {dateBlock.dateText.trim() ? ` — ${dateBlock.dateText.trim()}` : ''}
                        </h3>
                        {draft.dates.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setDraft((prev) => removeDateBlock(prev, dateBlock.id))}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#5C0A1E]/25 bg-[#FFF8EC] px-3 py-1.5 text-xs font-semibold text-[#5C0A1E] hover:bg-[#5C0A1E] hover:text-[#FFF8EC] transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Remove Date</span>
                          </button>
                        )}
                      </div>

                      {/* Single Date Box: Manual Input + Inline Calendar Icon */}
                      <div className="mt-4">
                        <label
                          htmlFor={`date-text-${dateBlock.id}`}
                          className="block text-sm font-semibold text-[#2B2118]"
                        >
                          Schedule Date (type manually or tap calendar icon)
                        </label>
                        <div data-testid="single-date-field" className="relative mt-1.5">
                          <input
                            id={`date-text-${dateBlock.id}`}
                            type="text"
                            value={dateBlock.dateText}
                            onChange={(e) =>
                              setDraft((prev) =>
                                updateDateBlockText(prev, dateBlock.id, e.target.value)
                              )
                            }
                            onBlur={(e) => {
                              const formatted = normalizeScheduleDateDisplay(e.target.value);
                              if (formatted !== e.target.value) {
                                setDraft((prev) =>
                                  updateDateBlockText(prev, dateBlock.id, formatted)
                                );
                              }
                            }}
                            placeholder="e.g. 18 Dec 2026"
                            className="min-h-[46px] w-full rounded-xl border border-[#E8D5A3] bg-[#FFF8EC] py-2.5 pl-4 pr-12 text-sm text-[#2B2118] placeholder:text-[#2B2118]/45 focus:border-[#5C0A1E] focus:outline-none"
                          />
                          <div
                            className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#5C0A1E] transition-colors hover:bg-[#E8D5A3]/45"
                            title="Open calendar picker"
                          >
                            <Calendar
                              className="pointer-events-none h-5 w-5"
                              aria-hidden="true"
                            />
                            <input
                              type="date"
                              aria-label={`Pick calendar date for Date ${index + 1}`}
                              onChange={(e) => {
                                if (e.target.value) {
                                  setDraft((prev) =>
                                    updateDateBlockText(
                                      prev,
                                      dateBlock.id,
                                      formatCalendarDateForInput(e.target.value)
                                    )
                                  );
                                }
                              }}
                              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Single Selected Category Section Only */}
                      <div
                        data-testid={`date-${draft.category}-section`}
                        className="mt-5 rounded-xl border border-[#E8D5A3]/80 bg-[#FFF8EC]/55 p-4"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {isSpray ? (
                              <Droplets className="h-4 w-4 shrink-0 text-[#5C0A1E]" />
                            ) : isBasal ? (
                              <Layers className="h-4 w-4 shrink-0 text-[#0B3D2E]" />
                            ) : (
                              <Sprout className="h-4 w-4 shrink-0 text-[#0B3D2E]" />
                            )}
                            <h4
                              className={`font-display text-base font-bold ${
                                isSpray ? 'text-[#5C0A1E]' : 'text-[#0B3D2E]'
                              }`}
                            >
                              {sectionTitle}
                            </h4>
                          </div>
                          <span className="text-xs font-semibold text-[#2B2118]/75 whitespace-nowrap">
                            {sectionUnitHint}
                          </span>
                        </div>

                        <div className="mt-3">
                          <RoyalProductPicker
                            category={draft.category!}
                            strictProducts={strictCategoryProducts}
                            loading={loadingCatalog}
                            triggerLabel={pickerTriggerLabel}
                            triggerAriaLabel={`Add ${getScheduleCategoryLabel(draft.category)} product for Date ${index + 1}`}
                            onSelect={(product) => handleSelectDateProduct(dateBlock.id, product)}
                          />
                        </div>

                        {dateItems.length === 0 ? (
                          <p className="mt-3 text-xs text-[#2B2118]/60">{emptyDateText}</p>
                        ) : (
                          <ul className="mt-3 divide-y divide-[#E8D5A3]/70">
                            {dateItems.map((item) => (
                              <ScheduleLineRow
                                key={item.lineId}
                                item={item}
                                onDoseChange={(raw) =>
                                  handleDoseChange(
                                    {kind: 'date', dateId: dateBlock.id, channel: draft.category!},
                                    item.lineId,
                                    raw
                                  )
                                }
                                onReset={() =>
                                  handleResetDose(
                                    {kind: 'date', dateId: dateBlock.id, channel: draft.category!},
                                    item.lineId
                                  )
                                }
                                onRemove={() =>
                                  handleRemoveLine(
                                    {kind: 'date', dateId: dateBlock.id, channel: draft.category!},
                                    item.lineId
                                  )
                                }
                              />
                            ))}
                          </ul>
                        )}
                      </div>
                    </section>
                  );
                })}

                {/* Add Next Date Button */}
                <div>
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => addNextDateBlock(prev, nextId('date')))}
                    className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#0B3D2E] px-6 py-3 text-sm font-semibold text-[#FFF8EC] shadow-sm transition-colors hover:bg-[#0B3D2E]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227]"
                  >
                    <CalendarPlus className="h-4 w-4 shrink-0" />
                    <span>Add Next Date</span>
                  </button>
                </div>
              </>
            )}

            {/* Schedule Summary & Preview Action */}
            <section className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm">
              {validationError && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-xl border-2 border-[#5C0A1E]/40 bg-[#5C0A1E]/10 px-4 py-3 text-sm font-semibold text-[#5C0A1E]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#5C0A1E]">
                    Schedule Summary:{' '}
                    <span className="font-normal text-[#2B2118]">
                      {draft.farmerName.trim() || 'Farmer name not entered'} ·{' '}
                      {getScheduleCategoryLabel(draft.category)}
                      {draft.category
                        ? ` · ${summary.totalDates} ${summary.totalDates === 1 ? 'Date' : 'Dates'} · ${selectedCount} Selected`
                        : ''}
                    </span>
                  </p>
                  <p className="text-xs text-[#2B2118]/70">
                    No drafts are saved. Leaving this screen discards this selection. Preview on
                    your A4 template below.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleResetSchedule}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#5C0A1E]/30 bg-[#FFF8EC] px-4 py-2 text-xs font-semibold text-[#5C0A1E] hover:bg-[#5C0A1E] hover:text-[#FFF8EC] transition-colors shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    <span>Clear Form</span>
                  </button>

                  <button
                    type="button"
                    data-testid="preview-a4-button"
                    onClick={handleOpenPreview}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#5C0A1E] px-5 py-2.5 text-sm font-semibold text-[#FFF8EC] shadow-sm hover:bg-[#5C0A1E]/90 transition-colors shrink-0"
                  >
                    <Eye className="h-4 w-4 shrink-0" />
                    <span>Preview A4 Schedule</span>
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </div>

      {/* Category Switch Confirmation Dialog */}
      {pendingCategorySwitch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-category-switch-title"
          data-testid="confirm-category-switch-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2118]/55 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-[#5C0A1E] bg-[#FFF8EC] p-6 shadow-2xl">
            <h3
              id="confirm-category-switch-title"
              className="font-display text-lg font-bold text-[#5C0A1E]"
            >
              Change Schedule Category?
            </h3>
            <p className="mt-2 text-sm text-[#2B2118]/85">
              Changing category from{' '}
              <span className="font-semibold text-[#5C0A1E]">
                {getScheduleCategoryLabel(draft.category)}
              </span>{' '}
              to{' '}
              <span className="font-semibold text-[#0B3D2E]">
                {getScheduleCategoryLabel(pendingCategorySwitch)}
              </span>{' '}
              will clear previous dates and selected products so categories never mix in one
              schedule.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPendingCategorySwitch(null)}
                className="min-h-[44px] flex-1 rounded-xl border border-[#E8D5A3] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#2B2118] hover:bg-[#E8D5A3]/40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmCategorySwitch}
                className="min-h-[44px] flex-1 rounded-xl bg-[#5C0A1E] px-4 py-2 text-sm font-semibold text-[#FFF8EC] hover:bg-[#5C0A1E]/90"
              >
                Clear &amp; Switch
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
