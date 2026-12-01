'use client';
import { useState } from 'react';
import type { Person } from '@/lib/archive/types';
import ArchiveDialog from './ArchiveDialog';
export default function PersonPicker({
  persons,
  onSelect,
  onCreate,
  onClose,
}: {
  persons: Person[];
  onSelect: (person: Person) => void;
  onCreate: () => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const rows = persons.filter((p) => `${p.name} ${p.note}`.includes(search.trim()));
  return (
    <ArchiveDialog title="切换命盘" onClose={onClose}>
      <div className="archive-fields">
        <input
          aria-label="搜索档案"
          placeholder="搜索姓名或备注"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
        <button className="archive-primary" onClick={onCreate}>
          ＋ 新建档案
        </button>
        {rows.map((p) => (
          <button key={p.id} className="archive-person" onClick={() => onSelect(p)}>
            <strong>{p.name}</strong>
            <span>
              {p.birth.year}-{p.birth.month}-{p.birth.day}
            </span>
          </button>
        ))}
        {!rows.length && <p>没有匹配的档案。</p>}
      </div>
    </ArchiveDialog>
  );
}
