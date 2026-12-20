import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#070A12',
        panel: '#0D1220',
        line: '#1E2740',
        text: '#E6ECFF',
        muted: '#8A94B8',
        primary: '#7C5CFF',
        cyan: '#22D3EE',
        success: '#34D399',
        warn: '#FBBF24',
        danger: '#F43F5E',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        vault: '16px',
      },
    },
  },
  plugins: [],
};

export default config;
