/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#f1f0ff',
          100: '#e5e3ff',
          200: '#cdc9ff',
          300: '#aaa2ff',
          400: '#8577fc',
          500: '#6a56f5',
          600: '#5940e8',
          700: '#4b32cd',
          800: '#3e2ba5',
          900: '#352983',
        },
        navy: {
          800: '#1c2148',
          900: '#151a3b',
          950: '#0f1330',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 40, 0.04), 0 4px 16px rgba(80, 70, 180, 0.06)',
      },
    },
  },
  plugins: [],
};
