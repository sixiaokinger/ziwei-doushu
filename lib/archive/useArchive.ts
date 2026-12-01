'use client';
import { useCallback, useEffect, useState } from 'react';
import * as repository from './db';
import type { Person } from './types';

export function useArchive() {
  const [persons, setPersons] = useState<Person[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => setPersons(await repository.list()), []);
  useEffect(() => {
    let active = true;
    (async () => {
      let message = '';
      try {
        await repository.migrateLegacy(localStorage);
      } catch (e) {
        message = e instanceof Error ? e.message : '旧输入迁移失败，原数据已保留。';
      }
      try {
        const rows = await repository.list();
        if (active) setPersons(rows);
      } catch {
        message = '本机档案存储不可用，请检查浏览器存储权限后重试。';
      }
      if (active) {
        setError(message);
        setReady(true);
      }
    })();
    const update = () => {
      refresh().catch(() => setError('刷新档案失败，请重试。'));
    };
    window.addEventListener('focus', update);
    window.addEventListener('ziwei-archive-changed', update);
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ziwei-archive') : null;
    if (channel) channel.onmessage = update;
    return () => {
      active = false;
      window.removeEventListener('focus', update);
      window.removeEventListener('ziwei-archive-changed', update);
      channel?.close();
    };
  }, [refresh]);
  async function put(person: Person) {
    const saved = await repository.put(person);
    setPersons((rows) => [saved, ...rows.filter((row) => row.id !== saved.id)]);
    return saved;
  }
  async function remove(id: string) {
    await repository.remove(id);
    setPersons((rows) => rows.filter((row) => row.id !== id));
  }
  return { persons, ready, error, put, remove, refresh };
}
