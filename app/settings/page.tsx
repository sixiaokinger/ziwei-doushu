'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Sparkles,
  SlidersHorizontal,
  Monitor,
  Database,
  Eye,
  EyeOff,
  Download,
  Upload,
  Check,
  Save,
} from 'lucide-react';
import { useSettings } from '@/lib/settings/useSettings';
import { DEFAULT_SETTINGS, saveSettings, type AppSettings } from '@/lib/settings/store';
import { ACTIVE_SCHOOL_KEYS } from '@/lib/settings/chart';
import {
  SCHOOL_DEFAULT_CONFIG,
  SCHOOL_OPTIONS,
  SCHOOL_LABELS,
  type SchoolConfig,
} from '@/lib/ziwei/school-config';
import { useTheme } from '@/components/ThemeProvider';
import ArchiveDialog from '@/components/archive/ArchiveDialog';
import { list, importPersons } from '@/lib/archive/db';
import { exportArchive, previewImport } from '@/lib/settings/transfer';
import { openArchiveFile, saveArchiveFile } from '@/lib/settings/files';
import { apiUrl, testConnection } from '@/lib/ai/test-connection';
import { DEEPSEEK_MODELS } from '@/lib/ai/models';
import './settings.css';
const GENG_OPTIONS = [
  { value: 'GYWYT', label: '阳武阴同 · 通行/据称《全集》、明万历《捷览》' },
  { value: 'GYWTY', label: '阳武同阴 · 据称文诚堂本《全书》、陆斌兆一系' },
  { value: 'GYWFT', label: '阳武府同 · 王亭之中州派' },
  { value: 'GYWFX', label: '阳武府相 · 少见，王亭之师说存疑' },
  { value: 'GYWTX', label: '阳武同相 · 据称吴师青藏《铁版神算》本' },
];
const descriptions: Record<keyof SchoolConfig, string> = {
  brightnessSchool: '选择主星、辅星与煞星的亮度依据。',
  leapMonth: '按所选规则确定闰月出生者的排盘月份。',
  lateZishi: '按真太阳时判断晚子时；后三项主盘均按当日，当前引擎不区分八字时柱。',
  gengYearSihua: '选择庚年禄、权、科、忌对应的星曜。',
  tianmaSchool: '按年支或月支确定天马位置。',
  tiankongSchool: '选择天空的起星方法。',
  jiekongSchool: '选择截空、旬空的单星或正副星规则。',
  kuiyueSchool: '选择天魁、天钺的安星表。',
  tianshiTianshang: '选择天使、天伤的位置规则。',
  changshengSchool: '选择长生十二神的起点与顺逆规则。',
};
function Card({
  title,
  icon,
  children,
  id,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  id: string;
}) {
  return (
    <section className="settings-card" id={id}>
      <h2>
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}
export default function SettingsPage() {
  const { settings, ready } = useSettings();
  const [draft, setDraft] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [baseline, setBaseline] = useState(JSON.stringify(DEFAULT_SETTINGS));
  const initialized = useRef(false);
  const { preview } = useTheme();
  const [reveal, setReveal] = useState(false);
  const [custom, setCustom] = useState(false);
  const [message, setMessage] = useState('');
  const [connection, setConnection] = useState('尚未测试');
  const [testing, setTesting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<ReturnType<typeof previewImport> | null>(null);
  const dirty = JSON.stringify(draft) !== baseline;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => {
    if (!ready) return;
    if (!initialized.current || !dirtyRef.current) {
      setDraft(settings);
      setBaseline(JSON.stringify(settings));
      setCustom(!DEEPSEEK_MODELS.includes(settings.ai.model));
      initialized.current = true;
    } else setMessage('其他页面更新了设置；当前草稿已保留，保存会覆盖设置。');
  }, [ready, settings]);
  useEffect(() => {
    if (ready) preview(dirty ? draft.appearance.theme : settings.appearance.theme);
  }, [ready, dirty, draft.appearance.theme, settings.appearance.theme, preview]);
  useEffect(() => () => preview(null), [preview]);
  useEffect(() => {
    if (!dirty) return;
    const navigation = (window as Window & { navigation?: EventTarget }).navigation;
    const navigate = (event: Event) => {
      const transition = event as Event & { canIntercept?: boolean; hashChange?: boolean };
      if (
        transition.canIntercept &&
        !transition.hashChange &&
        !window.confirm('设置尚未保存，确定离开并放弃改动？')
      )
        event.preventDefault();
    };
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const click = (event: MouseEvent) => {
      const anchor = (event.target as Element).closest?.('a[href]');
      if (
        anchor &&
        anchor.getAttribute('href')?.startsWith('#') !== true &&
        !window.confirm('设置尚未保存，确定离开并放弃改动？')
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', unload);
    if (navigation) navigation.addEventListener('navigate', navigate);
    else document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', click, true);
      navigation?.removeEventListener('navigate', navigate);
    };
  }, [dirty]);
  function ai<K extends keyof AppSettings['ai']>(key: K, value: AppSettings['ai'][K]) {
    setDraft((d) => ({ ...d, ai: { ...d.ai, [key]: value } }));
    setConnection('配置已更改，尚未测试');
  }
  function school(key: keyof SchoolConfig) {
    const active = (ACTIVE_SCHOOL_KEYS as readonly string[]).includes(key);
    return (
      <div className="settings-field" key={key}>
        <label htmlFor={'school-' + key}>{SCHOOL_LABELS[key]}</label>
        <div>
          <select
            id={'school-' + key}
            disabled={!active}
            value={draft.chart[key]}
            onChange={(e) =>
              setDraft((d) => ({ ...d, chart: { ...d.chart, [key]: e.target.value } }))
            }
          >
            {(key === 'gengYearSihua' ? GENG_OPTIONS : SCHOOL_OPTIONS[key]).map((o, i) => (
              <option key={o.value} value={o.value}>
                {o.label}
                {i === 0 ? '（默认）' : ''}
              </option>
            ))}
          </select>
          <p className="settings-help">
            {descriptions[key]}
            {key === 'gengYearSihua' && ' 各派说法无定论，出处为二手资料'}
          </p>
        </div>
      </div>
    );
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '操作失败，请重试。');
    } finally {
      setBusy(false);
    }
  }
  function save() {
    try {
      apiUrl(draft.ai.baseUrl, 'models');
      if (!draft.ai.model.trim()) throw new Error('请填写模型名称。');
      if (
        !Number.isInteger(draft.ai.historyLimit) ||
        draft.ai.historyLimit < 0 ||
        draft.ai.historyLimit > 1000
      )
        throw new Error('历史上限须为 0–1000 的整数。');
      const next = saveSettings(draft);
      setDraft(next);
      setBaseline(JSON.stringify(next));
      setMessage('设置已保存；已打开的命盘会按新口径重算。');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '保存失败，请检查本机存储权限。');
    }
  }
  if (!ready) return <main className="p-6">正在读取设置…</main>;
  return (
    <main className="settings-page">
      <header className="settings-heading">
        <div>
          <span className="page-eyebrow">偏好与管理</span>
          <h1>设置</h1>
          <span className="settings-help">
            {dirty ? '有未保存的改动' : '按你的习惯，调整每一处细节。'}
          </span>
        </div>
        <button className="archive-primary" onClick={save}>
          <Save size={17} aria-hidden="true" />
          保存设置
        </button>
      </header>
      <nav className="settings-sections" aria-label="设置分类">
        <a href="#settings-ai">
          <Sparkles size={17} />
          AI 连接
        </a>
        <a href="#settings-chart">
          <SlidersHorizontal size={17} />
          排盘口径
        </a>
        <a href="#settings-appearance">
          <Monitor size={17} />
          外观
        </a>
        <a href="#settings-data">
          <Database size={17} />
          数据
        </a>
      </nav>
      <p role="status" className="settings-status">
        {message}
      </p>
      <div className="settings-grid">
        <Card id="settings-ai" title="AI 连接" icon={<Sparkles />}>
          <p className="settings-help mb-5">
            填写你的 DeepSeek Key。Key 保存在本机，用于测试连接和发起 AI 对话。
          </p>
          <div className="settings-field">
            <label htmlFor="api-key">API Key</label>
            <div className="settings-secret">
              <input
                autoComplete="off"
                spellCheck={false}
                id="api-key"
                type={reveal ? 'text' : 'password'}
                value={draft.ai.apiKey}
                onChange={(e) => ai('apiKey', e.target.value)}
              />
              <button
                aria-label={reveal ? '隐藏 API Key' : '显示 API Key'}
                aria-pressed={reveal}
                onClick={() => setReveal((v) => !v)}
              >
                {reveal ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>
          <div className="settings-field">
            <label htmlFor="base-url">Base URL</label>
            <input
              id="base-url"
              type="url"
              value={draft.ai.baseUrl}
              onChange={(e) => ai('baseUrl', e.target.value)}
            />
          </div>
          <div className="settings-field">
            <label htmlFor="model">模型</label>
            <div>
              <select
                id="model"
                value={custom ? 'custom' : draft.ai.model}
                onChange={(e) => {
                  setCustom(e.target.value === 'custom');
                  ai('model', e.target.value === 'custom' ? '' : e.target.value);
                }}
              >
                {DEEPSEEK_MODELS.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
                <option value="custom">自定义模型</option>
              </select>
              {custom && (
                <input
                  className="mt-2"
                  aria-label="自定义模型名称"
                  value={draft.ai.model}
                  onChange={(e) => ai('model', e.target.value)}
                />
              )}
            </div>
          </div>
          <div className="settings-field">
            <label htmlFor="history-limit">历史长度上限</label>
            <div className="flex items-center gap-3">
              <input
                id="history-limit"
                type="number"
                min={0}
                max={1000}
                step={1}
                value={Number.isNaN(draft.ai.historyLimit) ? '' : draft.ai.historyLimit}
                onChange={(e) => ai('historyLimit', e.target.valueAsNumber)}
              />
              <span className="shrink-0 text-ink-2">条消息</span>
            </div>
          </div>
          <div className="settings-test">
            <button
              className="archive-primary"
              disabled={testing}
              onClick={async () => {
                setTesting(true);
                setConnection('正在测试…');
                try {
                  setConnection(await testConnection(draft.ai.baseUrl, draft.ai.apiKey));
                } catch (e) {
                  setConnection(e instanceof Error ? e.message : '连接失败');
                } finally {
                  setTesting(false);
                }
              }}
            >
              {testing ? '测试中…' : '测试连接'}
            </button>
            <span role="status">{connection}</span>
          </div>
        </Card>
        <Card id="settings-chart" title="排盘口径" icon={<SlidersHorizontal />}>
          {ACTIVE_SCHOOL_KEYS.map(school)}

          <button
            className="archive-button mt-4"
            onClick={() => setDraft((d) => ({ ...d, chart: { ...SCHOOL_DEFAULT_CONFIG } }))}
          >
            恢复默认口径
          </button>
        </Card>
        <Card id="settings-appearance" title="外观" icon={<Monitor />}>
          <fieldset>
            <legend className="sr-only">主题</legend>
            <div className="settings-themes">
              {(['light', 'dark', 'system'] as const).map((t, i) => (
                <label key={t} className={draft.appearance.theme === t ? 'selected' : ''}>
                  <div className={`settings-mini settings-mini-${t}`} aria-hidden="true">
                    <div />
                    <section>
                      {[0, 1, 2, 3].map((n) => (
                        <i key={n} />
                      ))}
                    </section>
                    {draft.appearance.theme === t && <Check />}
                  </div>
                  <span>
                    <input
                      type="radio"
                      name="theme"
                      checked={draft.appearance.theme === t}
                      onChange={() => setDraft((d) => ({ ...d, appearance: { theme: t } }))}
                    />
                    {['浅色（默认）', '深色', '跟随系统'][i]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </Card>
        <Card id="settings-data" title="数据" icon={<Database />}>
          <h3 className="text-lg font-bold mb-2">命盘档案</h3>
          <p className="text-ink-2 mb-6">
            本地保存的出生信息、备注、标签与事件记录。导出不包含 API Key 和设置。
          </p>
          <div className="archive-actions">
            <button
              className="archive-button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const raw = await openArchiveFile();
                  if (raw !== null) setPending(previewImport(raw, await list()));
                })
              }
            >
              <Download size={20} />
              导入档案
            </button>
            <button
              className="archive-button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const saved = await saveArchiveFile(exportArchive(await list()));
                  setMessage(saved ? '已导出档案。' : '已取消导出。');
                })
              }
            >
              <Upload size={20} />
              导出档案
            </button>
          </div>
        </Card>
      </div>
      {pending && (
        <ArchiveDialog
          title="确认导入档案"
          onClose={() => {
            if (!busy) setPending(null);
          }}
        >
          <p className="my-5">
            新增 {pending.added} / 覆盖 {pending.overwrite}（同 id）/ 无效 {pending.invalid}
          </p>
          {pending.duplicates > 0 && (
            <p>文件内重复 id {pending.duplicates} 条，使用最后一条有效记录。</p>
          )}
          <p className="settings-help mb-5">无效记录不会写入。确认后覆盖相同 id 的档案。</p>
          <div className="archive-actions">
            <button className="archive-button" disabled={busy} onClick={() => setPending(null)}>
              取消
            </button>
            <button
              className="archive-primary"
              disabled={busy || !pending.persons.length}
              onClick={() =>
                run(async () => {
                  await importPersons(pending.persons);
                  setPending(null);
                  setMessage('档案导入完成。');
                })
              }
            >
              {busy ? '正在写入…' : '确认导入'}
            </button>
          </div>
        </ArchiveDialog>
      )}
    </main>
  );
}
