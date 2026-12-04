import React, { createContext, useContext, useEffect, useState } from 'react';
import citymapperImg from '../assets/images/citymapper_transit_ui_1796375199371.jpg';
import samsaraImg from '../assets/images/samsara_command_ui_1796375200997.jpg';
import flixbusImg from '../assets/images/flixbus_booking_ui_1796375203835.jpg';
import glassImg from '../assets/images/glass_mobility_ui_1796375203567.jpg';
import uberImg from '../assets/images/uber_transit_ui_1796375462806.jpg';
import swissImg from '../assets/images/swiss_metro_ui_1796375463185.jpg';

export const FONT_PAIRINGS = [
  {
    id: 'transit-modern',
    name: 'Transit Modern',
    displayFont: 'Plus Jakarta Sans',
    bodyFont: 'DM Sans',
    monoFont: 'JetBrains Mono',
    displayFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    bodyFamily: '"DM Sans", system-ui, sans-serif',
    monoFamily: '"JetBrains Mono", ui-monospace, monospace',
    bestFor: 'Samsara Command & Glass UI',
    badge: 'Balanced Default',
    whyItWorks:
      'Crisp geometric display headings paired with ultra-legible DM Sans stop names and zero-jitter JetBrains Mono GPS coordinates.',
  },
  {
    id: 'precision-ui',
    name: 'Precision Telemetry',
    displayFont: 'Space Grotesk',
    bodyFont: 'Inter',
    monoFont: 'IBM Plex Mono',
    displayFamily: '"Space Grotesk", system-ui, sans-serif',
    bodyFamily: '"Inter", system-ui, sans-serif',
    monoFamily: '"IBM Plex Mono", ui-monospace, monospace',
    bestFor: 'Citymapper Daylight & Command Center',
    badge: 'Most Popular in Transit',
    whyItWorks:
      'Space Grotesk gives bold futuristic bus numbers (BUS-104) while Inter & IBM Plex Mono keep outdoor arrival countdowns razor-sharp.',
  },
  {
    id: 'mobility-editorial',
    name: 'Commuter Warmth',
    displayFont: 'Outfit',
    bodyFont: 'Manrope',
    monoFont: 'Fira Code',
    displayFamily: '"Outfit", system-ui, sans-serif',
    bodyFamily: '"Manrope", system-ui, sans-serif',
    monoFamily: '"Fira Code", ui-monospace, monospace',
    bestFor: 'FlixBus Matrix & Passenger Portal',
    badge: 'Friendly & Approachable',
    whyItWorks:
      'Rounded geometric Outfit headings reduce commuter anxiety, paired with clean Manrope schedules and clear route badges.',
  },
  {
    id: 'spatial-futuristic',
    name: 'Spatial Neo-Transit',
    displayFont: 'Sora',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    displayFamily: '"Sora", system-ui, sans-serif',
    bodyFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    monoFamily: '"JetBrains Mono", ui-monospace, monospace',
    bestFor: 'Apple Maps Liquid Glass',
    badge: 'Next-Gen Spatial',
    whyItWorks:
      'Wide-aperture Sora headings glow over dark frosted glass panels, giving floating ETA cards high visual authority.',
  },
  {
    id: 'uber-minimal',
    name: 'Architectural Minimal',
    displayFont: 'Syne',
    bodyFont: 'Inter',
    monoFont: 'Space Mono',
    displayFamily: '"Syne", system-ui, sans-serif',
    bodyFamily: '"Inter", system-ui, sans-serif',
    monoFamily: '"Space Mono", ui-monospace, monospace',
    bestFor: 'Uber Transit Monochrome',
    badge: 'Bold Editorial Contrast',
    whyItWorks:
      'Distinctive Syne display headers turn bus routes into an iconic brand statement over stark minimal Inter UI cards.',
  },
  {
    id: 'swiss-grotesk',
    name: 'Swiss Metro Grotesk',
    displayFont: 'Archivo',
    bodyFont: 'Public Sans',
    monoFont: 'IBM Plex Mono',
    displayFamily: '"Archivo", system-ui, sans-serif',
    bodyFamily: '"Public Sans", system-ui, sans-serif',
    monoFamily: '"IBM Plex Mono", ui-monospace, monospace',
    bestFor: 'Swiss SBB Metro Board',
    badge: 'Railway Timetable Classic',
    whyItWorks:
      'Inspired by Swiss Federal Railways signage — condensed-feel Archivo and Public Sans deliver maximum timetable clarity at a glance.',
  },
];

export const DESIGN_THEMES = [
  {
    id: 'samsara',
    name: 'Samsara Fleet Command',
    reference: 'Inspired by Samsara, Geotab & Linear',
    mode: 'dark',
    badge: 'Current Default',
    recommendedFontId: 'transit-modern',
    tagline: '24/7 dark operations room with glowing cyan telemetry and high-contrast pickup alerts.',
    highlights: [
      'Deep Obsidian canvas (#070B14) reduces glare for drivers at night',
      'Electric Cyan & Emerald telemetry cards with tabular numbers',
      'Built for live fleet dispatchers and real-time pickup queues',
    ],
    palette: ['#070B14', '#0E1525', '#06B6D4', '#10B981'],
    routeColor: '#06B6D4',
    previewImage: samsaraImg,
  },
  {
    id: 'citymapper',
    name: 'Citymapper Daylight',
    reference: 'Inspired by Citymapper & Transit App',
    mode: 'light',
    badge: 'Best for Passengers',
    recommendedFontId: 'precision-ui',
    tagline: 'Ultra-bright outdoor daylight UI with vivid transit emerald & cobalt arrival countdowns.',
    highlights: [
      'Crisp #F8FAFC canvas engineered for direct outdoor sunlight readability',
      'Vibrant Transit Emerald (#059669) and Cobalt (#2563EB) line indicators',
      'Bold ETA countdown focus and frictionless 1-tap stop registration',
    ],
    palette: ['#F8FAFC', '#FFFFFF', '#059669', '#2563EB'],
    routeColor: '#2563EB',
    previewImage: citymapperImg,
  },
  {
    id: 'flixbus',
    name: 'FlixBus Booking Matrix',
    reference: 'Inspired by FlixBus & Moovit Web',
    mode: 'light',
    badge: 'Best for Search & Booking',
    recommendedFontId: 'mobility-editorial',
    tagline: 'Editorial white layout with deep navy header, search-first discovery, and amber/green CTAs.',
    highlights: [
      'High-contrast Navy (#0F172A) navigation anchored over clean white cards',
      'Optimized for stop-to-bus route comparison and seat registration',
      'Clear Emerald & Signal Amber status cues for running vs. idle buses',
    ],
    palette: ['#FFFFFF', '#0F172A', '#10B981', '#F59E0B'],
    routeColor: '#10B981',
    previewImage: flixbusImg,
  },
  {
    id: 'glass',
    name: 'Apple Maps Liquid Glass',
    reference: 'Inspired by Apple Maps & Dribbble Spatial UI',
    mode: 'dark',
    badge: 'Most Futuristic',
    recommendedFontId: 'spatial-futuristic',
    tagline: 'Full-bleed indigo map depth with frosted glassmorphism panels and neon route corridors.',
    highlights: [
      'Translucent frosted surfaces with crisp 1px luminous borders',
      'Midnight Indigo atmosphere (#06091A) paired with Teal & Violet highlights',
      'Spatial boarding pass feel for modern passenger & driver portals',
    ],
    palette: ['#06091A', '#111936', '#2DD4BF', '#6366F1'],
    routeColor: '#2DD4BF',
    previewImage: glassImg,
  },
  {
    id: 'uber',
    name: 'Uber Transit Monochrome',
    reference: 'Inspired by Uber & Stripe Minimalist',
    mode: 'light',
    badge: 'Ultra Clean Minimal',
    recommendedFontId: 'uber-minimal',
    tagline: 'Stark architectural white & cool gray surfaces with jet-black typography and electric blue pins.',
    highlights: [
      'Zero visual clutter — pure typographic hierarchy and sharp contrast',
      'Jet-Black (#09090B) primary actions with Cobalt Blue (#2563EB) live pins',
      'Instant focus on pickup stops, arrival minutes, and route lines',
    ],
    palette: ['#FFFFFF', '#F3F4F6', '#09090B', '#2563EB'],
    routeColor: '#2563EB',
    previewImage: uberImg,
  },
  {
    id: 'swiss',
    name: 'Swiss SBB Metro Board',
    reference: 'Inspired by Swiss Federal Railways (SBB) & Vignelli',
    mode: 'light',
    badge: 'Editorial Classic',
    recommendedFontId: 'swiss-grotesk',
    tagline: 'Architectural warm paper cream with sharp ink borders, Vermilion Red lines, and departure-board precision.',
    highlights: [
      'Warm paper surface (#FAF8F5) with unmistakable Vermilion Red (#E11D48)',
      'Swiss timetable rigor with crisp monospace departure countdowns',
      'Iconic civic transit authority feel trusted worldwide',
    ],
    palette: ['#FAF8F5', '#FFFFFF', '#18181B', '#E11D48'],
    routeColor: '#E11D48',
    previewImage: swissImg,
  },
];

export const COLOR_PRESETS = [
  {
    id: 'obsidian-cyan',
    name: 'Obsidian Cyan',
    description: 'Electric cyan telemetry with royal blue secondary highlights',
    accent: '#06B6D4',
    secondary: '#2563EB',
    success: '#10B981',
    canvas: '#070B14',
    surface: '#0E1525',
  },
  {
    id: 'transit-emerald',
    name: 'Transit Emerald',
    description: 'Daylight outdoor commuter green with crisp white cards',
    accent: '#059669',
    secondary: '#0EA5E9',
    success: '#16A34A',
    canvas: '#F8FAFC',
    surface: '#FFFFFF',
  },
  {
    id: 'royal-cobalt',
    name: 'Royal Cobalt',
    description: 'Authority fleet navy with high-contrast cobalt blue CTAs',
    accent: '#2563EB',
    secondary: '#6366F1',
    success: '#10B981',
    canvas: '#090D1A',
    surface: '#11182C',
  },
  {
    id: 'signal-amber',
    name: 'Signal Amber',
    description: 'High-visibility dispatch amber over deep graphite surfaces',
    accent: '#F59E0B',
    secondary: '#0EA5E9',
    success: '#10B981',
    canvas: '#0B0F17',
    surface: '#151B28',
  },
  {
    id: 'swiss-vermilion',
    name: 'Swiss Vermilion',
    description: 'Civic railway vermilion red over warm archival paper',
    accent: '#E11D48',
    secondary: '#18181B',
    success: '#15803D',
    canvas: '#FAF8F5',
    surface: '#FFFFFF',
  },
  {
    id: 'spatial-violet',
    name: 'Spatial Indigo',
    description: 'Modern frosted violet-teal palette for spatial live maps',
    accent: '#8B5CF6',
    secondary: '#2DD4BF',
    success: '#22C55E',
    canvas: '#06091A',
    surface: '#111936',
  },
];

const THEME_STORAGE_KEY = 'transitpulse_design_theme';
const FONT_STORAGE_KEY = 'transitpulse_font_pairing';
const CUSTOM_COLORS_STORAGE_KEY = 'transitpulse_custom_colors';

const EMPTY_CUSTOM_COLORS = {
  accent: '',
  secondary: '',
  canvas: '',
  surface: '',
  success: '',
};

const DEFAULT_THEME_TOKENS = {
  samsara: {
    canvas: '#070B14',
    surface: '#0E1525',
    accent: '#06B6D4',
    secondary: '#2563EB',
    success: '#10B981',
  },
  glass: {
    canvas: '#06091A',
    surface: '#111936',
    accent: '#2DD4BF',
    secondary: '#6366F1',
    success: '#2DD4BF',
  },
  citymapper: {
    canvas: '#F8FAFC',
    surface: '#FFFFFF',
    accent: '#059669',
    secondary: '#2563EB',
    success: '#059669',
  },
  flixbus: {
    canvas: '#F4F7F5',
    surface: '#FFFFFF',
    accent: '#10B981',
    secondary: '#059669',
    success: '#10B981',
  },
  uber: {
    canvas: '#FFFFFF',
    surface: '#F3F4F6',
    accent: '#09090B',
    secondary: '#2563EB',
    success: '#16A34A',
  },
  swiss: {
    canvas: '#FAF8F5',
    surface: '#FFFFFF',
    accent: '#E11D48',
    secondary: '#BE123C',
    success: '#15803D',
  },
};

function isHexColorLight(hex) {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.52;
}

const ThemeContext = createContext({
  themes: DESIGN_THEMES,
  fonts: FONT_PAIRINGS,
  colorPresets: COLOR_PRESETS,
  activeTheme: DESIGN_THEMES[0],
  activeFont: FONT_PAIRINGS[0],
  customColors: EMPTY_CUSTOM_COLORS,
  effectiveColors: DEFAULT_THEME_TOKENS.samsara,
  hasCustomColors: false,
  setThemeById: () => {},
  setFontById: () => {},
  setCustomColor: () => {},
  applyColorPreset: () => {},
  resetCustomColors: () => {},
  galleryOpen: false,
  gallerySection: 'designs',
  openGallery: () => {},
  closeGallery: () => {},
});

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved && DESIGN_THEMES.some((t) => t.id === saved)) {
        return saved;
      }
    }
    return 'samsara';
  });

  const [fontId, setFontId] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(FONT_STORAGE_KEY);
      if (saved && FONT_PAIRINGS.some((f) => f.id === saved)) {
        return saved;
      }
    }
    return 'transit-modern';
  });

  const [customColors, setCustomColors] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(CUSTOM_COLORS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          return { ...EMPTY_CUSTOM_COLORS, ...parsed };
        }
      } catch {
        // Ignore malformed localStorage
      }
    }
    return EMPTY_CUSTOM_COLORS;
  });

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [gallerySection, setGallerySection] = useState('designs'); // 'designs' | 'fonts'

  const activeTheme =
    DESIGN_THEMES.find((t) => t.id === themeId) || DESIGN_THEMES[0];
  const activeFont =
    FONT_PAIRINGS.find((f) => f.id === fontId) || FONT_PAIRINGS[0];

  const themeDefaults =
    DEFAULT_THEME_TOKENS[activeTheme.id] || DEFAULT_THEME_TOKENS.samsara;

  const effectiveColors = {
    canvas: customColors.canvas || themeDefaults.canvas,
    surface: customColors.surface || themeDefaults.surface,
    accent: customColors.accent || themeDefaults.accent,
    secondary: customColors.secondary || themeDefaults.secondary,
    success: customColors.success || themeDefaults.success,
  };

  const hasCustomColors = Object.values(customColors).some(Boolean);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.dataset.theme = activeTheme.id;

      const surfaceModeLight = customColors.canvas
        ? isHexColorLight(customColors.canvas)
        : activeTheme.mode === 'light';

      root.dataset.surfaceMode = surfaceModeLight ? 'light' : 'dark';
      root.style.colorScheme = surfaceModeLight ? 'light' : 'dark';

      root.dataset.customAccent = customColors.accent ? 'true' : 'false';
      root.dataset.customSecondary = customColors.secondary ? 'true' : 'false';
      root.dataset.customSurface =
        customColors.canvas || customColors.surface ? 'true' : 'false';

      root.style.setProperty(
        '--tp-on-accent',
        isHexColorLight(effectiveColors.accent) ? '#09090B' : '#FFFFFF'
      );

      if (customColors.accent) {
        root.style.setProperty('--tp-accent', customColors.accent);
        root.style.setProperty('--tp-accent-bright', customColors.accent);
        root.style.setProperty(
          '--tp-border-strong',
          `color-mix(in srgb, ${customColors.accent} 45%, transparent)`
        );
      } else {
        root.style.removeProperty('--tp-accent');
        root.style.removeProperty('--tp-accent-bright');
        root.style.removeProperty('--tp-border-strong');
      }

      if (customColors.secondary) {
        root.style.setProperty('--tp-cobalt', customColors.secondary);
      } else {
        root.style.removeProperty('--tp-cobalt');
      }

      if (customColors.success) {
        root.style.setProperty('--tp-emerald', customColors.success);
      } else {
        root.style.removeProperty('--tp-emerald');
      }

      if (customColors.canvas) {
        root.style.setProperty('--tp-canvas', customColors.canvas);
        if (surfaceModeLight) {
          root.style.setProperty('--tp-text', '#0F172A');
          root.style.setProperty('--tp-text-muted', '#475569');
          root.style.setProperty('--tp-border', 'rgba(15, 23, 42, 0.12)');
        } else {
          root.style.setProperty('--tp-text', '#F1F5F9');
          root.style.setProperty('--tp-text-muted', '#94A3B8');
          root.style.setProperty('--tp-border', 'rgba(148, 163, 184, 0.16)');
        }
      } else {
        root.style.removeProperty('--tp-canvas');
        root.style.removeProperty('--tp-text');
        root.style.removeProperty('--tp-text-muted');
        root.style.removeProperty('--tp-border');
      }

      if (customColors.surface) {
        root.style.setProperty('--tp-surface', customColors.surface);
        root.style.setProperty(
          '--tp-surface-elevated',
          `color-mix(in srgb, ${customColors.surface} 86%, ${
            surfaceModeLight ? '#0F172A' : '#FFFFFF'
          })`
        );
      } else {
        root.style.removeProperty('--tp-surface');
        root.style.removeProperty('--tp-surface-elevated');
      }
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, activeTheme.id);
      window.localStorage.setItem(
        CUSTOM_COLORS_STORAGE_KEY,
        JSON.stringify(customColors)
      );
    }
  }, [activeTheme, customColors]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.style.setProperty('--tp-font-display', activeFont.displayFamily);
      root.style.setProperty('--tp-font-sans', activeFont.bodyFamily);
      root.style.setProperty('--tp-font-mono', activeFont.monoFamily);
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(FONT_STORAGE_KEY, activeFont.id);
    }
  }, [activeFont]);

  const setThemeById = (id, syncRecommendedFont = false) => {
    const found = DESIGN_THEMES.find((t) => t.id === id);
    if (found) {
      setThemeId(id);
      if (syncRecommendedFont && found.recommendedFontId) {
        setFontId(found.recommendedFontId);
      }
    }
  };

  const setFontById = (id) => {
    if (FONT_PAIRINGS.some((f) => f.id === id)) {
      setFontId(id);
    }
  };

  const setCustomColor = (key, value) => {
    if (!(key in EMPTY_CUSTOM_COLORS)) return;
    setCustomColors((prev) => ({ ...prev, [key]: value }));
  };

  const applyColorPreset = (preset) => {
    if (!preset) return;
    setCustomColors({
      accent: preset.accent || '',
      secondary: preset.secondary || '',
      success: preset.success || '',
      canvas: preset.canvas || '',
      surface: preset.surface || '',
    });
  };

  const resetCustomColors = () => {
    setCustomColors(EMPTY_CUSTOM_COLORS);
  };

  const openGallery = (section = 'designs') => {
    setGallerySection(section === 'fonts' ? 'fonts' : 'designs');
    setGalleryOpen(true);
  };

  return (
    <ThemeContext.Provider
      value={{
        themes: DESIGN_THEMES,
        fonts: FONT_PAIRINGS,
        colorPresets: COLOR_PRESETS,
        activeTheme,
        activeFont,
        customColors,
        effectiveColors,
        hasCustomColors,
        setThemeById,
        setFontById,
        setCustomColor,
        applyColorPreset,
        resetCustomColors,
        galleryOpen,
        gallerySection,
        openGallery,
        closeGallery: () => setGalleryOpen(false),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useDesignTheme() {
  return useContext(ThemeContext);
}
