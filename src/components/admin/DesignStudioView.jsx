import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  LayoutGrid,
  Moon,
  Paintbrush,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Type,
} from 'lucide-react';
import { useDesignTheme } from '../../context/ThemeContext.jsx';

const COLOR_SLOTS = [
  {
    key: 'accent',
    label: 'Primary Accent',
    hint: 'Primary buttons, active links, focus highlights',
  },
  {
    key: 'secondary',
    label: 'Secondary Highlight',
    hint: 'Gradient end color, route contrast, cobalt cues',
  },
  {
    key: 'success',
    label: 'Live Signal Green',
    hint: 'Active bus telemetry, confirmed pickups, online indicators',
  },
  {
    key: 'canvas',
    label: 'Background Canvas',
    hint: 'Main application backdrop behind cards and maps',
  },
  {
    key: 'surface',
    label: 'Card & Panel Surface',
    hint: 'Dashboard cards, sidebars, and modal panels',
  },
];

export default function DesignStudioView() {
  const {
    themes,
    fonts,
    colorPresets,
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
  } = useDesignTheme();

  const [section, setSection] = useState('designs'); // 'designs' | 'fonts' | 'colors'
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'light' | 'dark'
  const [inspectedThemeId, setInspectedThemeId] = useState(null);
  const [failedImages, setFailedImages] = useState({});
  const [appliedNotice, setAppliedNotice] = useState('');

  const notifyApplied = (msg) => {
    setAppliedNotice(msg);
    setTimeout(() => setAppliedNotice(''), 4000);
  };

  const applyDesignChoice = (design, withFont = true) => {
    if (withFont) {
      resetCustomColors();
    }
    setThemeById(design.id, withFont);
    notifyApplied(
      withFont
        ? `Applied "${design.name}" design with its matched typography across all portals.`
        : `Applied "${design.name}" layout while keeping your current font & custom colors.`
    );
  };

  const filteredThemes = useMemo(() => {
    if (filterMode === 'all') return themes;
    return themes.filter((t) => t.mode === filterMode);
  }, [themes, filterMode]);

  const inspectedTheme = useMemo(
    () => themes.find((t) => t.id === inspectedThemeId) || null,
    [themes, inspectedThemeId]
  );

  const handleImageError = (id) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div className="space-y-6">
      {/* Admin-Only Studio Header + Sub-Tab Controls */}
      <div className="tp-panel rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <span>Admin Appearance Studio</span>
            <span aria-hidden="true">·</span>
            <span>Visible to Admins Only</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            UI Designs, Typography &amp; Brand Colors
          </h1>
          <p className="text-xs text-slate-400">
            Active Design: <strong className="text-slate-200">{activeTheme.name}</strong>
            {' · '}
            Font: <strong className="text-slate-200">{activeFont.displayFont} + {activeFont.bodyFont}</strong>
            {hasCustomColors && (
              <>
                {' · '}
                <strong className="text-cyan-300">Custom Brand Colors Active</strong>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#070B14] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setSection('designs');
                setInspectedThemeId(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'designs'
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>UI Designs (6)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('fonts');
                setInspectedThemeId(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'fonts'
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>Fonts (6)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('colors');
                setInspectedThemeId(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'colors'
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Colors &amp; Palette</span>
            </button>
          </div>
        </div>
      </div>

      {appliedNotice && (
        <div
          className="p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-semibold"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--tp-emerald) 14%, transparent)',
            borderColor: 'color-mix(in srgb, var(--tp-emerald) 45%, transparent)',
            color: 'var(--tp-emerald)',
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{appliedNotice}</span>
        </div>
      )}

      {/* SECTION 1: 6 FAMOUS UI DESIGNS */}
      {section === 'designs' &&
        (inspectedTheme ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setInspectedThemeId(null)}
                className="px-3.5 py-2 rounded-xl bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.1] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to All Designs</span>
              </button>
              <span className="text-xs font-medium text-slate-400">
                {inspectedTheme.reference}
              </span>
            </div>

            <div className="tp-panel rounded-2xl overflow-hidden">
              {failedImages[inspectedTheme.id] ? (
                <div
                  className="h-72 flex flex-col items-center justify-center gap-2 p-6"
                  style={{ backgroundColor: inspectedTheme.palette[0] }}
                >
                  <Palette className="w-8 h-8" style={{ color: inspectedTheme.routeColor }} />
                  <p className="font-display text-lg font-bold">{inspectedTheme.name}</p>
                </div>
              ) : (
                <img
                  src={inspectedTheme.previewImage}
                  alt={`${inspectedTheme.name} interface concept`}
                  referrerPolicy="no-referrer"
                  onError={() => handleImageError(inspectedTheme.id)}
                  className="w-full max-h-[52vh] object-contain bg-[#070B14]"
                />
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 p-5 tp-panel rounded-2xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-cyan-400">
                      {inspectedTheme.badge} · {inspectedTheme.mode === 'light' ? 'Daylight Theme' : 'Dark Theme'}
                    </p>
                    <h2 className="font-display text-xl font-bold text-white mt-0.5">
                      {inspectedTheme.name}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    {inspectedTheme.palette.map((hex) => (
                      <div key={hex} className="flex flex-col items-center gap-1">
                        <span
                          className="w-7 h-7 rounded-lg border border-white/20 shadow-sm"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          {hex}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">
                  {inspectedTheme.tagline}
                </p>

                <ul className="space-y-2 pt-2">
                  {inspectedTheme.highlights.map((item) => (
                    <li
                      key={item}
                      className="text-xs text-slate-300 flex items-start gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-4 p-5 tp-panel rounded-2xl space-y-3">
                <h3 className="font-display text-sm font-bold text-white">
                  Apply This Design
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Recommended typography:{' '}
                  <strong className="text-cyan-300">
                    {fonts.find((f) => f.id === inspectedTheme.recommendedFontId)?.displayFont} +{' '}
                    {fonts.find((f) => f.id === inspectedTheme.recommendedFontId)?.bodyFont}
                  </strong>
                </p>

                <button
                  type="button"
                  onClick={() => applyDesignChoice(inspectedTheme, true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Apply Design + Matched Font</span>
                </button>

                <button
                  type="button"
                  onClick={() => applyDesignChoice(inspectedTheme, false)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.1] text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Apply Layout Only (Keep Font &amp; Colors)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setInspectedThemeId(null);
                    setSection('colors');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#070B14] hover:bg-[#141E33] border border-white/[0.1] text-xs font-semibold text-cyan-300 cursor-pointer"
                >
                  Fine-Tune Colors →
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-400">
                Select any of the 6 researched transit &amp; fleet UI designs below to restyle the app live.
              </p>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0E1525] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    filterMode === 'all'
                      ? 'bg-[#1B2844] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>All (6)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('light')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    filterMode === 'light'
                      ? 'bg-[#1B2844] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('dark')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    filterMode === 'dark'
                      ? 'bg-[#1B2844] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredThemes.map((design) => {
                const isActive = activeTheme.id === design.id;
                const matchedFont = fonts.find((f) => f.id === design.recommendedFontId);
                return (
                  <div
                    key={design.id}
                    className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all bg-[#0E1525] ${
                      isActive
                        ? 'border-cyan-400 shadow-lg shadow-cyan-500/15'
                        : 'border-white/[0.1] hover:border-cyan-400/50'
                    }`}
                  >
                    <div>
                      <div
                        className="relative aspect-video bg-[#070B14] overflow-hidden cursor-pointer group"
                        onClick={() => setInspectedThemeId(design.id)}
                      >
                        {failedImages[design.id] ? (
                          <div
                            className="w-full h-full flex flex-col items-center justify-center gap-2 p-4"
                            style={{ backgroundColor: design.palette[0] }}
                          >
                            <Palette className="w-7 h-7" style={{ color: design.routeColor }} />
                            <span className="text-xs font-semibold">{design.name}</span>
                          </div>
                        ) : (
                          <img
                            src={design.previewImage}
                            alt={`${design.name} preview`}
                            referrerPolicy="no-referrer"
                            onError={() => handleImageError(design.id)}
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        )}
                        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-white">
                            {design.badge}
                          </span>
                          <span className="text-[11px] font-medium text-cyan-300 flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5" /> Inspect
                          </span>
                        </div>
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-base font-bold text-white">
                              {design.name}
                            </h3>
                            <p className="text-xs text-cyan-300 font-medium">
                              {design.reference}
                            </p>
                          </div>
                          <span className="text-[11px] font-medium text-slate-400 shrink-0">
                            {design.mode === 'light' ? 'Light' : 'Dark'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                          {design.tagline}
                        </p>

                        {matchedFont && (
                          <div className="text-[11px] text-slate-300 bg-[#070B14] border border-white/[0.06] rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                            <span className="text-slate-400">Matched Font</span>
                            <span
                              className="font-semibold text-white truncate"
                              style={{ fontFamily: matchedFont.displayFamily }}
                            >
                              {matchedFont.displayFont} + {matchedFont.bodyFont}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center gap-2 pt-0.5">
                          {design.palette.map((hex) => (
                            <span
                              key={hex}
                              title={hex}
                              className="w-5 h-5 rounded-md border border-white/20"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <span className="text-[11px] font-mono text-slate-500 ml-1">
                            Default Palette
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-4 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectedThemeId(design.id)}
                        className="py-2 px-3 rounded-xl bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.08] text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Full Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => applyDesignChoice(design, true)}
                        className={`py-2 px-3 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                          isActive
                            ? 'border text-emerald-400'
                            : 'bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-slate-950'
                        }`}
                        style={
                          isActive
                            ? {
                                backgroundColor: 'color-mix(in srgb, var(--tp-emerald) 14%, transparent)',
                                borderColor: 'color-mix(in srgb, var(--tp-emerald) 45%, transparent)',
                                color: 'var(--tp-emerald)',
                              }
                            : undefined
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isActive ? 'Active Design' : 'Use Design'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

      {/* SECTION 2: 6 CURATED GOOGLE FONT PAIRINGS */}
      {section === 'fonts' && (
        <div className="space-y-5">
          <div className="tp-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-white">
                Transit Typography Pairings
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Each specimen renders live in its actual Display, Body, and Tabular Monospace font stack.
              </p>
            </div>
            <span className="text-xs font-mono text-cyan-300 shrink-0">
              Active: {activeFont.displayFont} + {activeFont.bodyFont}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {fonts.map((font) => {
              const isActive = activeFont.id === font.id;
              return (
                <div
                  key={font.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 bg-[#0E1525] transition-all ${
                    isActive
                      ? 'border-cyan-400 shadow-lg shadow-cyan-500/15'
                      : 'border-white/[0.1] hover:border-cyan-400/50'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-cyan-300">
                          {font.badge} · {font.bestFor}
                        </p>
                        <h3
                          className="text-lg font-bold text-white mt-0.5"
                          style={{ fontFamily: font.displayFamily }}
                        >
                          {font.name}
                        </h3>
                      </div>
                      {isActive && (
                        <span className="text-xs font-semibold text-emerald-400">
                          Active
                        </span>
                      )}
                    </div>

                    <div className="p-4 rounded-xl bg-[#070B14] border border-white/[0.08] space-y-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className="text-xl font-bold text-white tracking-tight"
                          style={{ fontFamily: font.displayFamily }}
                        >
                          Bus 104 · Arriving in 3 min
                        </span>
                        <span
                          className="text-xs text-emerald-400 font-semibold tabular-nums"
                          style={{ fontFamily: font.monoFamily }}
                        >
                          32 km/h
                        </span>
                      </div>

                      <p
                        className="text-xs text-slate-300 leading-relaxed"
                        style={{ fontFamily: font.bodyFamily }}
                      >
                        Central Transit Terminal → Civic Plaza → Market Hub · Register your stop to notify the driver live.
                      </p>

                      <div
                        className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-cyan-300 tabular-nums"
                        style={{ fontFamily: font.monoFamily }}
                      >
                        <span>37.7844° N, 122.4079° W</span>
                        <span>ETA 08:42 · 1.24 km</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-[#141E33] border border-white/[0.06]">
                        <span className="text-slate-400 text-[11px] block">Display</span>
                        <strong className="text-white truncate block">{font.displayFont}</strong>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#141E33] border border-white/[0.06]">
                        <span className="text-slate-400 text-[11px] block">Body UI</span>
                        <strong className="text-white truncate block">{font.bodyFont}</strong>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#141E33] border border-white/[0.06]">
                        <span className="text-slate-400 text-[11px] block">GPS Mono</span>
                        <strong className="text-white truncate block">{font.monoFont}</strong>
                      </div>
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed">{font.whyItWorks}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFontById(font.id);
                      notifyApplied(`Applied "${font.displayFont} + ${font.bodyFont}" font pairing.`);
                    }}
                    className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      isActive
                        ? 'border'
                        : 'bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-slate-950'
                    }`}
                    style={{
                      fontFamily: font.displayFamily,
                      ...(isActive
                        ? {
                            backgroundColor: 'color-mix(in srgb, var(--tp-emerald) 14%, transparent)',
                            borderColor: 'color-mix(in srgb, var(--tp-emerald) 45%, transparent)',
                            color: 'var(--tp-emerald)',
                          }
                        : {}),
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isActive ? 'Currently Active Font' : `Apply ${font.displayFont} + ${font.bodyFont}`}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: COLORS & BRAND PALETTE CUSTOMIZER */}
      {section === 'colors' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Curated Color Presets + Custom Color Pickers */}
          <div className="lg:col-span-7 space-y-5">
            {/* 6 Curated Color Presets */}
            <div className="tp-panel rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    Curated Transit Color Palettes
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Apply a balanced color system across Admin, Passenger, and Driver views in one click.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!hasCustomColors}
                  onClick={resetCustomColors}
                  className="px-3 py-1.5 rounded-lg bg-[#141E33] hover:bg-[#1B2844] disabled:opacity-45 border border-white/[0.1] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Theme Colors</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {colorPresets.map((preset) => {
                  const isMatch =
                    effectiveColors.accent.toLowerCase() === preset.accent.toLowerCase() &&
                    effectiveColors.canvas.toLowerCase() === preset.canvas.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        applyColorPreset(preset);
                        notifyApplied(`Applied "${preset.name}" custom color palette.`);
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer bg-[#070B14] ${
                        isMatch
                          ? 'border-cyan-400 ring-1 ring-cyan-400/40'
                          : 'border-white/[0.08] hover:border-cyan-400/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-white">
                          {preset.name}
                        </span>
                        <div className="flex items-center gap-1">
                          {[preset.canvas, preset.surface, preset.accent, preset.secondary, preset.success].map(
                            (hex, idx) => (
                              <span
                                key={`${preset.id}-${idx}`}
                                className="w-4 h-4 rounded border border-white/20"
                                style={{ backgroundColor: hex }}
                              />
                            )
                          )}
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                        {preset.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Individual Custom Color Pickers */}
            <div className="tp-panel rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Fine-Tune Individual Brand Colors
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click any swatch to adjust Accent, Secondary, Signal Green, Canvas, or Panel Surface live.
                </p>
              </div>

              <div className="space-y-3">
                {COLOR_SLOTS.map((slot) => {
                  const currentHex = effectiveColors[slot.key];
                  const isOverridden = Boolean(customColors[slot.key]);
                  return (
                    <div
                      key={slot.key}
                      className="p-3 rounded-xl bg-[#070B14] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white">{slot.label}</p>
                        <p className="text-xs text-slate-400">{slot.hint}</p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#141E33] border border-white/[0.1] cursor-pointer">
                          <input
                            type="color"
                            value={currentHex}
                            onChange={(e) => setCustomColor(slot.key, e.target.value)}
                            aria-label={`Choose ${slot.label}`}
                            className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer p-0"
                          />
                          <span className="text-xs font-mono tabular-nums text-slate-200 uppercase">
                            {currentHex}
                          </span>
                        </label>

                        {isOverridden && (
                          <button
                            type="button"
                            onClick={() => setCustomColor(slot.key, '')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#141E33] hover:bg-[#1B2844] text-xs font-medium text-slate-300 cursor-pointer"
                          >
                            Default
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Live Interactive Preview Panel */}
          <div className="lg:col-span-5 tp-panel rounded-2xl p-5 space-y-4 lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-white">
                Live Theme &amp; Color Preview
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {activeTheme.name}
              </span>
            </div>

            <div
              className="rounded-2xl p-4 border space-y-4 transition-colors"
              style={{
                backgroundColor: effectiveColors.canvas,
                borderColor: 'var(--tp-border)',
              }}
            >
              <div
                className="rounded-xl p-4 border space-y-3"
                style={{
                  backgroundColor: effectiveColors.surface,
                  borderColor: 'var(--tp-border)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-display text-base font-bold"
                    style={{ fontFamily: activeFont.displayFamily }}
                  >
                    Bus 104 · Downtown Express
                  </span>
                  <span
                    className="text-xs font-semibold tabular-nums"
                    style={{
                      color: effectiveColors.success,
                      fontFamily: activeFont.monoFamily,
                    }}
                  >
                    Live · 34 km/h
                  </span>
                </div>

                <p
                  className="text-xs text-slate-400 leading-relaxed"
                  style={{ fontFamily: activeFont.bodyFamily }}
                >
                  Central Station → Civic Plaza → North Campus. Arrival countdown updates every 3 seconds.
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div
                    className="p-2.5 rounded-lg border"
                    style={{
                      backgroundColor: effectiveColors.canvas,
                      borderColor: 'var(--tp-border)',
                    }}
                  >
                    <span className="text-slate-400 text-[11px] block">Next Stop ETA</span>
                    <strong
                      className="text-sm font-bold tabular-nums"
                      style={{
                        color: effectiveColors.accent,
                        fontFamily: activeFont.monoFamily,
                      }}
                    >
                      03 min 18 s
                    </strong>
                  </div>
                  <div
                    className="p-2.5 rounded-lg border"
                    style={{
                      backgroundColor: effectiveColors.canvas,
                      borderColor: 'var(--tp-border)',
                    }}
                  >
                    <span className="text-slate-400 text-[11px] block">Waiting Riders</span>
                    <strong
                      className="text-sm font-bold tabular-nums"
                      style={{ fontFamily: activeFont.monoFamily }}
                    >
                      14 Registered
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold shadow-sm transition-opacity"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${effectiveColors.accent}, ${effectiveColors.secondary})`,
                    color: 'var(--tp-on-accent, #ffffff)',
                    fontFamily: activeFont.displayFamily,
                  }}
                >
                  Register Stop &amp; Notify Driver
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 px-1">
                <span>Display: {activeFont.displayFont}</span>
                <span>Accent: {effectiveColors.accent.toUpperCase()}</span>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Changes save automatically and apply across the Admin Dashboard, Passenger Live Map, and Driver Console. Only Administrators can view or modify this studio.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
