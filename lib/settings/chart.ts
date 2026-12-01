import type { BirthFormState } from '@/components/BirthForm';
import { generateChart, setBrightnessSchool } from '../ziwei/algorithm';
import { resolveTrueSolarBirthInfo } from '../ziwei/chart-entry';
import { formToBirthInfo } from '../ziwei/share';
import { type SchoolConfig } from '../ziwei/school-config';
import { applyGengYearSihua } from '../view/sihua';
export const ACTIVE_SCHOOL_KEYS = [
  'brightnessSchool',
  'leapMonth',
  'lateZishi',
  'gengYearSihua',
] as const;
export function generateSettingsChart(form: BirthFormState, config: SchoolConfig) {
  let info = formToBirthInfo(form);
  if (!form.unknownTime) {
    const clock = {
      year: Number(form.year),
      month: Number(form.month),
      day: Number(form.day),
      clockHour: Number(form.clockHour),
      clockMinute: Number(form.clockMinute),
    };
    info = resolveTrueSolarBirthInfo({ ...info, origInput: clock }, clock, {
      lateZishi: config.lateZishi,
    });
  }
  setBrightnessSchool(config.brightnessSchool);
  try {
    return applyGengYearSihua(
      generateChart(info, { leapMonth: config.leapMonth }),
      config.gengYearSihua,
    );
  } finally {
    setBrightnessSchool('default');
  }
}
