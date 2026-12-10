/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      keyframes: {
        'flash-glow': {
          '0%, 100%': {
            filter: 'drop-shadow(0 0 10px rgba(255,255,255,0.4)) drop-shadow(0 0 30px rgba(144,238,144,0.4))',
          },
          '50%': {
            filter: 'drop-shadow(0 0 40px rgba(255,255,255,0.8)) drop-shadow(0 0 60px rgba(186,85,211,1))',
          },
        },
        // Opacity + a small lift only (no layout-affecting properties).
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'flash-glow': 'flash-glow 6s ease-in-out infinite',
        // `both` keeps the element hidden during any animation-delay and visible afterwards.
        'fade-in': 'fade-in 0.6s ease-out both',
        'fade-in-slow': 'fade-in 1.4s ease-out both',
      },
    },
  },
};
