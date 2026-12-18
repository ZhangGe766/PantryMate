/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#2F7D4F', dark: '#1F5A38', light: '#E6F2EA' },
        fresh: { DEFAULT: '#2E7D32', bg: '#E8F5E9' },
        soon: { DEFAULT: '#B26A00', bg: '#FFF3E0' },
        expired: { DEFAULT: '#C62828', bg: '#FDECEA' },
        ink: { DEFAULT: '#1F2933', muted: '#5F6B7A' },
      },
    },
  },
  plugins: [],
};
