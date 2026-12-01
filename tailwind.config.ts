import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "surface": "var(--surface)",
        "line": "var(--line)",
        "ink": "var(--ink)",
        "ink-2": "var(--ink-2)",
        "ink-3": "var(--ink-3)",
        "accent": "var(--accent)",
        "accent-hover": "var(--accent-hover)",
        "accent-soft": "var(--accent-soft)",
        "hua-lu": "var(--hua-lu)",
        "hua-quan": "var(--hua-quan)",
        "hua-ke": "var(--hua-ke)",
        "hua-ji": "var(--hua-ji)",
        "surface-2": "var(--surface-2)",
        "inverse": "var(--inverse)",
        "on-inverse": "var(--on-inverse)",
        "line-strong": "var(--line-strong)",
        "accent-line": "var(--accent-line)",
        "lu": "var(--hua-lu)",
        "quan": "var(--hua-quan)",
        "ke": "var(--hua-ke)",
        "ji": "var(--hua-ji)",
        bg: { DEFAULT: "var(--bg)", 0: "var(--bg-0)", 1: "var(--bg-1)", 2: "var(--bg-2)", inv: "var(--bg-inv)" },
        tx: { 0: "var(--tx-0)", 1: "var(--tx-1)", 2: "var(--tx-2)", 3: "var(--tx-3)", inv: "var(--tx-inv)" },
        ac: { DEFAULT: "var(--ac)", dim: "var(--ac-dim)" },
      },
      fontFamily: {
        sans: ["var(--font)"],
        mono: ["var(--font-mono)"],
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
      },
      borderRadius: {
        xs: "var(--radius-xs)",
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        pill: "var(--radius-pill)",
      },
      animation: {
        "fade-up": "fadeUp 0.5s ease forwards",
        "fade-in": "fadeIn 0.4s ease forwards",
        "spin-slow": "spin 20s linear infinite",
      },
      keyframes: {
        fadeUp: {
          "0%":   { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
