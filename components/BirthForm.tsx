'use client';
import { useState, useMemo, useEffect, useId } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import type { BirthInfo } from '@/lib/ziwei/types';
import { SHICHEN } from '@/lib/ziwei/constants';
import { PROVINCES } from '@/lib/ziwei/cities';
import { formToBirthInfo, formToTrueSolarTime } from '@/lib/ziwei/share';

export interface BirthFormState {
  name: string;
  year: string;
  month: string;
  day: string;
  clockHour: string;
  clockMinute: string;
  unknownTime: boolean;
  province: string;
  city: string;
  longitude: number;
  gender: 'male' | 'female';
}

interface BirthFormProps {
  onSubmit: (info: BirthInfo) => void;
  loading?: boolean;
  initialData?: Partial<BirthFormState>;
  onFormSave?: (data: BirthFormState) => void;
  /** 隐藏内部「立即起盘」按钮（合盘等场景由父级统一触发） */
  hideSubmit?: boolean;
}

const SHICHEN_NAMES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 检查日期是否合法 */
function isValidDate(y: number, m: number, d: number): boolean {
  if (!y || !m || !d) return false;
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export default function BirthForm({
  onSubmit,
  loading,
  initialData,
  onFormSave,
  hideSubmit,
}: BirthFormProps) {
  const fieldId = useId();
  const reducedMotion = useReducedMotion();
  const [form, setForm] = useState<BirthFormState>({
    name: initialData?.name ?? '',
    year: initialData?.year ?? '',
    month: initialData?.month ?? '',
    day: initialData?.day ?? '',
    clockHour: initialData?.clockHour ?? '8',
    clockMinute: initialData?.clockMinute ?? '0',
    unknownTime: initialData?.unknownTime ?? false,
    province: initialData?.province ?? '',
    city: initialData?.city ?? '',
    longitude: initialData?.longitude ?? 120,
    gender: initialData?.gender ?? 'male',
  });

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // 表单状态变化时实时同步给父级（合盘等场景下父级靠这个收集双方数据）
  useEffect(() => {
    onFormSave?.({ ...form });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  const cityList = useMemo(() => {
    const prov = PROVINCES.find((p) => p.name === form.province);
    return prov ? prov.cities : [];
  }, [form.province]);

  const solarTime = formToTrueSolarTime(form);
  const branch = form.unknownTime ? 0 : solarTime.branch;
  const offsetMin = Math.round(solarTime.totalCorrectionMinutes);
  const shichenInfo = SHICHEN[branch];

  // ─── 校验逻辑 ───────────────────────────────────────────
  const y = parseInt(form.year) || 0;
  const m = parseInt(form.month) || 0;
  const d = parseInt(form.day) || 0;

  const errors = {
    year: !form.year ? '请选择出生年份' : y < 1900 || y > 2026 ? '年份范围：1900–2026' : '',
    month: !form.month ? '请选择月份' : '',
    day: !form.day
      ? '请选择日期'
      : form.year && form.month && !isValidDate(y, m, d)
        ? `${m}月没有${d}日`
        : '',
  };
  const hasError = Object.values(errors).some(Boolean);

  // ─── 完成度（用于进度条） ────────────────────────────────
  const steps = [
    !!form.year && !!form.month && !!form.day && !errors.year && !errors.month && !errors.day,
    !!form.province && !!form.city,
    form.unknownTime || (!!form.clockHour && !!form.clockMinute),
    true, // 性别有默认值
  ];
  const completedSteps = steps.filter(Boolean).length;

  // ─── Summary chip：全部必填完成后显示 ───────────────────
  const showSummary = steps[0] && steps[2] && !hasError;
  const summaryText = showSummary
    ? [
        `${y}年${m}月${d}日`,
        form.city || (form.province ? form.province : ''),
        form.unknownTime ? '时辰不详' : `${SHICHEN_NAMES[branch]}时`,
        form.gender === 'male' ? '男' : '女',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const handleProvince = (prov: string) => {
    const provData = PROVINCES.find((p) => p.name === prov);
    const firstCity = provData?.cities[0];
    setForm({
      ...form,
      province: prov,
      city: firstCity?.name || '',
      longitude: firstCity?.longitude ?? 120,
    });
  };

  const handleCity = (cityName: string) => {
    const prov = PROVINCES.find((p) => p.name === form.province);
    const cityData = prov?.cities.find((c) => c.name === cityName);
    setForm({ ...form, city: cityName, longitude: cityData?.longitude ?? 120 });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setTouched({ year: true, month: true, day: true });
    if (hasError) return;
    onFormSave?.({ ...form });
    // 统一走 lib/ziwei/share.ts 的转换：它负责晚子时换日（23:00–23:59 按次日排盘）。
    // 在这里手拼 BirthInfo 会绕过这条规则，使 /chart 与 /heming 对同一份输入排出相差一天的盘。
    onSubmit(formToBirthInfo(form));
  };

  // ─── 样式变量 ────────────────────────────────────────────
  const bg = 'var(--surface)';
  const border = 'var(--line)';
  const labelClr = 'var(--ink-2)';
  const inputBg = 'var(--surface)';
  const inputBorder = 'var(--line)';
  const inputClr = 'var(--ink)';
  const focusBorder = 'var(--accent)';
  const errorClr = 'var(--hua-ji)';
  const panelBg = 'var(--surface-2)';
  const panelBorder = 'var(--line)';
  const goldText = 'var(--ink)';
  const summaryBg = 'var(--accent-soft)';
  const summaryBorder = 'var(--accent-line)';
  const summaryClr = 'var(--accent)';

  const inputStyle = {
    background: inputBg,
    border: `1px solid ${inputBorder}`,
    color: inputClr,
    borderRadius: '10px',
    padding: '10px 14px',
    fontSize: '16px',
    minHeight: '46px',
    width: '100%',
    outline: 'none',
    transition: 'border-color 0.2s',
  } as React.CSSProperties;

  const errorInputStyle = { ...inputStyle, borderColor: errorClr };

  function FieldError({ msg }: { msg: string }) {
    return (
      <AnimatePresence>
        {msg && (
          <motion.p
            role="alert"
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{ color: errorClr, fontSize: '13px', marginTop: '4px' }}
          >
            ✕ {msg}
          </motion.p>
        )}
      </AnimatePresence>
    );
  }

  const showErr = (field: string) => touched[field] || submitAttempted;

  return (
    <motion.form
      className="birth-form"
      onSubmit={handleSubmit}
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.2 }}
      style={{ background: bg }}
    >
      {/* 标题 */}
      <h3 style={{ color: goldText, fontSize: '16px', marginBottom: '16px', fontWeight: 600 }}>
        出生信息
      </h3>

      {/* ── 进度条 ── */}
      <div
        role="progressbar"
        aria-label="出生信息完成度"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={completedSteps}
        style={{ display: 'flex', gap: '4px', marginBottom: '20px' }}
      >
        {steps.map((done, i) => (
          <motion.div
            key={i}
            animate={{ background: done ? 'var(--accent)' : 'var(--line)' }}
            transition={{ duration: 0.3 }}
            style={{ flex: 1, height: '2px', borderRadius: '2px' }}
          />
        ))}
      </div>

      {/* ── 姓名 ── */}
      <div style={{ marginBottom: '16px' }}>
        <label
          htmlFor={`${fieldId}-name`}
          style={{ display: 'block', fontSize: '14px', color: labelClr, marginBottom: '8px' }}
        >
          姓名（可选）
        </label>
        <input
          type="text"
          id={`${fieldId}-name`}
          placeholder="请输入姓名"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          style={inputStyle}
          onFocus={(e) => {
            e.target.style.borderColor = focusBorder;
          }}
          onBlur={(e) => {
            e.target.style.borderColor = inputBorder;
          }}
        />
      </div>

      {/* ── 出生日期 ── */}
      <div style={{ marginBottom: '16px' }}>
        <label style={{ display: 'block', fontSize: '14px', color: labelClr, marginBottom: '8px' }}>
          出生日期（公历）
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
          <div>
            <select
              aria-label="出生年份"
              value={form.year}
              onChange={(e) => {
                setForm({ ...form, year: e.target.value });
                setTouched((t) => ({ ...t, year: true }));
              }}
              style={showErr('year') && errors.year ? errorInputStyle : inputStyle}
              required
            >
              <option value="">年份</option>
              {Array.from({ length: 127 }, (_, i) => 2026 - i).map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </select>
            <FieldError msg={showErr('year') ? errors.year : ''} />
          </div>
          <div>
            <select
              aria-label="出生月份"
              value={form.month}
              onChange={(e) => {
                setForm({ ...form, month: e.target.value });
                setTouched((t) => ({ ...t, month: true }));
              }}
              style={showErr('month') && errors.month ? errorInputStyle : inputStyle}
              required
            >
              <option value="">月份</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((mo) => (
                <option key={mo} value={String(mo)}>
                  {mo} 月
                </option>
              ))}
            </select>
            <FieldError msg={showErr('month') ? errors.month : ''} />
          </div>
          <div>
            <select
              aria-label="出生日期"
              value={form.day}
              onChange={(e) => {
                setForm({ ...form, day: e.target.value });
                setTouched((t) => ({ ...t, day: true }));
              }}
              style={showErr('day') && errors.day ? errorInputStyle : inputStyle}
              required
            >
              <option value="">日期</option>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((dy) => (
                <option key={dy} value={String(dy)}>
                  {dy} 日
                </option>
              ))}
            </select>
            <FieldError msg={showErr('day') ? errors.day : ''} />
          </div>
        </div>
      </div>

      {/* ── 出生地点 ── */}
      <div style={{ marginBottom: '16px' }}>
        <label style={{ display: 'block', fontSize: '14px', color: labelClr, marginBottom: '8px' }}>
          出生地点（用于真太阳时校正）
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <select
            aria-label="出生省份"
            value={form.province}
            onChange={(e) => handleProvince(e.target.value)}
            style={inputStyle}
            onFocus={(e) => {
              e.target.style.borderColor = focusBorder;
            }}
            onBlur={(e) => {
              e.target.style.borderColor = inputBorder;
            }}
          >
            <option value="">省份 / 直辖市</option>
            {PROVINCES.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="出生城市"
            value={form.city}
            onChange={(e) => handleCity(e.target.value)}
            disabled={!form.province}
            style={inputStyle}
            onFocus={(e) => {
              e.target.style.borderColor = focusBorder;
            }}
            onBlur={(e) => {
              e.target.style.borderColor = inputBorder;
            }}
          >
            <option value="">{form.province ? '城市' : '先选省份'}</option>
            {cityList.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <AnimatePresence mode="wait">
          {form.province ? (
            <motion.p
              key="location-info"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ fontSize: '12px', color: 'var(--ink-3)', marginTop: '5px' }}
            >
              {form.city || '（请选择城市）'} · 经度 {form.longitude.toFixed(1)}°E · 总时差{' '}
              {offsetMin > 0 ? '+' : ''}
              {offsetMin} 分钟{solarTime.dateValid ? '（含均时差）' : ''}
            </motion.p>
          ) : (
            <motion.p
              key="location-hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ fontSize: '12px', color: 'var(--ink-3)', marginTop: '5px' }}
            >
              * 倪海厦批命用真太阳时，建议填写出生地以自动校正时辰
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* ── 出生时间 ── */}
      <div style={{ marginBottom: '16px' }}>
        <label style={{ display: 'block', fontSize: '14px', color: labelClr, marginBottom: '8px' }}>
          出生时间（北京时间）
        </label>
        <div
          style={{
            borderRadius: '10px',
            padding: '12px',
            background: panelBg,
            border: `1px solid ${panelBorder}`,
            opacity: form.unknownTime ? 0.45 : 1,
            pointerEvents: form.unknownTime ? 'none' : 'auto',
            transition: 'opacity 0.2s',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '8px',
              marginBottom: '8px',
            }}
          >
            <select
              disabled={form.unknownTime}
              aria-label="出生小时"
              value={form.clockHour}
              onChange={(e) => setForm({ ...form, clockHour: e.target.value })}
              style={inputStyle}
            >
              {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                <option key={h} value={String(h)}>
                  {h.toString().padStart(2, '0')} 时
                </option>
              ))}
            </select>
            <select
              disabled={form.unknownTime}
              aria-label="出生分钟"
              value={form.clockMinute}
              onChange={(e) => setForm({ ...form, clockMinute: e.target.value })}
              style={inputStyle}
            >
              {Array.from({ length: 60 }, (_, i) => i).map((min) => (
                <option key={min} value={String(min)}>
                  {min.toString().padStart(2, '0')} 分
                </option>
              ))}
            </select>
          </div>
          {/* 真太阳时结果 */}
          <div style={{ textAlign: 'center', padding: '4px 0' }}>
            <span style={{ fontSize: '12px', color: 'var(--ink-3)' }}>真太阳时 → </span>
            <span
              style={{
                fontSize: '15px',
                color: goldText,
                fontWeight: 600,
                letterSpacing: '0.08em',
              }}
            >
              {SHICHEN_NAMES[branch]}时
            </span>
            {shichenInfo && (
              <span style={{ fontSize: '12px', color: 'var(--ink-3)', marginLeft: '4px' }}>
                （{shichenInfo.range}）
              </span>
            )}
          </div>
        </div>
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            marginTop: '8px',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={form.unknownTime}
            onChange={(e) => setForm({ ...form, unknownTime: e.target.checked })}
            style={{ width: '14px', height: '14px', borderRadius: '4px', cursor: 'pointer' }}
          />
          <span style={{ fontSize: '12px', color: 'var(--ink-3)' }}>
            不知道出生时间，以子时（23:00–01:00）起盘
          </span>
        </label>
      </div>

      {/* ── 性别 ── */}
      <div style={{ marginBottom: '20px' }}>
        <label style={{ display: 'block', fontSize: '14px', color: labelClr, marginBottom: '8px' }}>
          性别
        </label>
        <div style={{ display: 'flex', gap: '10px' }}>
          {(['male', 'female'] as const).map((g) => {
            const active = form.gender === g;
            const isMale = g === 'male';
            const accent = 'var(--accent)';
            return (
              <motion.button
                key={g}
                type="button"
                onClick={() => setForm({ ...form, gender: g })}
                aria-pressed={active}
                style={{
                  flex: 1,
                  padding: '11px',
                  minHeight: '46px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 500,
                  border: `1px solid ${active ? accent : inputBorder}`,
                  background: active ? 'var(--accent-soft)' : inputBg,
                  color: active ? accent : 'var(--ink-3)',
                  transition: 'all 0.2s',
                  cursor: 'pointer',
                }}
              >
                {isMale ? '♂ 男' : '♀ 女'}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* ── 确认信息 Summary Chip ── */}
      <AnimatePresence>
        {showSummary && (
          <motion.div
            initial={false}
            animate={{ opacity: 1, marginBottom: 12 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            <div
              style={{
                background: summaryBg,
                border: `1px solid ${summaryBorder}`,
                borderRadius: '12px',
                padding: '9px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span style={{ fontSize: '12px', color: summaryClr }}>✓</span>
              <span
                style={{ fontSize: '13px', color: summaryClr, letterSpacing: '0.03em', flex: 1 }}
              >
                {summaryText}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── 提交按钮 ── */}
      {!hideSubmit && (
        <motion.button
          type="submit"
          disabled={loading}

          style={{
            width: '100%',
            padding: '14px',
            borderRadius: '16px',
            fontSize: '13px',
            fontWeight: 600,
            letterSpacing: '0.15em',
            border: 'none',
            cursor: loading ? 'not-allowed' : 'pointer',
            background: loading ? 'var(--accent-soft)' : 'var(--accent)',
            color: loading ? 'var(--ink-3)' : 'var(--on-accent)',
            boxShadow: 'var(--shadow-sm)',
            transition: 'all 0.2s',
          }}
        >
          {loading ? (
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                style={{
                  display: 'inline-block',
                  width: '12px',
                  height: '12px',
                  border: '2px solid currentColor',
                  borderTopColor: 'transparent',
                  borderRadius: '50%',
                }}
              />
              紫微起盘中…
            </span>
          ) : (
            '立即起盘'
          )}
        </motion.button>
      )}
    </motion.form>
  );
}
