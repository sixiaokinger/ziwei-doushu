'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/chart');
  }, [router]);

  return <p className="p-6 text-ink-2">正在进入<Link href="/chart" className="text-accent underline">排盘</Link>…</p>;
}
