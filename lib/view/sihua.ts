import type { SiHua, ZiweiChart } from '../ziwei/types';
import type { GengYearSihua } from '../ziwei/school-config';
import { SCHOOL_SIHUA_GENG_VARIANTS, SCHOOL_STAR_ID_TO_NAME } from '../ziwei/school-data';
import { getSiHuaByStem } from '../ziwei/sihua';

export function getViewSiHuaByStem(
  stem: number,
  variant: GengYearSihua = 'GYWYT',
): Record<SiHua, string> {
  if (stem !== 6) return getSiHuaByStem(stem);
  const [, lu, quan, ke, ji] = SCHOOL_SIHUA_GENG_VARIANTS[variant];
  return {
    禄: SCHOOL_STAR_ID_TO_NAME[lu],
    权: SCHOOL_STAR_ID_TO_NAME[quan],
    科: SCHOOL_STAR_ID_TO_NAME[ke],
    忌: SCHOOL_STAR_ID_TO_NAME[ji],
  };
}

/** Keep engine output intact; all display and pattern consumers receive this copy. */
export function applyGengYearSihua(chart: ZiweiChart, variant: GengYearSihua): ZiweiChart {
  const copy = structuredClone(chart);
  if (chart.lunarInfo.yearStem !== 6 || variant === 'GYWYT') return copy;
  const byStar = new Map(
    Object.entries(getViewSiHuaByStem(6, variant)).map(([hua, name]) => [name, hua as SiHua]),
  );
  for (const palace of copy.palaces)
    for (const star of palace.stars) {
      delete star.siHua;
      const hua = byStar.get(star.name);
      if (hua) star.siHua = hua;
    }
  return copy;
}
