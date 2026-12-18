import React from 'react';
import type {CategoryDistribution, DailySharePoint} from '../../utils/homeDashboardLogic';

interface CategoryDonutChartProps {
  distribution: CategoryDistribution;
}

const DONUT_RADIUS = 62;
const DONUT_STROKE = 22;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

export const CategoryDonutChart: React.FC<CategoryDonutChartProps> = ({distribution}) => {
  const {spray, drip, basal, total} = distribution;

  const segments = [
    {key: 'spray', label: 'Spray', count: spray, color: '#5C0A1E'},
    {key: 'drip', label: 'Drip', count: drip, color: '#0B3D2E'},
    {key: 'basal', label: 'Basal Dose', count: basal, color: '#C9A227'},
  ] as const;

  let cumulativeFraction = 0;
  const activeSegments =
    total > 0
      ? segments
          .filter((s) => s.count > 0)
          .map((s) => {
            const fraction = s.count / total;
            const dashLength = fraction * DONUT_CIRCUMFERENCE;
            const offset = -cumulativeFraction * DONUT_CIRCUMFERENCE;
            cumulativeFraction += fraction;
            return {
              ...s,
              fraction,
              dashLength,
              offset,
              percent: Math.round(fraction * 100),
            };
          })
      : [];

  return (
    <div
      data-testid="category-donut-chart"
      className="flex flex-col sm:flex-row items-center gap-6"
    >
      <div className="relative h-44 w-44 shrink-0">
        <svg
          viewBox="0 0 180 180"
          className="h-full w-full"
          role="img"
          aria-label={`Schedule categories donut chart: Spray ${spray}, Drip ${drip}, Basal Dose ${basal}`}
        >
          {/* Cream / Light Gold base track */}
          <circle
            cx="90"
            cy="90"
            r={DONUT_RADIUS}
            fill="none"
            stroke="#E8D5A3"
            strokeOpacity={total === 0 ? 0.65 : 0.35}
            strokeWidth={DONUT_STROKE}
          />

          {activeSegments.length === 1 ? (
            <circle
              cx="90"
              cy="90"
              r={DONUT_RADIUS}
              fill="none"
              stroke={activeSegments[0].color}
              strokeWidth={DONUT_STROKE}
            />
          ) : (
            activeSegments.map((seg) => (
              <circle
                key={seg.key}
                cx="90"
                cy="90"
                r={DONUT_RADIUS}
                fill="none"
                stroke={seg.color}
                strokeWidth={DONUT_STROKE}
                strokeDasharray={`${seg.dashLength} ${DONUT_CIRCUMFERENCE}`}
                strokeDashoffset={seg.offset}
                transform="rotate(-90 90 90)"
              />
            ))
          )}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-2xl font-bold tabular-nums text-[#5C0A1E]">
            {total}
          </span>
          <span className="text-[11px] font-medium text-[#2B2118]/70">
            {total === 1 ? 'Schedule' : 'Schedules'}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 divide-y divide-[#E8D5A3]/60">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
          return (
            <div key={seg.key} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 rounded-xs"
                  style={{backgroundColor: seg.color}}
                />
                <span className="text-sm font-medium text-[#2B2118]">{seg.label}</span>
              </div>
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-sm font-bold text-[#2B2118]">{seg.count}</span>
                <span className="w-9 text-right text-xs text-[#2B2118]/60">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface Last7DaysBarChartProps {
  series: readonly DailySharePoint[];
}

export const Last7DaysBarChart: React.FC<Last7DaysBarChartProps> = ({series}) => {
  const maxCount = Math.max(1, ...series.map((p) => p.count));
  const totalInWindow = series.reduce((sum, p) => sum + p.count, 0);

  const chartWidth = 420;
  const chartHeight = 190;
  const padTop = 24;
  const padBottom = 42;
  const padLeft = 14;
  const padRight = 14;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;
  const slotWidth = series.length > 0 ? plotWidth / series.length : plotWidth;
  const barWidth = Math.min(34, slotWidth * 0.56);

  return (
    <div data-testid="last-7-days-bar-chart" className="w-full">
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="w-full h-auto"
        role="img"
        aria-label={`Last 7 days schedules shared bar chart, ${totalInWindow} total`}
      >
        {/* Subtle horizontal gold gridlines */}
        <line
          x1={padLeft}
          y1={padTop}
          x2={chartWidth - padRight}
          y2={padTop}
          stroke="#E8D5A3"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <line
          x1={padLeft}
          y1={padTop + plotHeight / 2}
          x2={chartWidth - padRight}
          y2={padTop + plotHeight / 2}
          stroke="#E8D5A3"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <line
          x1={padLeft}
          y1={padTop + plotHeight}
          x2={chartWidth - padRight}
          y2={padTop + plotHeight}
          stroke="#C9A227"
          strokeWidth="1.25"
        />

        {series.map((point, index) => {
          const centerX = padLeft + slotWidth * index + slotWidth / 2;
          const x = centerX - barWidth / 2;
          const barHeight = point.count > 0 ? Math.max(8, (point.count / maxCount) * plotHeight) : 3;
          const y = padTop + plotHeight - barHeight;
          const fillColor =
            point.count === 0 ? '#E8D5A3' : point.isToday ? '#0B3D2E' : '#5C0A1E';

          return (
            <g key={point.dateKey}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={point.count > 0 ? 4 : 1.5}
                fill={fillColor}
              />
              {point.count > 0 && (
                <text
                  x={centerX}
                  y={y - 6}
                  textAnchor="middle"
                  fill="#2B2118"
                  fontSize="11"
                  fontWeight="700"
                  style={{fontVariantNumeric: 'tabular-nums'}}
                >
                  {point.count}
                </text>
              )}
              <text
                x={centerX}
                y={padTop + plotHeight + 16}
                textAnchor="middle"
                fill={point.isToday ? '#0B3D2E' : '#2B2118'}
                fontSize="11"
                fontWeight={point.isToday ? '700' : '600'}
              >
                {point.dayLabel}
              </text>
              <text
                x={centerX}
                y={padTop + plotHeight + 31}
                textAnchor="middle"
                fill="#2B2118"
                fillOpacity="0.65"
                fontSize="9.5"
              >
                {point.shortDate}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
