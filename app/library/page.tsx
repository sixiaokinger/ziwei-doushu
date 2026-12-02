/**
 * 古籍原典查询库 · 主页
 *
 * 列出所有收录古籍 + 全局搜索入口
 */

import Link from 'next/link';
import { ALL_BOOKS, TOTAL_PARAGRAPHS } from '@/lib/classics';
import LibrarySearch from './LibrarySearch';
import PageHeading from '@/components/shell/PageHeading';
import { ArrowUpRight, BookOpen } from 'lucide-react';

export const metadata = {
  title: '倪师方法论 · 古籍原典库 · 紫微斗数全集 / 全书 / 骨髓赋',
  description:
    '紫微斗数权威古籍全文检索：《紫微斗数全集》《紫微斗数全书》《骨髓赋》倪海厦《天纪》引证来源',
};

export default function LibraryHomePage() {
  return (
    <main className="library-page">
      <PageHeading
        title="古籍原典库"
        eyebrow="研读与查证"
        description={`收录 ${ALL_BOOKS.length} 部古籍、${TOTAL_PARAGRAPHS} 段原文，从星曜与格局查起。`}
      />
      <LibrarySearch />
      <div className="library-suggestions">
        <span>试试搜索</span>
        {['紫微', '化忌', '七杀朝斗', '机月同梁'].map((q) => (
          <Link key={q} href={`/library/search?q=${encodeURIComponent(q)}`}>
            {q}
          </Link>
        ))}
      </div>
      <div className="library-books">
        {ALL_BOOKS.map((book) => (
          <Link className="library-book" key={book.slug} href={`/library/${book.slug}`}>
            <span className="library-book-icon">
              <BookOpen size={23} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <small>
              {book.dynasty} · {book.author.split(' ')[0]}
            </small>
            <h2>{book.title}</h2>
            <p>{book.intro}</p>
            <footer>
              <span>
                {book.chapters.length} 章节 ·{' '}
                {book.chapters.reduce((n, c) => n + c.paragraphs.length, 0)} 段原文
              </span>
              <ArrowUpRight size={19} aria-hidden="true" />
            </footer>
          </Link>
        ))}
      </div>
      <p className="library-about">原文、白话与研读注释分开展示，方便对照查阅。</p>
    </main>
  );
}
