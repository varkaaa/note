/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        accent: { 50:'#f5f5f5',100:'#d1d1d1',200:'#bfbfbf',300:'#ababab',400:'#969595',500:'#757575',600:'#575757',700:'#545454',800:'#303030',900:'#202020' },
      },
    },
  },
  plugins: [],
};
