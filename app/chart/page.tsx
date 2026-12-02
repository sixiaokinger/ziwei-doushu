'use client';
import { formatLunarDate } from '@/lib/view/chart';
import { useEffect, useState } from 'react';
import { type BirthFormState } from '@/components/BirthForm';
import { useArchive } from '@/lib/archive/useArchive';
import { LAST_PERSON_KEY } from '@/lib/archive/db';
import type { Person } from '@/lib/archive/types';
import PersonEditor from '@/components/archive/PersonEditor';
import PersonPicker from '@/components/archive/PersonPicker';
import ChartWorkspace from '@/components/chart/ChartWorkspace';
import { generateSettingsChart } from '@/lib/settings/chart';
import { useSettings } from '@/lib/settings/useSettings';
import { calculateTrueSolarTime } from '@/lib/ziwei/true-solar-time';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { BRANCHES } from '@/lib/ziwei/constants';
import { ChevronDown, Sparkles } from 'lucide-react';
export default function ChartPage() {
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [saved, setSaved] = useState<BirthFormState>();
  const [activePerson, setActivePerson] = useState<Person>();
  const archive = useArchive();
  const { settings, ready: settingsReady } = useSettings();
  const [creating, setCreating] = useState(false);
  const [requestedId, setRequestedId] = useState<string | null>();
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const read = () => {
      const queryId = new URLSearchParams(location.search).get('id');
      let last: string | null = null;
      try {
        last = localStorage.getItem(LAST_PERSON_KEY);
      } catch {
        /* ID persistence is optional. */
      }
      setRequestedId(queryId || last);
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  useEffect(() => {
    if (!settingsReady || !archive.ready || requestedId === undefined) return;
    const person = archive.persons.find((p) => p.id === requestedId);
    const explicit = new URLSearchParams(location.search).has('id');
    if (person) loadPerson(person);
    else if (!explicit && archive.persons[0]) loadPerson(archive.persons[0]);
    else {
      setChart(null);
      setSaved(undefined);
      if (requestedId) setError('该档案不存在或已删除，请选择其他档案。');
      if (!archive.persons.length && !explicit) setCreating(true);
    }
    setReady(true);
  }, [settingsReady, settings.chart, archive.ready, archive.persons, requestedId]);
  function loadPerson(person: Person) {
    try {
      setChart(generateSettingsChart(person.birth, settings.chart));
      setSaved(person.birth);
      setActivePerson(person);
      setRevision((v) => v + 1);
      setError('');
      try {
        localStorage.setItem(LAST_PERSON_KEY, person.id);
      } catch {
        setError('命盘已加载；最近查看的人物未保存。');
      }
    } catch (e) {
      setChart(null);
      setError(e instanceof Error ? e.message : '该档案无法排盘，请检查出生信息。');
    }
  }
  function selectPerson(person: Person) {
    history.pushState(null, '', `?id=${encodeURIComponent(person.id)}`);
    setRequestedId(person.id);
    loadPerson(person);
    setEditing(false);
  }
  const overlays = (
    <>
      {editing && (
        <PersonPicker
          persons={archive.persons}
          onSelect={selectPerson}
          onCreate={() => {
            setEditing(false);
            setCreating(true);
          }}
          onClose={() => setEditing(false)}
        />
      )}
      {creating && (
        <PersonEditor
          onClose={() => setCreating(false)}
          onSave={async (p) => {
            await archive.put(p);
            selectPerson(p);
          }}
        />
      )}
    </>
  );
  const solar =
    saved && !saved.unknownTime
      ? calculateTrueSolarTime({
          year: Number(saved.year),
          month: Number(saved.month),
          day: Number(saved.day),
          clockHour: Number(saved.clockHour),
          clockMinute: Number(saved.clockMinute),
          longitude: saved.province ? saved.longitude : undefined,
        })
      : null;
  const solarText = solar
    ? `${String(solar.hour).padStart(2, '0')}:${String(solar.minute).padStart(2, '0')}:${String(solar.second).padStart(2, '0')} ${BRANCHES[solar.branch]}时`
    : '时辰不详';
  if (!ready) return <main className="chart-entry">正在恢复命盘…</main>;
  if (!chart)
    return (
      <main className="chart-entry">
        <span className="entry-symbol">
          <Sparkles size={30} aria-hidden="true" />
        </span>
        <h1>紫微斗数排盘</h1>
        {(error || archive.error) && <p role="alert">{error || archive.error}</p>}
        <p className="mb-5">
          {archive.persons.length
            ? '选择一份档案开始排盘。'
            : '新建第一份档案，保存出生信息并排盘。'}
        </p>
        <div className="archive-actions">
          <button className="archive-primary" onClick={() => setCreating(true)}>
            新建档案
          </button>
          {!!archive.persons.length && (
            <button className="archive-button" onClick={() => setEditing(true)}>
              选择档案
            </button>
          )}
        </div>
        {overlays}
      </main>
    );
  const lunar = chart.lunarInfo;
  const workspaceProps = {
    chart,
    person: activePerson,
    solarTime: solarText,
    gengYearSihua: settings.chart.gengYearSihua,
  };
  return (
    <main className="chart-page">
      <header className="chart-heading">
        <div>
          <span className="page-eyebrow">命盘总览</span>
          <h1>
            {saved?.name.trim() || '未命名'}{' '}
            <span className="chart-gender">{chart.birthInfo.gender === 'male' ? '男' : '女'}</span>
          </h1>
          <button type="button" onClick={() => setEditing(true)}>
            切换命盘 <ChevronDown size={16} aria-hidden="true" />
          </button>
        </div>
        <p>
          <span>
            公历 {saved?.year}-{saved?.month}-{saved?.day}{' '}
            {saved?.unknownTime
              ? '时辰不详'
              : `${saved?.clockHour.padStart(2, '0')}:${saved?.clockMinute.padStart(2, '0')}`}
          </span>
          <span>{chart.birthInfo.city || chart.birthInfo.province || '出生地未填写'}</span>
        </p>
        <details className="chart-birth-details">
          <summary>出生信息与命盘摘要</summary>
          <p>
            <span>农历 {formatLunarDate(lunar)}</span>
            <span>真太阳时 {solarText}</span>
            <span>{chart.wuxingJuName}</span>
            <span>
              命主 {chart.mingZhu} / 身主 {chart.shenZhu}
            </span>
          </p>
        </details>
      </header>
      {(error || archive.error) && <p role="alert">{error || archive.error}</p>}
      <ChartWorkspace key={revision} {...workspaceProps} />
      {overlays}
    </main>
  );
}
