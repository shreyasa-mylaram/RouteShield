/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'primary-deep': '#0B2D20',
        'primary-forest': '#0E3B2A',
        'emerald-accent': '#107A4B',
        'emerald-light': '#D1EADE',
        'emerald-tint': '#EAF5EE',
        'sage-moss': '#6B8E70',
        'sage-soft': '#7DA087',
        'forest-mist': '#F4F8F5',
        'forest-hover': '#E8F2EC',
        'midnight-forest': '#0B1D16',
        'midnight-card': '#0E261D',
        'midnight-border': '#133528',
        hazard: {
          critical: '#DC2626',
          high: '#D97706',
          medium: '#EAB308',
          safe: '#107A4B',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        eco: '0 4px 20px -4px rgba(11, 45, 32, 0.08)',
        'eco-lg': '0 14px 34px -10px rgba(11, 45, 32, 0.14)',
      },
    },
  },
  plugins: [],
};
