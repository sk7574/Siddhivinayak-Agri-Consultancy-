import assert from 'node:assert/strict';
import test from 'node:test';
import type {HistoryRecord} from './historyLogic.ts';
import {
  computeHomeDashboardStats,
  formatRelativeUpcomingDay,
  formatWelcomeDate,
  parseScheduleDateToTimestamp,
} from './homeDashboardLogic.ts';
import type {ProductRecord} from './productLogic.ts';

function makeProduct(
  id: string,
  name: string,
  category?: 'Spray' | 'Drip'
): ProductRecord {
  return {
    id,
    name,
    doseValue: 100,
    formulation: 'Powder',
    information: '',
    ...(category ? {category} : {}),
    createdAt: 1000,
    updatedAt: 1000,
  };
}

function makeHistory(overrides: Partial<HistoryRecord> & {id: string}): HistoryRecord {
  return {
    farmerName: 'Ramesh Patil',
    sharedAt: new Date(2026, 11, 17, 10, 0).getTime(),
    actionType: 'shared',
    fileName: 'Ramesh_Patil_18Dec2026.png',
    imageDataUrl: 'data:image/png;base64,AA==',
    thumbnailDataUrl: 'data:image/jpeg;base64,AA==',
    imageWidth: 2480,
    imageHeight: 3508,
    dateCount: 1,
    ...overrides,
  };
}

test('formatWelcomeDate renders readable day, date, month, and year', () => {
  const dec17 = new Date(2026, 11, 17, 12, 0);
  assert.equal(formatWelcomeDate(dec17), 'Thursday, 17 December 2026');
});

test('parseScheduleDateToTimestamp parses DD MMM YYYY, ISO, and DD/MM/YYYY safely', () => {
  const expected = new Date(2026, 11, 18).getTime();
  assert.equal(parseScheduleDateToTimestamp('18 Dec 2026'), expected);
  assert.equal(parseScheduleDateToTimestamp('2026-12-18'), expected);
  assert.equal(parseScheduleDateToTimestamp('18/12/2026'), expected);
  assert.equal(parseScheduleDateToTimestamp('18-12-2026'), expected);
  assert.equal(parseScheduleDateToTimestamp('31 Feb 2026'), null);
  assert.equal(parseScheduleDateToTimestamp('invalid'), null);
});

test('computeHomeDashboardStats handles empty database gracefully with all zeros', () => {
  const now = new Date(2026, 11, 17, 15, 0).getTime();
  const stats = computeHomeDashboardStats([], [], [], now);

  assert.equal(stats.totalProducts, 0);
  assert.equal(stats.sprayProductsCount, 0);
  assert.equal(stats.dripProductsCount, 0);
  assert.equal(stats.basalProductsCount, 0);
  assert.equal(stats.totalSchedulesShared, 0);
  assert.equal(stats.thisMonthSchedulesCount, 0);
  assert.equal(stats.totalFarmersCount, 0);
  assert.deepEqual(stats.categoryDistribution, {spray: 0, drip: 0, basal: 0, total: 0});
  assert.equal(stats.last7DaysSeries.length, 7);
  assert.equal(stats.last7DaysSeries.every((d) => d.count === 0), true);
  assert.equal(stats.last7DaysSeries[6].isToday, true);
  assert.deepEqual(stats.recentSchedules, []);
  assert.deepEqual(stats.upcomingDates, []);
});

test('computeHomeDashboardStats aggregates product counts, schedule metrics, 7-day bars, recent 5, and upcoming dates nearest first', () => {
  const now = new Date(2026, 11, 17, 15, 0).getTime();

  const products: ProductRecord[] = [
    makeProduct('p1', 'Copper', 'Spray'),
    makeProduct('p2', 'Mancozeb', 'Spray'),
    makeProduct('p3', '19-19-19', 'Drip'),
  ];
  const basalDoses: ProductRecord[] = [
    makeProduct('b1', 'Neem Cake'),
    makeProduct('b2', 'SSP'),
  ];

  const history: HistoryRecord[] = [
    makeHistory({
      id: 'h1',
      farmerName: 'Ramesh Patil',
      sharedAt: new Date(2026, 11, 17, 14, 0).getTime(),
      category: 'spray',
      scheduleDates: ['22 Dec 2026', '15 Dec 2026'],
    }),
    makeHistory({
      id: 'h2',
      farmerName: 'ramesh patil',
      sharedAt: new Date(2026, 11, 17, 9, 0).getTime(),
      category: 'drip',
      scheduleDates: ['18 Dec 2026'],
    }),
    makeHistory({
      id: 'h3',
      farmerName: 'Suresh Deshmukh',
      sharedAt: new Date(2026, 11, 15, 11, 0).getTime(),
      category: 'basal',
      scheduleDates: ['17 Dec 2026'],
    }),
    makeHistory({
      id: 'h4',
      farmerName: 'Anita Shinde',
      sharedAt: new Date(2026, 10, 20, 11, 0).getTime(), // Nov 2026 (prior month, outside 7 days)
      category: 'spray',
      scheduleDates: ['19 Dec 2026'],
    }),
    makeHistory({
      id: 'h5',
      farmerName: 'Mahesh Kale',
      sharedAt: new Date(2026, 11, 12, 10, 0).getTime(),
      category: 'drip',
      scheduleDates: ['10 Dec 2026'], // Past date
    }),
    makeHistory({
      id: 'h6',
      farmerName: 'Ganesh More',
      sharedAt: new Date(2026, 11, 11, 10, 0).getTime(), // 6 days ago (included in 7-day window)
      category: 'spray',
      scheduleDates: [],
    }),
  ];

  const stats = computeHomeDashboardStats(products, basalDoses, history, now);

  assert.equal(stats.totalProducts, 5);
  assert.equal(stats.sprayProductsCount, 2);
  assert.equal(stats.dripProductsCount, 1);
  assert.equal(stats.basalProductsCount, 2);

  assert.equal(stats.totalSchedulesShared, 6);
  assert.equal(stats.thisMonthSchedulesCount, 5);
  assert.equal(stats.totalFarmersCount, 5); // Ramesh Patil counted once case-insensitively

  assert.deepEqual(stats.categoryDistribution, {
    spray: 3,
    drip: 2,
    basal: 1,
    total: 6,
  });

  // Last 7 days: Dec 11..17
  assert.equal(stats.last7DaysSeries[0].shortDate, '11 Dec');
  assert.equal(stats.last7DaysSeries[0].count, 1); // h6
  assert.equal(stats.last7DaysSeries[1].count, 1); // h5 (Dec 12)
  assert.equal(stats.last7DaysSeries[4].count, 1); // h3 (Dec 15)
  assert.equal(stats.last7DaysSeries[6].shortDate, '17 Dec');
  assert.equal(stats.last7DaysSeries[6].count, 2); // h1, h2

  // Recent 5 schedules sorted newest sharedAt first
  assert.equal(stats.recentSchedules.length, 5);
  assert.equal(stats.recentSchedules[0].id, 'h1');
  assert.equal(stats.recentSchedules[0].categoryLabel, 'Spray');
  assert.equal(stats.recentSchedules[0].dateLabel, '22 Dec 2026');
  assert.equal(stats.recentSchedules[4].id, 'h6');

  // Upcoming dates: nearest first, excludes past dates (10 Dec, 15 Dec)
  assert.deepEqual(
    stats.upcomingDates.map((u) => [u.dateText, u.daysUntil]),
    [
      ['17 Dec 2026', 0],
      ['18 Dec 2026', 1],
      ['19 Dec 2026', 2],
      ['22 Dec 2026', 5],
    ]
  );
  assert.equal(formatRelativeUpcomingDay(0), 'Today');
  assert.equal(formatRelativeUpcomingDay(1), 'Tomorrow');
  assert.equal(formatRelativeUpcomingDay(5), 'In 5 days');
});

test('computeHomeDashboardStats counts all 3 categories on a combined schedule, labels each Upcoming date accurately, and preserves legacy records', () => {
  const now = new Date(2026, 11, 17, 15, 0).getTime();

  const history: HistoryRecord[] = [
    // New 3-category combined schedule
    makeHistory({
      id: 'h_combo',
      farmerName: 'Rajeshwar More',
      sharedAt: new Date(2026, 11, 17, 14, 0).getTime(),
      dateCount: 3,
      category: 'spray',
      categories: ['spray', 'basal', 'drip'],
      scheduleDates: ['18 Dec 2026', '20 Dec 2026', '22 Dec 2026'],
      categoryDates: [
        {category: 'spray', date: '18 Dec 2026'},
        {category: 'basal', date: '20 Dec 2026'},
        {category: 'drip', date: '22 Dec 2026'},
      ],
    }),
    // Legacy single-category record without categories/categoryDates
    makeHistory({
      id: 'h_legacy',
      farmerName: 'Old Farmer',
      sharedAt: new Date(2026, 11, 16, 12, 0).getTime(),
      dateCount: 1,
      category: 'drip',
      scheduleDates: ['24 Dec 2026'],
    }),
  ];

  const stats = computeHomeDashboardStats([], [], history, now);

  assert.equal(stats.totalSchedulesShared, 2);
  assert.deepEqual(stats.categoryDistribution, {
    spray: 1,
    basal: 1,
    drip: 2, // 1 from combo + 1 from legacy
    total: 4,
  });

  assert.equal(stats.recentSchedules[0].categoryLabel, 'Spray · Basal Dose · Drip');
  assert.equal(stats.recentSchedules[1].categoryLabel, 'Drip');

  assert.deepEqual(
    stats.upcomingDates.map((u) => [u.farmerName, u.categoryLabel, u.dateText]),
    [
      ['Rajeshwar More', 'Spray', '18 Dec 2026'],
      ['Rajeshwar More', 'Basal Dose', '20 Dec 2026'],
      ['Rajeshwar More', 'Drip', '22 Dec 2026'],
      ['Old Farmer', 'Drip', '24 Dec 2026'],
    ]
  );
});

