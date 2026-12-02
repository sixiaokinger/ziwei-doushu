'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useArchive } from '@/lib/archive/useArchive';
import { useSettings } from '@/lib/settings/useSettings';
import { generateSettingsChart } from '@/lib/settings/chart';
import { calculateTrueSolarTime } from '@/lib/ziwei/true-solar-time';
import { BRANCHES } from '@/lib/ziwei/constants';
import Chat from '@/components/ai/Chat';
import { LAST_PERSON_KEY } from '@/lib/archive/db';
export default function AiPage() {
  const archive = useArchive();
  const { settings, ready } = useSettings();
  const [id, setId] = useState<string | null>();
  const [focus, setFocus] = useState('');
  const [selected, setSelected] = useState<number>();
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    const resize = () => {
      if (viewport && viewport.scale !== 1) return;
      root.style.setProperty('--ai-viewport-height', `${viewport?.height ?? window.innerHeight}px`);
      root.style.setProperty('--ai-viewport-top', `${viewport?.offsetTop ?? 0}px`);
    };
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    window.addEventListener('resize', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      window.removeEventListener('resize', resize);
      root.style.removeProperty('--ai-viewport-height');
      root.style.removeProperty('--ai-viewport-top');
    };
  }, []);
  useEffect(() => {
    try {
      const params = new URLSearchParams(location.search);
      setFocus(params.get('focus') ?? '');
      const palace = params.get('palace');
      if (palace !== null && /^([0-9]|1[01])$/.test(palace)) setSelected(Number(palace));
      setId(
        new URLSearchParams(location.search).get('id') || localStorage.getItem(LAST_PERSON_KEY),
      );
    } catch {
      setId(null);
    }
  }, []);
  const person = archive.persons.find((p) => p.id === id);
  if (!archive.ready || !ready || id === undefined)
    return <main className="ai-page">正在恢复命盘…</main>;
  if (!person)
    return (
      <main className="ai-page">
        <p role="alert">{archive.error || '该人物不存在或已删除。'}</p>
        <Link href="/chart">返回排盘</Link>
      </main>
    );
  try {
    const chart = generateSettingsChart(person.birth, settings.chart);
    const b = person.birth;
    const solar = b.unknownTime
      ? null
      : calculateTrueSolarTime({
          year: +b.year,
          month: +b.month,
          day: +b.day,
          clockHour: +b.clockHour,
          clockMinute: +b.clockMinute,
          longitude: b.province ? b.longitude : undefined,
        });
    const solarTime = solar
      ? `${String(solar.hour).padStart(2, '0')}:${String(solar.minute).padStart(2, '0')}:${String(solar.second).padStart(2, '0')} ${BRANCHES[solar.branch]}时`
      : '时辰不详';
    return (
      <main className="ai-page">
        <Chat
          standalone
          key={person.id + JSON.stringify(settings.chart)}
          chart={chart}
          person={person}
          solarTime={solarTime}
          selected={selected}
          focus={focus}
        />
      </main>
    );
  } catch {
    return (
      <main className="ai-page">
        档案无法排盘，请检查出生信息。<Link href="/archive">打开档案</Link>
      </main>
    );
  }
}
