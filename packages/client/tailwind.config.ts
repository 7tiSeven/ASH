import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ash: {
          black: '#0a0a0a',
          darker: '#111111',
          dark: '#1a1a1a',
          gray: '#2a2a2a',
          light: '#3a3a3a',
          muted: '#666666',
          text: '#e5e5e5',
          white: '#fafafa',
        },
        orb: {
          idle: '#3b82f6',        // Blue - idle/waiting
          listening: '#22c55e',   // Green - listening
          thinking: '#f59e0b',    // Amber - processing
          speaking: '#8b5cf6',    // Purple - speaking/responding
          error: '#ef4444',       // Red - error state
          success: '#10b981',     // Emerald - success
        },
        accent: {
          primary: '#3b82f6',
          secondary: '#8b5cf6',
          tertiary: '#06b6d4',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 20px rgba(59, 130, 246, 0.5)' },
          '100%': { boxShadow: '0 0 40px rgba(59, 130, 246, 0.8)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
      },
    },
  },
  plugins: [],
};

export default config;
