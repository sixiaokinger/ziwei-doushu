'use client';
import { useEffect, useId, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';

export default function LibrarySearch({ initialQuery = '' }: { initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();
  const id = useId();
  const router = useRouter();
  useEffect(() => setQ(initialQuery), [initialQuery]);
  return (
    <form
      className="library-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim())
          startTransition(() => router.push(`/library/search?q=${encodeURIComponent(q.trim())}`));
      }}
    >
      <Search size={20} aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>
        搜索古籍原文
      </label>
      <input
        id={id}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="搜索星曜、格局或原文"
        type="search"
      />
      <button className="archive-primary" disabled={isPending || !q.trim()}>
        {isPending ? '搜索中' : '搜索'}
      </button>
    </form>
  );
}
