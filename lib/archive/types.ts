import type { BirthFormState } from '@/components/BirthForm';

export const TIME_SOURCES = ['出生证明', '家人口述', '估计', '其他'] as const;
export const EVENT_CATEGORIES = [
  '学业',
  '婚姻',
  '事业',
  '健康',
  '财务',
  '居住',
  '家庭',
  '其他',
] as const;
export interface LifeEvent {
  id: string;
  year: number;
  month?: number;
  day?: number;
  category: (typeof EVENT_CATEGORIES)[number];
  text: string;
}
export interface Person {
  id: string;
  name: string;
  gender: BirthFormState['gender'];
  birth: BirthFormState;
  timeSource: (typeof TIME_SOURCES)[number];
  tags: string[];
  note: string;
  events: LifeEvent[];
  createdAt: string;
  updatedAt: string;
  schemaVersion: 1;
}
export function createPerson(birth: BirthFormState): Person {
  const now = new Date().toISOString();
  const name = birth.name.trim() || '未命名';
  return {
    id: crypto.randomUUID(),
    name,
    gender: birth.gender,
    birth: { ...birth },
    timeSource: '其他',
    tags: [],
    note: '',
    events: [],
    createdAt: now,
    updatedAt: now,
    schemaVersion: 1,
  };
}
export function sortEvents(events: LifeEvent[]): LifeEvent[] {
  return [...events].sort(
    (a, b) => a.year - b.year || (a.month ?? 0) - (b.month ?? 0) || (a.day ?? 0) - (b.day ?? 0),
  );
}
