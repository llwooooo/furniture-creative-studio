import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        graphite: '#080A0F',
        graphite2: '#10131C',
        panel: 'rgba(255,255,255,0.06)',
        line: 'rgba(255,255,255,0.12)',
        accent: '#3B82F6',
        cyan: '#22D3EE',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 30px rgba(59, 130, 246, 0.18)',
        panel: '0 24px 80px rgba(0, 0, 0, 0.35)',
      },
    },
  },
  plugins: [],
} satisfies Config;
