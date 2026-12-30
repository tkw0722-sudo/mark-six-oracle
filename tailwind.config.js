/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#07090D',
          900: '#0C1017',
          850: '#101520',
          800: '#141B27',
          750: '#1A2332',
          700: '#232F42',
        },
        gold: {
          200: '#F5E3A8',
          300: '#ECD282',
          400: '#DFBE5E',
          500: '#D4AF37',
          600: '#B08D27',
          700: '#7D6319',
        },
        wave: {
          red: '#E14D56',
          blue: '#3B8EEA',
          green: '#22B573',
        },
      },
      fontFamily: {
        sans: ['"Inter"', '"Noto Sans TC"', 'system-ui', 'sans-serif'],
        serif: ['"Noto Serif TC"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        surface: '0 10px 30px -12px rgba(0, 0, 0, 0.65), inset 0 1px 0 0 rgba(255, 255, 255, 0.04)',
        goldSoft: '0 8px 28px -10px rgba(212, 175, 55, 0.25), inset 0 1px 0 0 rgba(245, 227, 168, 0.16)',
      },
    },
  },
  plugins: [],
}
