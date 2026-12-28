/*
 * RealVest design tokens: the one source of every shared design value.
 *
 * `tokens` below is written to :root as CSS variables (by the plugin at the
 * end of this file), so the site's CSS keeps using var(--primary),
 * var(--radius-md) and so on. The Tailwind theme points at the same
 * variables, so a utility such as `text-primary` or `rounded-md` gives the
 * same value. Change a value here and both follow.
 *
 * Preflight (Tailwind's global reset) is off: global.css is the site's base.
 *
 * The guide to these values, and how messages, headings, cards and buttons
 * use them: docs/DESIGN_SYSTEM.md.
 */

const tokens = {
  /* Brand */
  '--primary': '#244B43',
  '--primary-hover': '#1B3933',
  '--primary-dark': '#142523',
  '--primary-light': '#E8F0ED',
  '--accent': '#E6D2BC',

  /* Backgrounds */
  '--background': '#F6F5F3',
  '--surface': '#FFFFFF',
  '--surface-muted': '#EFEEEB',

  /* Text */
  '--text-primary': '#17221F',
  '--text-secondary': '#596560',
  '--text-muted': '#6B7470',
  '--text-inverse': '#FFFFFF',

  /* Financial status, and the four kinds of message (docs/MESSAGES_DESIGN.md).
     An info message uses --primary on --primary-light. */
  '--success': '#086B50',
  '--success-bg': '#E7F2ED',
  '--success-border': '#BFDCCD',
  '--danger': '#B94040',
  '--danger-bg': '#FBECEC',
  '--danger-border': '#EDC3C3',
  '--warning': '#956526',
  '--warning-bg': '#FAF0E2',
  '--warning-border': '#E6CBA2',
  '--info-border': '#C9DBD3',

  /* A saved property's bookmark */
  '--bookmark': '#E2BA76',

  /* Borders */
  '--border': '#E2E5E1',
  '--border-hover': '#ABBDB5',

  /* Fonts: Heebo for text, Inter for numbers */
  '--font-primary': "'Heebo Variable', sans-serif",
  '--font-numbers': "'Inter Variable', sans-serif",

  /* Font sizes: the scale */
  '--font-xs': '12px',
  '--font-sm': '14px',
  '--font-md': '16px',
  '--font-lg': '20px',
  '--font-xl': '24px',
  '--font-2xl': '32px',
  '--font-3xl': '48px',

  /* Font sizes: by role (docs/DESIGN_SYSTEM.md, "Text") */
  '--text-page-title': 'clamp(28px, 3.4vw, 40px)',
  '--text-section-title': '20px',
  '--text-card-title': '18px',
  '--text-message-title': '15px',
  '--text-message': '14px',
  '--text-help': '13px',
  '--text-note': '12px',

  /* Spacing */
  '--space-xs': '4px',
  '--space-sm': '8px',
  '--space-md': '16px',
  '--space-lg': '24px',
  '--space-xl': '32px',
  '--space-2xl': '48px',
  '--space-3xl': '64px',

  /* Radius */
  '--radius-sm': '6px',
  '--radius-md': '10px',
  '--radius-lg': '16px',
  '--radius-xl': '24px',

  /* Shadows */
  '--shadow-sm': '0 2px 8px rgba(20, 37, 35, 0.04)',
  '--shadow-md': '0 6px 24px rgba(20, 37, 35, 0.07)',
  '--shadow-lg': '0 16px 48px rgba(20, 37, 35, 0.10)',

  /* Glass: the filter bars (pool, history, compare) and their open lists.
     A bar's glass goes on its ::before, so a list opening from it can
     blur the page behind it too (a backdrop-filter on the bar itself
     would hide the page from the list's blur). */
  '--glass-panel-bg': 'linear-gradient(180deg, rgba(255, 255, 255, 0.62), rgba(255, 255, 255, 0.45))',
  '--glass-panel-blur': 'blur(20px) saturate(1.8)',
  '--glass-panel-border': 'rgba(255, 255, 255, 0.7)',
  '--glass-panel-shadow': [
    'inset 0 1px 0 rgba(255, 255, 255, 0.9)',
    '0 0 0 1px rgba(23, 34, 31, 0.05)',
    '0 14px 34px -22px rgba(20, 37, 35, 0.3)',
  ].join(', '),
  '--glass-list-bg': 'linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.82))',
  '--glass-list-blur': 'blur(28px) saturate(1.8)',
  '--glass-list-border': 'rgba(255, 255, 255, 0.75)',
  '--glass-list-shadow': [
    'inset 0 1px 0 rgba(255, 255, 255, 0.95)',
    '0 0 0 1px rgba(23, 34, 31, 0.06)',
    '0 24px 50px -20px rgba(20, 37, 35, 0.35)',
  ].join(', '),
  /* The fine line between the parts of a bar */
  '--glass-line': 'rgba(22, 34, 29, 0.08)',
  /* A part of a bar: under the pointer, and in use */
  '--glass-hover': 'rgba(255, 255, 255, 0.5)',
  '--glass-active': 'rgba(255, 255, 255, 0.75)',

  /* Layout */
  '--sidebar-width': '260px',
  '--navbar-height': '72px',
  '--content-max-width': '1600px',

  /* Transitions */
  '--transition-fast': '150ms ease',
  '--transition-normal': '250ms ease',
  '--transition-slow': '400ms ease',
}

const v = (name) => `var(--${name})`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],

  /* Utilities are written with tw- (tw-text-primary, tw-rounded-md), so
     an ordinary class name in the site's CSS (hidden, grid, table) never
     turns into a Tailwind utility by accident. */
  prefix: 'tw-',

  corePlugins: {
    preflight: false,
  },

  theme: {
    /* The site's widths are max-width, as in its CSS:
       `md:` means "760px or narrower". Larger first, so a smaller one wins. */
    screens: {
      xl: { max: '1280px' },
      lg: { max: '1000px' },
      md: { max: '760px' },
      sm: { max: '640px' },
      xs: { max: '400px' },
    },

    /* Only the palette: no colour outside it */
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      white: '#FFFFFF',
      primary: {
        DEFAULT: v('primary'),
        hover: v('primary-hover'),
        dark: v('primary-dark'),
        light: v('primary-light'),
      },
      accent: v('accent'),
      background: v('background'),
      surface: {
        DEFAULT: v('surface'),
        muted: v('surface-muted'),
      },
      ink: {
        DEFAULT: v('text-primary'),
        secondary: v('text-secondary'),
        muted: v('text-muted'),
        inverse: v('text-inverse'),
      },
      success: {
        DEFAULT: v('success'),
        bg: v('success-bg'),
        border: v('success-border'),
      },
      danger: {
        DEFAULT: v('danger'),
        bg: v('danger-bg'),
        border: v('danger-border'),
      },
      warning: {
        DEFAULT: v('warning'),
        bg: v('warning-bg'),
        border: v('warning-border'),
      },
      info: {
        DEFAULT: v('primary'),
        bg: v('primary-light'),
        border: v('info-border'),
      },
      bookmark: v('bookmark'),
      line: {
        DEFAULT: v('border'),
        hover: v('border-hover'),
      },
    },

    fontFamily: {
      sans: v('font-primary'),
      numbers: v('font-numbers'),
    },

    fontSize: {
      xs: v('font-xs'),
      sm: v('font-sm'),
      md: v('font-md'),
      lg: v('font-lg'),
      xl: v('font-xl'),
      '2xl': v('font-2xl'),
      '3xl': v('font-3xl'),

      'page-title': [v('text-page-title'), { lineHeight: '1.2', fontWeight: '800', letterSpacing: '-0.01em' }],
      'section-title': [v('text-section-title'), { lineHeight: '1.3', fontWeight: '800' }],
      'card-title': [v('text-card-title'), { lineHeight: '1.3', fontWeight: '700' }],
      'message-title': [v('text-message-title'), { lineHeight: '1.4', fontWeight: '700' }],
      message: [v('text-message'), { lineHeight: '1.6' }],
      help: [v('text-help'), { lineHeight: '1.5' }],
      note: [v('text-note'), { lineHeight: '1.5' }],
    },

    borderRadius: {
      none: '0',
      sm: v('radius-sm'),
      DEFAULT: v('radius-md'),
      md: v('radius-md'),
      lg: v('radius-lg'),
      xl: v('radius-xl'),
      full: '9999px',
    },

    boxShadow: {
      none: 'none',
      DEFAULT: v('shadow-sm'),
      sm: v('shadow-sm'),
      md: v('shadow-md'),
      lg: v('shadow-lg'),
      glass: v('glass-panel-shadow'),
      'glass-list': v('glass-list-shadow'),
    },

    extend: {
      spacing: {
        xs: v('space-xs'),
        sm: v('space-sm'),
        md: v('space-md'),
        lg: v('space-lg'),
        xl: v('space-xl'),
        '2xl': v('space-2xl'),
        '3xl': v('space-3xl'),
      },
      maxWidth: {
        content: v('content-max-width'),
      },
      backdropBlur: {
        glass: '20px',
        'glass-list': '28px',
      },
      transitionDuration: {
        fast: '150ms',
        normal: '250ms',
        slow: '400ms',
      },
    },
  },

  plugins: [
    function designTokens({ addBase }) {
      addBase({ ':root': tokens })
    },
  ],
}
