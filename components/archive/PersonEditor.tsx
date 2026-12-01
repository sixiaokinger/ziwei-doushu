'use client';
import { useRef, useState } from 'react';
import BirthForm, { type BirthFormState } from '@/components/BirthForm';
import { formToBirthInfo } from '@/lib/ziwei/share';
import { generateChart } from '@/lib/ziwei/algorithm';
import { createPerson, TIME_SOURCES, type Person } from '@/lib/archive/types';
import ArchiveDialog from './ArchiveDialog';
export default function PersonEditor({
  person,
  onSave,
  onClose,
}: {
  person?: Person;
  onSave: (person: Person) => Promise<unknown>;
  onClose: () => void;
}) {
  const draft = useRef<BirthFormState>();
  const [source, setSource] = useState<Person['timeSource']>(person?.timeSource ?? '其他');
  const [tags, setTags] = useState(person?.tags.join('，') ?? '');
  const [note, setNote] = useState(person?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    if (!draft.current || busy) return;
    setBusy(true);
    try {
      const birth = draft.current;
      generateChart(formToBirthInfo(birth));
      const next = person
        ? { ...person, birth, name: birth.name.trim() || '未命名', gender: birth.gender }
        : createPerson(birth);
      await onSave({
        ...next,
        timeSource: source,
        tags: [
          ...new Set(
            tags
              .split(/[,，]/)
              .map((v) => v.trim())
              .filter(Boolean),
          ),
        ],
        note,
      });
      onClose();
    } catch {
      setError('档案保存失败，请检查输入或本机存储后重试。');
    } finally {
      setBusy(false);
    }
  }
  return (
    <ArchiveDialog
      title={person ? '编辑档案' : '新建档案'}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="archive-fields">
        <label>
          时间来源
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as Person['timeSource'])}
          >
            {TIME_SOURCES.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          标签（逗号分隔，可新增）
          <input value={tags} onChange={(e) => setTags(e.target.value)} />
        </label>
        <label>
          备注
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <BirthForm
        initialData={person?.birth}
        onFormSave={(form) => {
          draft.current = form;
        }}
        onSubmit={() => {
          void save();
        }}
        hideSubmit
        loading={busy}
      />
      <button
        className="archive-primary mt-4 w-full"
        disabled={busy}
        type="button"
        onClick={(e) => e.currentTarget.parentElement?.querySelector('form')?.requestSubmit()}
      >
        {busy ? '保存中…' : '保存档案'}
      </button>
    </ArchiveDialog>
  );
}
