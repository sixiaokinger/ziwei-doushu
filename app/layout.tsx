import type { Metadata } from 'next';
import './globals.css';
import './interface.css';
import AppShell from '@/components/shell/AppShell';
import { ThemeProvider } from '@/components/ThemeProvider';

export const metadata: Metadata = { title: '紫微斗数' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=JSON.parse(localStorage.getItem('ziwei-settings')||'null');var t=s&&s.appearance&&s.appearance.theme;if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t);else document.documentElement.setAttribute('data-theme','light');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen">
        <ThemeProvider>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
import '@/components/ai/chat.css';
