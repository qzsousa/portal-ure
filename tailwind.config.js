/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        app: 'rgb(var(--bg-app) / <alpha-value>)',
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          primary: 'rgb(var(--ink) / <alpha-value>)',
          secondary: 'rgb(var(--ink-soft) / <alpha-value>)',
          muted: 'rgb(var(--ink-faint) / <alpha-value>)',
          soft: 'rgb(var(--ink-soft) / <alpha-value>)',
          faint: 'rgb(var(--ink-faint) / <alpha-value>)',
        },
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
          muted: 'rgb(var(--paper-muted) / <alpha-value>)',
          elev: 'rgb(var(--surface-elev) / <alpha-value>)',
        },
        border: 'rgb(var(--line) / <alpha-value>)',
        paper: {
          DEFAULT: 'rgb(var(--paper) / <alpha-value>)',
          muted: 'rgb(var(--paper-muted) / <alpha-value>)',
          elev: 'rgb(var(--paper-elev) / <alpha-value>)',
        },
        line: {
          DEFAULT: 'rgb(var(--line) / <alpha-value>)',
          soft: 'rgb(var(--line-soft) / <alpha-value>)',
        },
        good: {
          DEFAULT: 'rgb(var(--good) / <alpha-value>)',
          soft: 'rgb(var(--good-soft) / <alpha-value>)',
          text: 'rgb(var(--good-text) / <alpha-value>)',
        },
        warn: {
          DEFAULT: 'rgb(var(--warn) / <alpha-value>)',
          soft: 'rgb(var(--warn-soft) / <alpha-value>)',
          text: 'rgb(var(--warn-text) / <alpha-value>)',
        },
        crit: {
          DEFAULT: 'rgb(var(--crit) / <alpha-value>)',
          soft: 'rgb(var(--crit-soft) / <alpha-value>)',
          text: 'rgb(var(--crit-text) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          soft: 'rgb(var(--accent-soft) / <alpha-value>)',
          dark: 'rgb(var(--accent-dark) / <alpha-value>)',
          ink: 'rgb(var(--accent-ink) / <alpha-value>)',
          text: 'rgb(var(--accent-text) / <alpha-value>)',
        },
        blue: {
          DEFAULT: 'rgb(var(--blue) / <alpha-value>)',
          soft: 'rgb(var(--blue-soft) / <alpha-value>)',
        },
        sidebar: {
          DEFAULT: 'rgb(var(--sidebar-bg) / <alpha-value>)',
          deep: 'rgb(var(--sidebar-deep) / <alpha-value>)',
          text: 'rgb(var(--sidebar-text) / <alpha-value>)',
        },
        green: {
          DEFAULT: 'rgb(var(--good) / <alpha-value>)',
          soft: 'rgb(var(--good-soft) / <alpha-value>)',
        },
        yellow: {
          DEFAULT: 'rgb(var(--warn) / <alpha-value>)',
          soft: 'rgb(var(--warn-soft) / <alpha-value>)',
        },
        red: {
          DEFAULT: 'rgb(var(--crit) / <alpha-value>)',
          soft: 'rgb(var(--crit-soft) / <alpha-value>)',
        },
        purple: {
          DEFAULT: 'rgb(147 51 234 / <alpha-value>)',
          soft: 'rgb(243 232 255 / <alpha-value>)',
        },
        slate: {
          DEFAULT: 'rgb(100 116 139 / <alpha-value>)',
          soft: 'rgb(241 245 249 / <alpha-value>)',
        },
        gold: 'rgb(245 185 33 / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'Inter Variable', 'Segoe UI Variable', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'JetBrains Mono Variable', 'Cascadia Code', 'SF Mono', 'monospace'],
      },
      fontSize: {
        'xs': ['clamp(0.7rem, 0.68rem + 0.1vw, 0.75rem)', { lineHeight: '1.4', letterSpacing: '0.02em' }],
        'sm': ['clamp(0.8rem, 0.77rem + 0.15vw, 0.875rem)', { lineHeight: '1.5', letterSpacing: '0.01em' }],
        'base': ['clamp(0.9375rem, 0.9rem + 0.18vw, 1rem)', { lineHeight: '1.55', letterSpacing: '0' }],
        'lg': ['clamp(1.0625rem, 1.02rem + 0.2vw, 1.125rem)', { lineHeight: '1.5', letterSpacing: '-0.01em' }],
        'xl': ['clamp(1.25rem, 1.18rem + 0.35vw, 1.5rem)', { lineHeight: '1.4', letterSpacing: '-0.02em' }],
        '2xl': ['clamp(1.5rem, 1.35rem + 0.75vw, 2rem)', { lineHeight: '1.3', letterSpacing: '-0.03em' }],
        '3xl': ['clamp(2rem, 1.7rem + 1.5vw, 3rem)', { lineHeight: '1.2', letterSpacing: '-0.035em' }],
        '4xl': ['clamp(2.75rem, 2.2rem + 2.75vw, 4.5rem)', { lineHeight: '1.1', letterSpacing: '-0.04em' }],
      },
      spacing: {
        '1': 'clamp(0.25rem, 0.23rem + 0.1vw, 0.3rem)',
        '2': 'clamp(0.5rem, 0.47rem + 0.15vw, 0.6rem)',
        '3': 'clamp(0.75rem, 0.7rem + 0.25vw, 0.9rem)',
        '4': 'clamp(1rem, 0.95rem + 0.25vw, 1.2rem)',
        '5': 'clamp(1.25rem, 1.18rem + 0.35vw, 1.5rem)',
        '6': 'clamp(1.5rem, 1.4rem + 0.5vw, 1.875rem)',
        '8': 'clamp(2rem, 1.85rem + 0.75vw, 2.5rem)',
        '10': 'clamp(2.5rem, 2.3rem + 1vw, 3.125rem)',
      },
      maxWidth: {
        'container': '1400px',
      },
      borderRadius: {
        'pill': '999px',
        'card': '16px',
        'card-lg': '20px',
        'btn': '12px',
        'input': '12px',
      },
      boxShadow: {
        'glass': '0 8px 32px rgba(15, 23, 42, 0.06)',
        'glass-strong': '0 12px 40px rgba(15, 23, 42, 0.08)',
        'card': '0 4px 16px rgba(15, 23, 42, 0.04)',
        'card-hover': '0 12px 40px rgba(15, 23, 42, 0.08)',
        'accent': '0 4px 14px rgba(245, 185, 33, 0.35)',
        'accent-hover': '0 6px 20px rgba(245, 185, 33, 0.45)',
        glow: '0 8px 28px rgba(245, 185, 33, 0.4)',
        lift: '0 18px 50px rgba(15, 23, 42, 0.14)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        'pulse-ring': {
          '0%': { opacity: '0.7', transform: 'scale(0.78)' },
          '80%, 100%': { opacity: '0', transform: 'scale(1.7)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'scale-in': 'scale-in 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) both',
        shimmer: 'shimmer 1.5s linear infinite',
        'pulse-ring': 'pulse-ring 2.2s ease-out infinite',
      },
    },
  },
  plugins: [],
}