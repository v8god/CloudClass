/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)',
        surface: 'var(--color-surface)',
        border: 'var(--color-border)',
        'border-strong': 'var(--color-border-strong)',
        'text-primary': 'var(--color-text-primary)',
        'text-secondary': 'var(--color-text-secondary)',
        'text-muted': 'var(--color-text-muted)',
        accent: 'var(--color-accent)',
        'on-accent': 'var(--color-on-accent)',
        signal: 'var(--color-signal)',
        success: 'var(--color-success)',
        'success-tint': 'var(--color-success-tint)',
        danger: 'var(--color-danger)',
        'danger-tint': 'var(--color-danger-tint)',
        'warning-text': 'var(--color-warning-text)',
        'warning-tint': 'var(--color-warning-tint)',
        // Palette from theme-color-palette.png
        forest: {
          DEFAULT: '#344E41',
          light: '#446655',
          dark: '#24372E',
        },
        sage: {
          DEFAULT: '#AEB8A0',
          light: '#C4CEB7',
          dark: '#8C977D',
        },
        lavender: {
          DEFAULT: '#B7A7F7',
          light: '#CEC2FF',
          dark: '#937FE8',
        },
        mist: {
          DEFAULT: '#F3EEFF',
          light: '#FAF7FF',
          dark: '#E2D4FF',
        },
        cream: {
          DEFAULT: '#FAF7F0',
          light: '#FFFFFF',
          dark: '#ECE7DD',
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"IBM Plex Serif"', 'Georgia', 'serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        sm: '6px',
        md: '10px',
        lg: '16px',
        xl: '20px',
        '2xl': '24px',
      },
      boxShadow: {
        modal: '0 8px 32px rgba(52, 78, 65, 0.16)',
        'modal-dark': '0 8px 32px rgba(0, 0, 0, 0.45)',
        glass: '0 8px 32px 0 rgba(52, 78, 65, 0.08), inset 0 1px 0 0 rgba(255, 255, 255, 0.6)',
        'glass-hover': '0 12px 40px 0 rgba(52, 78, 65, 0.14), inset 0 1px 0 0 rgba(255, 255, 255, 0.8)',
        'glass-dark': '0 8px 32px 0 rgba(0, 0, 0, 0.35), inset 0 1px 0 0 rgba(255, 255, 255, 0.12)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};
