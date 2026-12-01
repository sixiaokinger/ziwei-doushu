import assert from 'node:assert/strict';
import { generateChart } from '../../lib/ziwei/algorithm';
import { SCHOOL_DEFAULT_CONFIG, type GengYearSihua } from '../../lib/ziwei/school-config';
import { generateSettingsChart } from '../../lib/settings/chart';
import { applyGengYearSihua, getViewSiHuaByStem } from '../../lib/view/sihua';
import { getTimeLayers, getBorrowedStars, type TimeSelection } from '../../lib/view/chart';
import { detectPatterns } from '../../lib/ziwei/patterns';
import { getLiuRiSiHua } from '../../lib/ziwei/sihua';
const birth = {
  name: '庚年测试',
  year: '1990',
  month: '6',
  day: '15',
  clockHour: '12',
  clockMinute: '00',
  unknownTime: false,
  gender: 'male' as const,
  province: '北京',
  city: '北京',
  longitude: 116.4,
};
const config = SCHOOL_DEFAULT_CONFIG;
const original = generateChart(generateSettingsChart(birth, config).birthInfo);
const snapshot = structuredClone(original);
const cases: [GengYearSihua, string, string][] = [
  ['GYWYT', '太阴', '天同'],
  ['GYWTY', '天同', '太阴'],
  ['GYWFT', '天府', '天同'],
  ['GYWFX', '天府', '天相'],
  ['GYWTX', '天同', '天相'],
];
const huas = (chart: typeof original) =>
  Object.fromEntries(
    chart.palaces.flatMap((p) => p.stars.filter((s) => s.siHua).map((s) => [s.siHua, s.name])),
  );
const nonGeng = generateSettingsChart({ ...birth, year: '1991' }, config);
const time: TimeSelection = { level: '流年', dx: 0, year: 2030, month: 1, day: 1 };
for (const [variant, ke, ji] of cases) {
  const chart = generateSettingsChart(birth, { ...config, gengYearSihua: variant });
  assert.deepEqual(huas(chart), { 禄: '太阳', 权: '武曲', 科: ke, 忌: ji });
  assert.deepEqual(
    generateSettingsChart({ ...birth, year: '1991' }, { ...config, gengYearSihua: variant }),
    nonGeng,
  );
  assert.deepEqual(getTimeLayers(chart, time, variant).find((l) => l.label === '年')?.transforms, {
    禄: '太阳',
    权: '武曲',
    科: ke,
    忌: ji,
  });
  assert.deepEqual(
    getTimeLayers(chart, { ...time, year: 2026 }, variant).find((l) => l.label === '年'),
    getTimeLayers(chart, { ...time, year: 2026 }).find((l) => l.label === '年'),
  );
  const dx = chart.daXians.findIndex(
    (d) => chart.palaces.find((p) => p.branch === d.palaceBranch)?.stem === 6,
  );
  assert.ok(dx >= 0);
  assert.deepEqual(
    getTimeLayers(chart, { ...time, dx, level: '大限' }, variant)[0].transforms,
    getViewSiHuaByStem(6, variant),
  );
  // 丙年正月为庚寅月。
  assert.deepEqual(
    getTimeLayers(chart, { ...time, year: 2026, level: '流月' }, variant).at(-1)?.transforms,
    getViewSiHuaByStem(6, variant),
  );
  const day = Array.from({ length: 29 }, (_, i) => i + 1).find(
    (d) => getLiuRiSiHua(2026, 1, d)?.stemIndex === 6,
  )!;
  assert.ok(day);
  assert.deepEqual(
    getTimeLayers(chart, { ...time, year: 2026, day, level: '流日' }, variant).at(-1)?.transforms,
    getViewSiHuaByStem(6, variant),
  );
  for (const palace of chart.palaces)
    for (const borrowed of getBorrowedStars(chart, palace)) {
      const source = chart.palaces
        .find((p) => p.branch === (palace.branch + 6) % 12)
        ?.stars.find((s) => s.name === borrowed.name);
      assert.equal(borrowed.siHua, source?.siHua);
    }
}
const copy = applyGengYearSihua(original, 'GYWYT');
assert.notEqual(copy, original);
assert.deepEqual(copy, original);
assert.deepEqual(generateSettingsChart(birth, config), original);
assert.deepEqual(original, snapshot);
// Make 化科入命 depend on the variant.
const fixture = structuredClone(original);
fixture.mingGongBranch = fixture.palaces.find((p) =>
  p.stars.some((s) => s.name === '太阴'),
)!.branch;
fixture.shenGongBranch = fixture.mingGongBranch;
assert.ok(detectPatterns(applyGengYearSihua(fixture, 'GYWYT')).some((p) => p.name === '化科入命'));
assert.ok(!detectPatterns(applyGengYearSihua(fixture, 'GYWFT')).some((p) => p.name === '化科入命'));
const hidden = {
  ...config,
  tianmaSchool: 'month-branch' as const,
  tiankongSchool: 'shun-jia-shi' as const,
  jiekongSchool: 'single' as const,
  kuiyueSchool: 'network' as const,
  tianshiTianshang: 'zhongzhou' as const,
  changshengSchool: 'huo-tu' as const,
};
assert.deepEqual(generateSettingsChart(birth, hidden), original);
console.log(
  'geng-sihua: 5 variants natal/flow, non-Geng invariance, default deep equality, immutable copy, borrowed stars, pattern toggle, 6 hidden fields ignored passed',
);
