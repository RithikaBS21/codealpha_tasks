/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0B1F3A',
          950: '#071324',
          900: '#0B1F3A',
          800: '#132C4E',
          700: '#1D3E6B',
        },
        ocean: {
          DEFAULT: '#2563EB',
          50: '#EFF6FF',
          100: '#DBEAFE',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
        },
        skyaccent: {
          DEFAULT: '#38BDF8',
          400: '#38BDF8',
          500: '#0EA5E9',
        },
        tealaccent: {
          DEFAULT: '#14B8A6',
          500: '#14B8A6',
          600: '#0D9488',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(11, 31, 58, 0.06), 0 1px 4px -1px rgba(11, 31, 58, 0.04)',
        soft: '0 10px 30px -5px rgba(11, 31, 58, 0.08)',
      },
    },
  },
  plugins: [],
};
