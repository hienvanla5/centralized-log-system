import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        neu: {
          bg: '#EBF0F6',
          surface: '#EFF4FA',
          inset: '#E4EBF3',
          shadowDark: '#C5D1E0',
          shadowLight: '#FFFFFF',
          border: '#D6E0EC',
        },
        brand: {
          navy: '#1F4E78',
          navyHover: '#163A5B',
          teal: '#0F766E',
          sky: '#2563EB',
        },
        ink: {
          primary: '#0F172A',
          secondary: '#334155',
          muted: '#52627A',
        },
        sev: {
          fatalBg: '#FEE2E2',
          fatalText: '#991B1B',
          fatalBorder: '#DC2626',
          criticalBg: '#FFEDD5',
          criticalText: '#9A3412',
          criticalBorder: '#EA580C',
          errorBg: '#FCE7F3',
          errorText: '#9D174D',
          errorBorder: '#DB2777',
          warnBg: '#FEF3C7',
          warnText: '#92400E',
          warnBorder: '#D97706',
          infoBg: '#DBEAFE',
          infoText: '#1E40AF',
          infoBorder: '#2563EB',
        },
      },
      borderRadius: {
        neu: '16px',
        'neu-lg': '22px',
      },
      boxShadow: {
        'neu-sm': '4px 4px 8px #C5D1E0, -4px -4px 8px #FFFFFF',
        'neu-md': '8px 8px 16px #C5D1E0, -8px -8px 16px #FFFFFF',
        'neu-lg': '12px 12px 24px #BFCBD9, -12px -12px 24px #FFFFFF',
        'neu-inset': 'inset 4px 4px 8px #C5D1E0, inset -4px -4px 8px #FFFFFF',
        'neu-pressed': 'inset 2px 2px 5px #C5D1E0, inset -2px -2px 5px #FFFFFF',
      },
    },
  },
  plugins: [],
} satisfies Config;
