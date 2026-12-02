/**
 * /library/[book] — 单部古籍目录页
 */

import Link from 'next/link';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import PageHeading from '@/components/shell/PageHeading';
import { notFound } from 'next/navigation';
import { ALL_BOOKS, getBookBySlug } from '@/lib/classics';

export async function generateStaticParams() {
  return ALL_BOOKS.map((b) => ({ book: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ book: string }> }) {
  const { book: slug } = await params;
  const book = getBookBySlug(slug);
  if (!book) return {};
  return {
    title: `《${book.title}》· ${book.dynasty} · 紫微斗数古籍原典库`,
    description: book.intro,
  };
}

export default async function BookPage({ params }: { params: Promise<{ book: string }> }) {
  const { book: slug } = await params;
  const book = getBookBySlug(slug);
  if (!book) notFound();

  return (
    <main className="library-page library-reading">
      <Link className="library-back" href="/library">
        <ArrowLeft size={18} aria-hidden="true" />
        返回古籍库
      </Link>
      <PageHeading
        title={book.title}
        eyebrow={`${book.dynasty} · ${book.author}`}
        description={book.intro}
      />
      <section className="library-chapters" aria-label="章节目录">
        <h2>章节目录 · {book.chapters.length} 章</h2>
        {book.chapters.map((chapter, i) => (
          <Link key={i} href={`/library/${book.slug}/${i}`}>
            <span className="library-chapter-number">{String(i + 1).padStart(2, '0')}</span>
            <div className="chapter-name">
              <h3>{chapter.title}</h3>
              {chapter.subtitle && <small>{chapter.subtitle}</small>}
            </div>
            <span className="library-chapter-count">{chapter.paragraphs.length} 段</span>
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        ))}
      </section>
    </main>
  );
}
