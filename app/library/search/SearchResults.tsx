'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Search } from 'lucide-react';
import { searchClassics, getParagraphById } from '@/lib/classics';
import PageHeading from '@/components/shell/PageHeading';
import LibrarySearch from '../LibrarySearch';

export default function SearchResults() {
  const searchParams = useSearchParams();
  const q = searchParams.get('q')?.trim() || '';
  const hits = q ? searchClassics(q, 50) : [];
  return (
    <main className="library-page library-reading">
      <Link className="library-back" href="/library">
        <ArrowLeft size={18} aria-hidden="true" />
        返回古籍库
      </Link>
      <PageHeading
        title={q ? `“${q}”的搜索结果` : '搜索古籍'}
        description={
          q
            ? `找到 ${hits.length}${hits.length === 50 ? ' 条匹配（最多显示 50 条）' : ' 条原文匹配'}，点击查看所在章节。`
            : '输入星曜、格局或原文片段开始查找。'
        }
      />
      <LibrarySearch initialQuery={q} />
      {!hits.length ? (
        <div className="ui-empty">
          <Search size={32} aria-hidden="true" />
          <p>{q ? '暂无匹配，试试更短的词语或其他星曜名称。' : '例如：紫微、化忌、七杀朝斗。'}</p>
        </div>
      ) : (
        <div className="library-results">
          {hits.map((hit) => (
            <Link
              className="library-result"
              key={hit.paragraphId}
              href={`/library/${hit.bookSlug}/${getParagraphById(hit.paragraphId)?.chapterIdx ?? 0}#${hit.paragraphId}`}
            >
              <header>
                <strong>《{hit.bookTitle}》</strong>
                <span>{hit.chapterTitle}</span>
              </header>
              <p dangerouslySetInnerHTML={{ __html: hit.snippet }} />
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
