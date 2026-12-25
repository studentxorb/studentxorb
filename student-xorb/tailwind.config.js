/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class', // enable class-based dark mode
  theme: {
    extend: {
      colors: {
        background: '#f6f4ef',
        paper: '#f6f4ef',
        'paper-deep': '#ece8df',
        surface: '#fbfaf7',
        accent: '#a34435',
        'accent-dark': '#82372c',
        charcoal: '#201f1c',
        muted: '#77726a',
        rule: '#d8d3ca',
      },
      fontFamily: {
        heading: ['var(--font-editorial)', 'Georgia', 'serif'],
        body: ['var(--font-sans)', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
