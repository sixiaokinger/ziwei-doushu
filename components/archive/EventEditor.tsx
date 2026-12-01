'use client';
import { useState, type FormEvent } from 'react';
import { EVENT_CATEGORIES, type LifeEvent } from '@/lib/archive/types';
import ArchiveDialog from './ArchiveDialog';
export default function EventEditor({
  event,
  onSave,
  onClose,
}: {
  event?: LifeEvent;
  onSave: (event: LifeEvent) => Promise<unknown>;
  onClose: () => void;
}) {
  const [year, setYear] = useState(String(event?.year ?? new Date().getFullYear()));
  const [month, setMonth] = useState(event?.month ? String(event.month) : '');
  const [day, setDay] = useState(event?.day ? String(event.day) : '');
  const [category, setCategory] = useState<LifeEvent['category']>(event?.category ?? '其他');
  const [text, setText] = useState(event?.text ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const y = Number(year),
      m = Number(month),
      d = Number(day);
    if ((day && !month) || (day && new Date(y, m, 0).getDate() < d) || !text.trim()) {
      setError('请填写有效日期与事件内容；填写日时也需要填写月。');
      return;
    }
    setBusy(true);
    try {
      await onSave({
        id: event?.id ?? crypto.randomUUID(),
        year: y,
        month: month ? m : undefined,
        day: day ? d : undefined,
        category,
        text: text.trim(),
      });
      onClose();
    } catch {
      setError('事件保存失败，请重试。');
    } finally {
      setBusy(false);
    }
  }
  return (
    <ArchiveDialog
      title={event ? '编辑事件' : '添加事件'}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="archive-fields" onSubmit={submit}>
        <div className="grid grid-cols-3 gap-3">
          <label>
            年
            <input
              type="number"
              min={1900}
              max={9999}
              required
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
          <label>
            月（可选）
            <input
              type="number"
              min={1}
              max={12}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
          <label>
            日（可选）
            <input
              type="number"
              min={1}
              max={31}
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
        </div>
        <label>
          类别
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as LifeEvent['category'])}
          >
            {EVENT_CATEGORIES.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          事件内容
          <textarea required rows={4} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="archive-primary" disabled={busy}>
          {busy ? '保存中…' : '保存事件'}
        </button>
      </form>
    </ArchiveDialog>
  );
}
