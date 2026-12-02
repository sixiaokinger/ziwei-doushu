'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  ChevronRight,
  Pencil,
  LayoutGrid,
  Users,
  ArrowLeft,
  FolderOpen,
} from 'lucide-react';
import PageHeading from '@/components/shell/PageHeading';
import { useArchive } from '@/lib/archive/useArchive';
import { sortEvents, type Person, type LifeEvent } from '@/lib/archive/types';
import PersonEditor from '@/components/archive/PersonEditor';
import EventEditor from '@/components/archive/EventEditor';
import ArchiveDialog from '@/components/archive/ArchiveDialog';

export default function ArchivePage() {
  const archive = useArchive();
  const [id, setId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState('');
  const [editor, setEditor] = useState<Person | 'new' | null>(null);
  const [eventEditor, setEventEditor] = useState<LifeEvent | 'new' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const read = () => setId(new URLSearchParams(location.search).get('id'));
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  function select(next: string | null) {
    history.pushState(null, '', next ? `?id=${encodeURIComponent(next)}` : '/archive/');
    setId(next);
    setError('');
  }
  const tags = [...new Set(archive.persons.flatMap((p) => p.tags))];
  const rows = archive.persons.filter(
    (p) => `${p.name} ${p.note}`.includes(search.trim()) && (!tag || p.tags.includes(tag)),
  );
  const person = archive.persons.find((p) => p.id === id) ?? (!id ? rows[0] : undefined);
  async function saveEvents(events: LifeEvent[]) {
    if (person) await archive.put({ ...person, events });
  }
  return (
    <main className="archive-page">
      <PageHeading
        title="命盘档案"
        eyebrow="我的档案"
        description={`已保存 ${archive.persons.length} 位人物，出生信息与人生记录随时查阅。`}
        action={
          <button className="archive-primary" onClick={() => setEditor('new')}>
            <Plus size={20} /> 新建档案
          </button>
        }
      />
      {(archive.error || error) && (
        <p role="alert" className="mb-4 text-hua-ji">
          {error || archive.error}
        </p>
      )}
      {!archive.ready ? (
        <p>正在读取档案…</p>
      ) : (
        <div className={`archive-layout ${id ? 'has-selection' : ''}`}>
          <aside className="archive-list archive-card">
            <label className="archive-search">
              <Search size={20} />
              <input
                aria-label="搜索姓名或备注"
                placeholder="搜索姓名或备注"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="archive-tags">
              {['', ...tags].map((v) => (
                <button key={v} aria-pressed={tag === v} onClick={() => setTag(v)}>
                  {v || '全部'}
                </button>
              ))}
            </div>
            {rows.map((p) => (
              <button
                className="archive-person"
                key={p.id}
                aria-pressed={person?.id === p.id}
                onClick={() => select(p.id)}
              >
                <span className="archive-avatar">{Array.from(p.name)[0]}</span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">{p.name}</strong>
                  <span className="text-sm text-ink-2">
                    {p.birth.year}-{p.birth.month}-{p.birth.day}
                  </span>
                </span>
                {p.tags[0] && <span className="archive-badge">{p.tags[0]}</span>}
                <ChevronRight size={18} />
              </button>
            ))}
            {!rows.length && (
              <div className="ui-empty">
                <FolderOpen size={32} aria-hidden="true" />
                <p>
                  {archive.persons.length ? '没有匹配的档案。' : '暂无档案，点击「新建档案」开始。'}
                </p>
                {archive.persons.length > 0 && (
                  <button
                    className="archive-button"
                    onClick={() => {
                      setSearch('');
                      setTag('');
                    }}
                  >
                    清除筛选
                  </button>
                )}
              </div>
            )}
          </aside>
          <section className="archive-detail archive-card">
            <button className="archive-back mb-4 lg:hidden" onClick={() => select(null)}>
              <ArrowLeft size={18} aria-hidden="true" /> 返回档案列表
            </button>
            {!person ? (
              <p>{id ? '该档案不存在或已删除。' : '选择一位人物查看详情。'}</p>
            ) : (
              <>
                <header className="archive-detail-heading">
                  <h2>
                    {person.name} · {person.gender === 'male' ? '男' : '女'}
                  </h2>
                  <div className="archive-actions">
                    <Link
                      className="archive-button"
                      href={`/chart?id=${encodeURIComponent(person.id)}`}
                    >
                      <LayoutGrid size={19} /> 排盘
                    </Link>
                    <Link
                      className="archive-button"
                      href={`/heming?a=${encodeURIComponent(person.id)}`}
                    >
                      <Users size={19} /> 与…合盘
                    </Link>
                    <button className="archive-button" onClick={() => setEditor(person)}>
                      <Pencil size={18} /> 编辑
                    </button>
                    <button
                      className="archive-button text-hua-ji"
                      onClick={() => setDeleting(true)}
                    >
                      删除
                    </button>
                  </div>
                </header>
                <div className="archive-info">
                  <section className="archive-card">
                    <h3>出生信息</h3>
                    <dl>
                      <div>
                        <dt>公历</dt>
                        <dd>
                          {person.birth.year}-{person.birth.month}-{person.birth.day}{' '}
                          {person.birth.unknownTime
                            ? '时辰不详'
                            : `${person.birth.clockHour.padStart(2, '0')}:${person.birth.clockMinute.padStart(2, '0')}`}
                        </dd>
                      </div>
                      <div>
                        <dt>出生地</dt>
                        <dd>{person.birth.city || person.birth.province || '未填写'}</dd>
                      </div>
                      <div>
                        <dt>性别</dt>
                        <dd>{person.gender === 'male' ? '男' : '女'}</dd>
                      </div>
                      <div>
                        <dt>时间来源</dt>
                        <dd>{person.timeSource}</dd>
                      </div>
                    </dl>
                  </section>
                  <div className="space-y-4 min-w-0">
                    <section className="archive-card">
                      <h3>标签</h3>
                      <div className="archive-tags">
                        {person.tags.length
                          ? person.tags.map((v) => (
                              <span className="archive-badge" key={v}>
                                {v}
                              </span>
                            ))
                          : '暂无标签'}
                      </div>
                    </section>
                    <section className="archive-card">
                      <h3>备注</h3>
                      <p className="whitespace-pre-wrap break-words">{person.note || '暂无备注'}</p>
                    </section>
                  </div>
                </div>
                <section className="archive-card mt-5">
                  <header className="archive-detail-heading">
                    <h3>事件记录</h3>
                    <button className="archive-primary" onClick={() => setEventEditor('new')}>
                      <Plus size={19} /> 添加事件
                    </button>
                  </header>
                  <ol className="archive-timeline">
                    {sortEvents(person.events).map((event) => (
                      <li key={event.id}>
                        <strong>
                          {event.year}
                          {event.month ? `.${event.month}` : ''}
                          {event.day ? `.${event.day}` : ''}
                        </strong>
                        <span className="archive-badge">{event.category}</span>
                        <p className="whitespace-pre-wrap break-words">{event.text}</p>
                        <div className="flex gap-3 text-sm">
                          <button onClick={() => setEventEditor(event)}>编辑</button>
                          <button
                            className="text-hua-ji"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await saveEvents(person.events.filter((v) => v.id !== event.id));
                              } catch {
                                setError('删除事件失败，请重试。');
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            删除
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                  {!person.events.length && <p className="py-6 text-ink-3">暂无事件记录。</p>}
                </section>
              </>
            )}
          </section>
        </div>
      )}
      {editor && (
        <PersonEditor
          person={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(null)}
          onSave={async (p) => {
            await archive.put(p);
            select(p.id);
          }}
        />
      )}
      {eventEditor && person && (
        <EventEditor
          event={eventEditor === 'new' ? undefined : eventEditor}
          onClose={() => setEventEditor(null)}
          onSave={(event) => saveEvents([...person.events.filter((v) => v.id !== event.id), event])}
        />
      )}
      {deleting && person && (
        <ArchiveDialog
          title="确认删除档案"
          onClose={() => {
            if (!busy) setDeleting(false);
          }}
        >
          <p>删除「{person.name}」及其全部事件记录？此操作无法撤销。</p>
          <div className="archive-actions mt-5">
            <button className="archive-button" disabled={busy} onClick={() => setDeleting(false)}>
              取消
            </button>
            <button
              className="archive-primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await archive.remove(person.id);
                  setDeleting(false);
                  select(null);
                } catch {
                  setError('删除档案失败，请重试。');
                } finally {
                  setBusy(false);
                }
              }}
            >
              确认删除
            </button>
          </div>
        </ArchiveDialog>
      )}
    </main>
  );
}
