import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        hero: ['3rem', { lineHeight: '1.1', fontWeight: '700' }],
        'heading-1': ['1.875rem', { lineHeight: '1.2', fontWeight: '600' }],
        'heading-2': ['1.5rem', { lineHeight: '1.3', fontWeight: '600' }],
        'heading-3': ['1.25rem', { lineHeight: '1.4', fontWeight: '600' }],
        body: ['1rem', { lineHeight: '1.5' }],
        small: ['0.875rem', { lineHeight: '1.5' }],
      },
      colors: {
        surface: '#FFFFFF',
        background: '#FAFAFA',
        'background-alt': '#F5F5F5',
        savings: {
          DEFAULT: '#059669',
          light: 'rgba(5, 150, 105, 0.08)',
        },
        danger: {
          DEFAULT: '#DC2626',
          light: 'rgba(220, 38, 38, 0.08)',
        },
        amber: {
          DEFAULT: '#D97706',
          light: 'rgba(217, 119, 6, 0.08)',
        },
        'agent-ltl': '#059669',
        'agent-ftl': '#2563EB',
        'agent-mode': '#7C3AED',
        'agent-consolidation': '#0891B2',
        'agent-reporter': '#EA580C',
      },
      borderColor: {
        DEFAULT: 'rgba(0, 0, 0, 0.06)',
      },
      borderRadius: {
        card: '12px',
      },
      spacing: {
        section: '24px',
      },
    },
  },
  plugins: [],
};

export default config;
