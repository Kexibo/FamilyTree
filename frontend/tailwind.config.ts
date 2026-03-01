import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Manrope"', 'sans-serif']
      },
      colors: {
        board: {
          50: '#f6f7f4',
          100: '#ebece6',
          700: '#334155',
          900: '#1e293b'
        }
      },
      boxShadow: {
        glow: '0 10px 30px rgba(15, 23, 42, 0.15)'
      }
    }
  },
  plugins: [forms]
} satisfies Config;
