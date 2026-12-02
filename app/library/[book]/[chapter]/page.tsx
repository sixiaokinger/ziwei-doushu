/**
 * /library/[book]/[chapter] — 单章节阅读页
 */

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import PageHeading from '@/components/shell/PageHeading';
import { notFound } from 'next/navigation';
import { ALL_BOOKS, getChapter } from '@/lib/classics';

export async function generateStaticParams() {
  return ALL_BOOKS.flatMap((b) => b.chapters.map((_, i) => ({ book: b.slug, chapter: String(i) })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ book: string; chapter: string }>;
}) {
  const { book: bookSlug, chapter: chIdx } = await params;
  const result = getChapter(bookSlug, parseInt(chIdx));
  if (!result) return {};
  return {
    title: `${result.chapter.title} · 《${result.book.title}》· 紫微斗数古籍`,
    description: result.chapter.subtitle || `《${result.book.title}》${result.chapter.title}原文`,
  };
}

export default async function ChapterPage({
  params,
}: {
  params: Promise<{ book: string; chapter: string }>;
}) {
  const { book: bookSlug, chapter: chIdx } = await params;
  const result = getChapter(bookSlug, parseInt(chIdx));
  if (!result) notFound();

  const { book, chapter, chapterIdx } = result;
  const prevIdx = chapterIdx - 1;
  const nextIdx = chapterIdx + 1;

  return (
    <main className="library-page library-reading">
      <Link className="library-back" href={`/library/${book.slug}`}>
        <ArrowLeft size={18} aria-hidden="true" />《{book.title}》目录
      </Link>
      <PageHeading
        title={chapter.title}
        eyebrow={`第 ${chapterIdx + 1} 章 · ${book.title}`}
        description={chapter.subtitle || `${book.dynasty} · ${book.author}`}
      />
      <article className="library-prose" aria-label="古籍正文">
        {chapter.paragraphs.map((p) => (
          <section key={p.id} id={p.id} className="library-paragraph">
            <div className="library-original">
              <span>{String(p.idx).padStart(2, '0')}</span>
              <p>{p.text}</p>
            </div>
            {p.translation && (
              <p className="library-annotation">
                <strong>白话</strong>
                {p.translation}
              </p>
            )}
            {p.niNote && (
              <p className="library-annotation">
                <strong>倪师注</strong>
                {p.niNote}
              </p>
            )}
          </section>
        ))}
      </article>
      <nav className="library-chapter-nav" aria-label="章节翻页">
        {prevIdx >= 0 && (
          <Link href={`/library/${book.slug}/${prevIdx}`}>
            <small>← 上一章</small>
            {book.chapters[prevIdx].title}
          </Link>
        )}
        {nextIdx < book.chapters.length && (
          <Link className="next" href={`/library/${book.slug}/${nextIdx}`}>
            <small>下一章 →</small>
            {book.chapters[nextIdx].title}
          </Link>
        )}
      </nav>
    </main>
  );
}
