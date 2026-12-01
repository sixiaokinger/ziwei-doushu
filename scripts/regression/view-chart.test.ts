import { Lunar, Solar } from 'lunar-javascript';
import { formatLunarDate } from '../../lib/view/chart';
import assert from 'node:assert/strict';
import { generateChart } from '../../lib/ziwei/algorithm';
import {
  classifyStars,
  AUXILIARY_STARS,
  getBorrowedStars,
  getDaXianList,
  getSanFangSiZheng,
  getTimeLayers,
  initialTime,
  getTimeMarkers,
  getFlowMonths,
} from '../../lib/view/chart';
import {
  getDaXianSiHua,
  getLiuNianSiHua,
  getLiuYueSiHua,
  getLiuRiSiHua,
} from '../../lib/ziwei/sihua';
import { getDaXianYears, CHILDHOOD_DAXIAN_INDEX } from '../../lib/ziwei/yunxian-context';
import { formToBirthInfo } from '../../lib/ziwei/share';
const chart = generateChart(
  formToBirthInfo({
    name: '测试',
    year: '1990',
    month: '6',
    day: '15',
    clockHour: '12',
    clockMinute: '0',
    unknownTime: false,
    gender: 'male',
    province: '北京',
    city: '北京',
    longitude: 116.4,
  }),
);
const groups = classifyStars([
  { name: '紫微', type: 'major' },
  ...[...AUXILIARY_STARS].map((name) => ({ name, type: 'minor' as const })),
  { name: '解神', type: 'lucky' },
]);
assert.deepEqual(
  groups.major.map((s) => s.name),
  ['紫微'],
);
assert.equal(groups.auxiliary.length, 14);
assert.deepEqual(
  groups.minor.map((s) => s.name),
  ['解神'],
);
assert.deepEqual(classifyStars([]), { major: [], auxiliary: [], minor: [] });
for (let b = 0; b < 12; b++) {
  assert.deepEqual(getSanFangSiZheng(b), [b, (b + 6) % 12, (b + 4) % 12, (b + 8) % 12]);
  assert.equal(new Set(getSanFangSiZheng(b)).size, 4);
}
const empty = chart.palaces.find((p) => p.branch === 7)!;
assert.equal(empty.name, '疾厄');
const borrowed = getBorrowedStars(chart, empty);
assert.deepEqual(
  borrowed.map((s) => s.name),
  ['太阳', '太阴'],
);
const opposite = chart.palaces.find((p) => p.branch === 1)!;
for (const star of borrowed)
  assert.deepEqual(
    star,
    opposite.stars.find((s) => s.name === star.name),
  );
assert.equal(getBorrowedStars(chart, { ...empty, borrowedStars: undefined }).length, 0);
const list = getDaXianList(chart);
assert.equal(list[0].index, CHILDHOOD_DAXIAN_INDEX);
for (const d of list.filter((d) => d.index >= 0)) {
  assert.deepEqual(d.years, getDaXianYears(chart, d.index));
  assert.equal(d.years.length, 10);
  assert.equal(d.years[0], chart.lunarInfo.lunarYear + chart.daXians[d.index].startAge - 1);
}
const time = { ...initialTime(chart, 2026), level: '流年' as const };
assert.equal(time.year, 2026);
assert.ok(list.find((d) => d.index === time.dx)?.years.includes(2026));
assert.deepEqual(getTimeLayers(chart, time), [
  { label: '限', transforms: getDaXianSiHua(chart, time.dx, time.year)!.transforms },
  { label: '年', transforms: getLiuNianSiHua(2026).transforms },
]);
assert.deepEqual(getTimeLayers(chart, { ...time, level: '本命' }), []);
assert.equal(getTimeMarkers(chart, time).year, 6); // 2026 丙午年，年命在午
assert.equal(getTimeMarkers(chart, time).dx, chart.daXians[time.dx].palaceBranch);
const daily = getTimeLayers(chart, { ...time, level: '流日' });
assert.equal(daily.length, 4);
assert.deepEqual(
  daily[2].transforms,
  getLiuYueSiHua(getLiuNianSiHua(2026).stemIndex, 1).transforms,
);
assert.deepEqual(daily[3].transforms, getLiuRiSiHua(2026, 1, 1)!.transforms);
const childhood = { ...time, dx: -2, year: list[0].years[0], level: '大限' as const };
assert.ok(getTimeMarkers(chart, childhood).dx != null);
assert.equal(getTimeLayers(chart, childhood).length, 1);
assert.ok(getFlowMonths(2025).some((m) => m.month === -6));
assert.ok(getFlowMonths(2026).every((m) => m.days === 29 || m.days === 30));
console.log(
  'View: grading, twelve relations, borrowed stars, childhood/decade years, four overlay layers and lunar month boundaries passed',
);

assert.equal(formatLunarDate(chart.lunarInfo), '庚午年五月廿三');
const leap = Solar.fromYmd(2023, 3, 22).getLunar();
assert.equal(
  formatLunarDate({
    ...chart.lunarInfo,
    lunarYear: leap.getYear(),
    lunarMonth: leap.getMonth(),
    lunarDay: leap.getDay(),
    isLeapMonth: true,
  }),
  '癸卯年闰二月初一',
);
const newYearEve = Lunar.fromYmd(2024, 12, 29);
assert.equal(
  formatLunarDate({
    ...chart.lunarInfo,
    lunarYear: 2024,
    lunarMonth: 12,
    lunarDay: newYearEve.getDay(),
    isLeapMonth: false,
  }),
  '甲辰年腊月廿九',
);
