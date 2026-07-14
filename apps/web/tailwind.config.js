/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './features/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0c1210',
          900: '#121a17',
          800: '#1a2621',
          700: '#24332c',
        },
        brass: {
          300: '#d4b56a',
          400: '#c4a04a',
          500: '#a8842f',
        },
        mist: {
          50: '#f4f7f5',
          100: '#e6ece8',
          200: '#c9d5ce',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Figtree"', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'os-glow':
          'radial-gradient(1200px 600px at 10% -10%, rgba(196,160,74,0.18), transparent 55%), radial-gradient(900px 500px at 90% 0%, rgba(60,120,100,0.2), transparent 50%), linear-gradient(160deg, #0c1210 0%, #121a17 45%, #1a2621 100%)',
      },
    },
  },
  plugins: [],
};
