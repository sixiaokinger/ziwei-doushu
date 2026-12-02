'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Files, LayoutGrid, Settings, Sparkles, Users } from 'lucide-react';

const navigation = [
  { href: '/chart', label: '排盘', icon: LayoutGrid },
  { href: '/heming', label: '合盘', icon: Users },
  { href: '/archive', label: '档案', icon: Files },
  { href: '/library', label: '古籍', icon: BookOpen },
  { href: '/settings', label: '设置', icon: Settings },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) ? ('page' as const) : undefined;

  return (
    <div className={`app-shell bg-bg text-ink${pathname.startsWith('/ai') ? ' shell-ai' : ''}`}>
      <a href="#app-content" className="shell-skip-link">
        跳到内容
      </a>
      <aside className="shell-sidebar border-line" aria-label="应用侧栏">
        <Link href="/chart" className="shell-brand" aria-label="紫微斗数，前往排盘">
          <span className="shell-logo bg-accent">
            <Sparkles size={23} strokeWidth={1.6} aria-hidden="true" />
          </span>
          <strong>紫微斗数</strong>
          <span className="text-ink-2">观命盘 · 知进退</span>
        </Link>
        <nav className="shell-desktop-nav" aria-label="主导航">
          {navigation.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={current(href)}
              className={`shell-nav-link${href === '/settings' ? ' shell-settings-link' : ''}`}
            >
              <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <p className="shell-caption">一张命盘，一份洞察</p>
      </aside>
      <div id="app-content" tabIndex={-1} className="shell-content">
        {children}
      </div>
      <nav className="shell-bottom-nav border-line bg-surface" aria-label="底部导航">
        {navigation.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="shell-nav-link" aria-current={current(href)}>
            <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
