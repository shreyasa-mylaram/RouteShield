/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      opacity: {
        6: '0.06',
        8: '0.08',
        12: '0.12',
        14: '0.14',
        16: '0.16',
        18: '0.18',
        22: '0.22',
        82: '0.82',
        88: '0.88',
        92: '0.92',
      },
      colors: {
        void: '#080D18',
        midnight: '#0D1626',
        surface: '#121E30',
        elevated: '#18263A',
        navy: {
          950: '#080D18',
          900: '#0D1626',
          850: '#121E30',
          800: '#18263A',
          700: '#21324B',
          600: '#2D4364',
        },
        accent: {
          cyan: '#00D9FF',
          blue: '#3685FF',
          purple: '#9B7BFF',
        },
        status: {
          danger: '#FF4757',
          warning: '#FFAA33',
          safe: '#27D69A',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glass: '0 20px 50px -20px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.04)',
        'accent-cyan': '0 0 0 1px rgba(0, 217, 255, 0.25), 0 12px 30px -12px rgba(0, 217, 255, 0.22)',
        'accent-danger': '0 0 0 1px rgba(255, 71, 87, 0.35), 0 12px 35px -10px rgba(255, 71, 87, 0.3)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-up': 'slideUp 0.28s ease-out',
        'fade-in': 'fadeIn 0.22s ease-out',
        'scan-line': 'scanLine 3.2s ease-in-out infinite',
      },
      keyframes: {
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        scanLine: {
          '0%': { transform: 'translateY(-10%)', opacity: '0' },
          '12%': { opacity: '0.85' },
          '88%': { opacity: '0.85' },
          '100%': { transform: 'translateY(1100%)', opacity: '0' },
        },
      },
    },
  },
  plugins: [],
};
