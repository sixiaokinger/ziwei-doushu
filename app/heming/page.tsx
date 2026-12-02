'use client';
import { useState, useCallback, useRef, useEffect } from 'react';
import Link from 'next/link';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, LoaderCircle, Sparkles, Users } from 'lucide-react';
import PageHeading from '@/components/shell/PageHeading';
import { useArchive } from '@/lib/archive/useArchive';
import BirthForm, { type BirthFormState } from '@/components/BirthForm';
import { formToBirthInfo } from '@/lib/ziwei/share';
import { generateChart as buildChart } from '@/lib/ziwei/algorithm';
import type { BirthInfo, ZiweiChart } from '@/lib/ziwei/types';

function AiContent({ text, streaming }: { text: string; streaming?: boolean }) {
  return (
    <div className="ai-markdown">
      <Markdown remarkPlugins={[remarkGfm]}>{text}</Markdown>
      {streaming && (
        <p role="status" className="ui-note">
          正在生成…
        </p>
      )}
    </div>
  );
}

export default function HemingPage() {
  const archive = useArchive();
  const [side, setSide] = useState<'A' | 'B'>('A');
  const [selectedA, setSelectedA] = useState('');
  const [selectedB, setSelectedB] = useState('');
  const [profilesReady, setProfilesReady] = useState(false);
  const restored = useRef(false);
  useEffect(() => {
    if (!archive.ready || restored.current) return;
    restored.current = true;
    const id = new URLSearchParams(location.search).get('a');
    if (archive.persons.some((p) => p.id === id)) setSelectedA(id!);
    setProfilesReady(true);
  }, [archive.ready, archive.persons]);

  // ─── 双方命盘状态 ─────────────────────────────────────────
  const [chartA, setChartA] = useState<ZiweiChart | null>(null);
  const [chartB, setChartB] = useState<ZiweiChart | null>(null);
  // 双方表单状态由 BirthForm onFormSave 同步到此处，统一按钮触发起盘
  const [formA, setFormA] = useState<BirthFormState | null>(null);
  const [formB, setFormB] = useState<BirthFormState | null>(null);

  // ─── AI 合盘分析状态 ─────────────────────────────────────
  const [analysis, setAnalysis] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [question, setQuestion] = useState('');
  const [analysisError, setAnalysisError] = useState(false);
  // 开源版不含 /api/heming：接口 404 时单独说明，而不是让用户反复重试
  const [apiMissing, setApiMissing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const analysisRef = useRef<HTMLDivElement>(null);

  // ─── 起盘（单次调用，返回 chart 给统一流程使用）──────────
  // 开源版不含后端 /api/generate：直接用本仓库的排盘引擎在浏览器里起盘
  const generateChart = useCallback(async (info: BirthInfo): Promise<ZiweiChart | null> => {
    try {
      return buildChart(info);
    } catch {
      return null;
    }
  }, []);

  // 表单是否填齐
  const isFormReady = (f: BirthFormState | null): boolean =>
    !!(
      f &&
      f.year &&
      f.month &&
      f.day &&
      f.gender &&
      (f.unknownTime || (f.clockHour !== '' && f.clockMinute !== ''))
    );

  // ─── 统一入口：起盘 + 合盘分析 ─────────────────────────────
  const runAnalysis = useCallback(
    async (q?: string) => {
      setFormError(null);
      if (!isFormReady(formA) || !isFormReady(formB)) {
        setFormError('请先填写双方完整出生信息');
        return;
      }
      setAnalyzing(true);
      setAnalysis('');
      setAnalysisError(false);

      try {
        // 每次按当前表单起盘，避免编辑出生信息后复用旧盘。
        const [cA, cB] = await Promise.all([
          generateChart(formToBirthInfo(formA!)),
          generateChart(formToBirthInfo(formB!)),
        ]);
        if (!cA || !cB) {
          setAnalysisError(true);
          setAnalyzing(false);
          return;
        }
        setChartA(cA);
        setChartB(cB);

        const res = await fetch('/api/heming', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chartA: cA, chartB: cB, question: q ?? undefined }),
        });
        if (res.status === 404) {
          setApiMissing(true);
          throw new Error('api-missing');
        }
        if (!res.ok || !res.body) throw new Error();

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let text = '';
        let pendingLine = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          pendingLine += decoder.decode(value, { stream: true });
          const lines = pendingLine.split('\n');
          pendingLine = lines.pop() ?? '';
          for (const rawLine of lines) {
            const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6);
            if (data === '[DONE]') break;
            try {
              const delta = JSON.parse(data).delta?.text ?? '';
              text += delta;
              setAnalysis(text);
            } catch {
              /* skip */
            }
          }
        }
        // scroll to analysis
        setTimeout(
          () => analysisRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
          100,
        );
      } catch {
        setAnalysisError(true);
      } finally {
        setAnalyzing(false);
      }
    },
    [formA, formB, generateChart],
  );

  // Presentation
  if (!profilesReady)
    return (
      <main className="heming-page">
        <p role="status">正在读取人物档案…</p>
      </main>
    );
  const people = [
    {
      id: 'A' as const,
      label: '甲方',
      selected: selectedA,
      onSelect: setSelectedA,
      form: formA,
      onForm: setFormA,
    },
    {
      id: 'B' as const,
      label: '乙方',
      selected: selectedB,
      onSelect: setSelectedB,
      form: formB,
      onForm: setFormB,
    },
  ];
  return (
    <main className="heming-page">
      <PageHeading
        title="紫微合盘"
        eyebrow="两个人的命盘"
        description="从彼此的命盘出发，了解关系中的契合与相处之道。"
      />
      <div className="heming-person-tabs" aria-label="选择填写人物">
        {people.map((p) => (
          <button
            key={p.id}
            aria-pressed={side === p.id}
            aria-controls={`heming-${p.id}`}
            onClick={() => setSide(p.id)}
          >
            {isFormReady(p.form) && <Check size={16} aria-hidden="true" />}
            {p.label}信息
          </button>
        ))}
      </div>
      <div className="heming-grid">
        {people.map((p) => (
          <section
            id={`heming-${p.id}`}
            key={p.id}
            className={`heming-person${side !== p.id ? ' is-inactive' : ''}`}
            aria-label={`${p.label}出生信息`}
          >
            <header className="heming-person-heading">
              <span>{p.id}</span>
              <div>
                <h2>{p.label}信息</h2>
                <p>选择已有档案，或填写出生信息</p>
              </div>
            </header>
            <fieldset disabled={analyzing}>
              <label className="heming-person-picker">
                从档案选择
                <select
                  aria-label={`${p.label}档案`}
                  value={p.selected}
                  onChange={(e) => p.onSelect(e.target.value)}
                >
                  <option value="">手动填写</option>
                  {archive.persons.map((person) => (
                    <option value={person.id} key={person.id}>
                      {person.name} · {person.birth.year}-{person.birth.month}-{person.birth.day}
                    </option>
                  ))}
                </select>
              </label>
              <BirthForm
                key={p.selected || 'manual'}
                hideSubmit
                initialData={archive.persons.find((person) => person.id === p.selected)?.birth}
                onSubmit={() => {}}
                onFormSave={p.onForm}
              />
            </fieldset>
          </section>
        ))}
      </div>
      <section ref={analysisRef} className="heming-analysis" aria-label="合盘分析">
        <header>
          <Users size={21} aria-hidden="true" />
          <h2>关系解读</h2>
        </header>
        {!analysis && !analyzing && (
          <div className="heming-start">
            <p>
              填写双方出生信息，解读契合之处与相处建议。
              <br />
              感情、亲子、朋友与合作关系，都可以从这里开始。
            </p>
            <button
              className="archive-primary"
              onClick={() => {
                if (!isFormReady(formA)) setSide('A');
                else if (!isFormReady(formB)) setSide('B');
                void runAnalysis();
              }}
            >
              <Sparkles size={18} aria-hidden="true" />
              开始合盘分析
            </button>
          </div>
        )}
        {formError && (
          <p className="ui-error" role="alert">
            {formError}
          </p>
        )}
        {analyzing && !analysis && (
          <p className="heming-loading" role="status">
            <LoaderCircle className="ui-spinner" size={20} />
            正在对比双方命盘…
          </p>
        )}
        {analysis && <AiContent text={analysis} streaming={analyzing} />}
        {analysisError && (
          <p className="ui-error" role="alert">
            {apiMissing ? (
              <>
                合盘分析服务暂不可用。你仍可在
                <Link href="/chart" className="underline">
                  排盘页
                </Link>
                查看个人命盘。
              </>
            ) : (
              '分析暂时不可用，请检查出生信息后重试。'
            )}
          </p>
        )}
      </section>
      {analysis && (
        <section className="heming-followup">
          <label htmlFor="heming-question">继续聊聊这段关系</label>
          <div className="heming-prompts">
            {['感情匹配度如何？', '适合合伙创业吗？', '哪方面最容易产生矛盾？'].map((q) => (
              <button
                key={q}
                disabled={analyzing}
                onClick={() => {
                  setQuestion(q);
                  void runAnalysis(q);
                }}
              >
                {q}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!analyzing && question.trim()) void runAnalysis(question.trim());
            }}
          >
            <input
              id="heming-question"
              className="input-base"
              value={question}
              disabled={analyzing}
              placeholder="说说你关心的相处问题…"
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button className="archive-primary" disabled={analyzing || !question.trim()}>
              追问
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
