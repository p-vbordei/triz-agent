/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{html,js,svelte,ts}'],
  theme: {
    extend: {
      colors: {
        'dark-petrol': '#003135',
        'teal-dark': '#024950',
        'alert-red': '#DC2626',
        'alert-orange': '#EA580C',
        'cyan': '#0FA4AF',
        'soft-blue': '#AFDDE5',
      },
      fontFamily: {
        'primary': ['Inter', '-apple-system', 'sans-serif'],
        'mono': ['Roboto Mono', 'SF Mono', 'monospace'],
      }
    },
  },
  plugins: [],
}