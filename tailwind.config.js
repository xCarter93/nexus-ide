/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      fontSize: {
        'ide-body': ['13px', { lineHeight: '1.5' }],
        'ide-label': ['11px', { lineHeight: '1.4' }],
        'ide-heading': ['14px', { lineHeight: '1.3', fontWeight: '600' }],
        'ide-display': ['20px', { lineHeight: '1.2', fontWeight: '600' }],
      },
    },
  },
  plugins: [],
};
