/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#1D4ED8',
          dark: '#1E40AF',
          light: '#DBEAFE',
          soft: '#EFF6FF',
        },
        present: '#16A34A',
        absent: '#DC2626',
        overtime: '#EA580C',
        weekoff: '#7C3AED',
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)',
        fab: '0 8px 20px rgba(29, 78, 216, 0.35)',
        sheet: '0 -8px 30px rgba(15, 23, 42, 0.14)',
      },
    },
  },
  plugins: [],
};
