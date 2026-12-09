/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        ch: {
          canvas: '#FFF5F5',
          card: '#FFFFFF',
          blush: '#EFDBE0',
          peach: '#F7D6D0',
          rose: '#E2B4BD',
          ink: '#30272D',
          secondary: '#4A4A4A',
          muted: '#695862',
          subtle: '#858585',
        },
      },
    },
  },
  plugins: [],
};
