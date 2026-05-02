// src/constants/theme.ts
// Vibrant 1.0 Design System — High Saturation & Professional Glassmorphism

export const COLORS = {
  // ── Obsidian Backgrounds ──
  bg0: '#06060A',        // True deep obsidian
  bg1: '#0D0D14',        // Card background
  bg2: '#141420',        // Elevated layers
  bg3: '#1A1A2B',        // Dynamic inputs
  
  // ── Vibrant Accents (High Saturation) ──
  sentience: '#FF3B7F',   // Vibrant Pink — Emotional energy
  sentienceDim: '#FF3B7F22',
  sentienceGlow: '#FF3B7F44',
  
  veritas: '#00F2FE',     // Cyber Cyan — Truth/Shield
  veritasDim: '#00F2FE22',
  veritasGlow: '#00F2FE44',
  
  setu: '#7C6FF7',        // Radiant Purple — Action/Logic
  setuDim: '#7C6FF722',
  setuGlow: '#7C6FF744',
  
  anant: '#F9D423',       // Sunlight Yellow — Wisdom/Growth
  anantDim: '#F9D42322',
  anantGlow: '#F9D42344',

  // ── Neutral System ──
  white: '#FFFFFF',
  text1: '#F8F9FF',       // Crisp primary
  text2: '#B0B2C3',       // Soft secondary
  text3: '#6C6E85',       // Muted
  border: '#222233',
  borderGlass: 'rgba(255, 255, 255, 0.08)', // Glassmorphism border

  // ── Semantic ──
  success: '#00F2FE',
  warning: '#F9D423',
  danger: '#FF3B7F',
  info: '#7C6FF7',

  // ── Vibrant Gradients ──
  gradientSentience: ['#FF3B7F', '#FF3B7Faa'],
  gradientVeritas:   ['#00F2FE', '#4FACFE'],
  gradientSetu:      ['#7C6FF7', '#AC50EF'],
  gradientAnant:     ['#F9D423', '#FF4E50'],
  gradientDark:      ['#0D0D14', '#06060A'],
};

export const GLOWS = {
  soft: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
  vibrant: (color: string) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 10,
  }),
};

export const FONTS = {
  display: 'SpaceGrotesk_700Bold',
  heading: 'SpaceGrotesk_600SemiBold',
  body: 'Inter_400Regular',
  bodyMed: 'Inter_500Medium',
  mono: 'JetBrainsMono_400Regular',
};

export const SPACING = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 56,
};

export const RADIUS = {
  sm: 10, md: 16, lg: 24, xl: 32, full: 9999,
};

export const MODULES = {
  sentience: {
    id: 'sentience',
    name: 'Sentience',
    tagline: 'Empathy Engine',
    color: COLORS.sentience,
    icon: 'heart',
    gradient: COLORS.gradientSentience,
  },
  veritas: {
    id: 'veritas',
    name: 'Veritas',
    tagline: 'Truth Shield',
    color: COLORS.veritas,
    icon: 'shield-checkmark',
    gradient: COLORS.gradientVeritas,
  },
  setu: {
    id: 'setu',
    name: 'Setu',
    tagline: 'Voice Controller',
    color: COLORS.setu,
    icon: 'mic',
    gradient: COLORS.gradientSetu,
  },
  anant: {
    id: 'anant',
    name: 'Anant',
    tagline: 'Hint Mentor',
    color: COLORS.anant,
    icon: 'bulb',
    gradient: COLORS.gradientAnant,
  },
} as const;
