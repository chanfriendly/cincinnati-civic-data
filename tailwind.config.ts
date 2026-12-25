import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // The same colors are in src/v2.css and src/components/ui/DesignAtoms.tsx: change all three.
        ink: '#1a1410',
        limestone: '#f6f1ea',
        paper: '#fbf8f3',
        rule: '#e4ddd2',
        muted: '#6b5f55',
        river: '#2f5d62',
        'river-deep': '#1f3f43',
        'river-light': '#e6efef',
        brick: '#b34728',
        'brick-light': '#f5e8e1',
        hill: '#5a7a3e',
        'hill-light': '#ecefdf',
        ochre: '#c8861a',
      },
      fontFamily: {
        sans: ['"Public Sans"', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
} satisfies Config
