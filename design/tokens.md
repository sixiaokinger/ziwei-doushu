# 风格 C 设计 Token

颜色依据 D1 / D3 / D4 中性灰白、紫色强调与四色徽标近似取样；深色参照 D4 外观缩略图补全。默认浅色，深色使用 data-theme="dark"。

| CSS 变量 | 浅色 | 深色 |
|---|---|---|
| `--bg` | `#F5F6F8` | `#1C1D25` |
| `--surface` | `#FFFFFF` | `#272832` |
| `--line` | `#D8DBE5` | `#41434F` |
| `--ink` | `#17171C` | `#F3F2F8` |
| `--ink-2` | `#555965` | `#C1C2CF` |
| `--ink-3` | `#7B7F8D` | `#9699AD` |
| `--accent` | `#7047EB` | `#B091FF` |
| `--accent-hover` | `#5D36CF` | `#C4ADFF` |
| `--accent-soft` | `#E8E2FF` | `#39304F` |
| `--hua-lu` | `#68B746` | `#91D36F` |
| `--hua-quan` | `#9254E8` | `#BD91FF` |
| `--hua-ke` | `#4778F5` | `#83A5FF` |
| `--hua-ji` | `#EF5B5B` | `#FF8585` |
| `--surface-2` | `#ECEEF3` | `#32343F` |
| `--inverse` | `#17171C` | `#F3F2F8` |
| `--on-inverse` | `#F5F6F8` | `#1C1D25` |
| `--line-strong` | `#B9BECD` | `#626576` |
| `--accent-line` | `#B29AF5` | `#7961AE` |
| `--shadow-xs` | `0 1px 2px rgba(32, 27, 64, 0.05)` | `0 1px 2px rgba(0, 0, 0, 0.20)` |
| `--shadow-sm` | `0 2px 8px rgba(32, 27, 64, 0.06)` | `0 2px 8px rgba(0, 0, 0, 0.24)` |
| `--shadow-md` | `0 4px 20px rgba(32, 27, 64, 0.08)` | `0 4px 20px rgba(0, 0, 0, 0.32)` |
| `--shadow-lg` | `0 12px 40px rgba(32, 27, 64, 0.12)` | `0 12px 40px rgba(0, 0, 0, 0.40)` |
| `--font` | `'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif` | 同浅色 |
| `--font-mono` | `'SF Mono', Menlo, Consolas, monospace` | 同浅色 |
| `--radius-xs` | `4px` | 同浅色 |
| `--radius-sm` | `8px` | 同浅色 |
| `--radius-md` | `12px` | 同浅色 |
| `--radius-lg` | `16px` | 同浅色 |
| `--radius-xl` | `24px` | 同浅色 |
| `--radius-pill` | `999px` | 同浅色 |

兼容别名（两主题均解析到对应主题的目标变量）：

| 旧变量 | 目标变量 |
|---|---|
| `--bg-0` | `--bg` |
| `--bg-1` | `--bg` |
| `--bg-2` | `--surface-2` |
| `--bg-card` | `--surface` |
| `--bg-page` | `--bg` |
| `--bg-inv` | `--inverse` |
| `--tx-0` | `--ink` |
| `--tx-1` | `--ink` |
| `--tx-2` | `--ink-2` |
| `--tx-3` | `--ink-3` |
| `--tx-inv` | `--on-inverse` |
| `--tx-inv2` | `--ink-2` |
| `--ac` | `--accent` |
| `--ac-dim` | `--accent-hover` |
| `--ac-bg` | `--accent-soft` |
| `--ac-bdr` | `--accent-line` |
| `--lu` | `--hua-lu` |
| `--quan` | `--hua-quan` |
| `--ke` | `--hua-ke` |
| `--ji` | `--hua-ji` |
| `--bdr` | `--line` |
| `--bdr-med` | `--line` |
| `--bdr-heavy` | `--line-strong` |
| `--sh-xs` | `--shadow-xs` |
| `--sh-sm` | `--shadow-sm` |
| `--sh-md` | `--shadow-md` |
| `--sh-lg` | `--shadow-lg` |
| `--r-xs` | `--radius-xs` |
| `--r-sm` | `--radius-sm` |
| `--r-md` | `--radius-md` |
| `--r-lg` | `--radius-lg` |
| `--r-xl` | `--radius-xl` |
| `--r-pill` | `--radius-pill` |
