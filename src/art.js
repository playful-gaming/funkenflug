// Pure Parisian editorial continuous-line SVG gallery (33 bespoke fine-line drawings, zero raster JPGs)
// plus minimal fine-line UI icons (zero emojis).

// Minimal 1.5px editorial UI icons
export const ICONS = {
  bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5"/><path d="M10.3 20.5a2 2 0 0 0 3.4 0"/></svg>`,
  bellOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 20.5a2 2 0 0 0 3.4 0"/><path d="M8.5 5.2A6 6 0 0 1 18 8c0 2.5.4 4.5 1 5.9"/><path d="M6.2 8.2C6 13.7 3 16.5 3 16.5h13.5"/><path d="M3 3l18 18"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.2" fill="#161014"/><circle cx="15" cy="17" r="2.2" fill="#161014"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c.7 4.8 4.2 8.3 9 9-4.8.7-8.3 4.2-9 9-.7-4.8-4.2-8.3-9-9 4.8-.7 8.3-4.2 9-9Z"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.7 6.7 0 0 0 10.5 10.5Z"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 1 2.3 5.6"/><path d="M4 16v-4h4"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>`,
};

// 33 Bespoke continuous-line ink drawings in warm champagne gold (#E2B486) on transparent dark velvet.
const SVG_PATHS = {
  wine_toast: `
    <path d="M104 42l22-6 12 42c4 14-4 28-18 32-14 4-28-4-32-18l-12-42Z"/>
    <path d="M120 110l12 42M114 156l36-10"/>
    <path class="soft" d="M88 76c14 4 30 0 42-6"/>
    <path d="M216 42l-22-6-12 42c-4 14 4 28 18 32 14 4 28-4 32-18l12-42Z"/>
    <path d="M200 110l-12 42M206 156l-36-10"/>
    <path class="soft" d="M232 76c-14 4-30 0-42-6"/>
    <path class="glow" d="M160 22c1 7 5 11 11 12-6 1-10 5-11 12-1-7-5-11-11-12 6-1 10-5 11-12Z"/>
  `,
  pointing_laugh: `
    <path d="M54 114c22-8 44-16 68-16 14 0 24 3 32 7 4 2 3 8-3 8-12 1-24-1-34 2"/>
    <path d="M102 98c10-6 20-8 28-5 4 2 3 7-3 8"/>
    <path d="M266 114c-22-8-44-16-68-16-14 0-24 3-32 7-4 2-3 8 3 8 12 1 24-1 34 2"/>
    <path d="M218 98c-10-6-20-8-28-5-4 2-3 7 3 8"/>
    <path class="glow" d="M160 44c2 9 7 14 16 16-9 2-14 7-16 16-2-9-7-14-16-16 9-2 14-7 16-16Z"/>
    <path class="soft" d="M138 134c14 10 30 10 44 0"/>
  `,
  two_silhouettes_talk: `
    <path d="M72 152c4-22 14-38 30-44 6-6 6-14 2-20-4-5-4-10 1-14 6-4 4-10 0-16-6-12-2-30 18-34 18-4 32 10 32 28"/>
    <path d="M248 152c-4-22-14-38-30-44-6-6-6-14-2-20 4-5 4-10-1-14-6-4-4-10 0-16 6-12 2-30-18-34-18-4-32 10-32 28"/>
    <path class="glow" d="M144 82c10-6 22-6 32 0"/>
    <path class="soft" d="M136 96c16 8 32 8 48 0"/>
  `,
  heart_flutter: `
    <path class="glow" d="M160 142c-38-26-66-52-66-80 0-18 14-30 30-30 16 0 28 10 36 22 8-12 20-22 36-22 16 0 30 12 30 30 0 28-28 54-66 80Z"/>
    <path class="soft" d="M74 62c-10 8-14 20-10 34M246 62c10 8 14 20 10 34"/>
    <path d="M160 54c-4 14-4 28 0 42"/>
  `,
  crown_playful: `
    <path class="glow" d="M84 128l-14-56 44 26 46-54 46 54 44-26-14 56Z"/>
    <path d="M84 128c50 8 102 8 152 0"/>
    <path class="soft" d="M160 28c1 5 4 8 9 9-5 1-8 4-9 9-1-5-4-8-9-9 5-1 8-4 9-9Z"/>
    <circle cx="70" cy="68" r="3" class="glow"/>
    <circle cx="250" cy="68" r="3" class="glow"/>
  `,
  mask_story: `
    <path d="M68 86c16-24 44-34 72-24 8 3 14 8 20 14 6-6 12-11 20-14 28-10 56 0 72 24-12 28-40 42-68 34-10-3-18-10-24-18-6 8-14 15-24 18-28 8-56-6-68-34Z"/>
    <path class="glow" d="M100 88c10-8 24-8 34 0-10 8-24 8-34 0ZM186 88c10-8 24-8 34 0-10 8-24 8-34 0Z"/>
    <path class="soft" d="M68 86c-12 4-20 12-26 22M252 86c12 4 20 12 26 22"/>
  `,
  eye_gaze: `
    <path d="M46 90c26-30 68-46 114-46s88 16 114 46c-26 30-68 46-114 46S72 120 46 90Z"/>
    <circle cx="160" cy="90" r="28" class="glow"/>
    <circle cx="160" cy="90" r="10"/>
    <path class="soft" d="M82 62c24-10 50-16 78-16s54 6 78 16"/>
    <path class="glow" d="M170 78c1 4 3 6 7 7-4 1-6 3-7 7-1-4-3-6-7-7 4-1 6-3 7-7Z"/>
  `,
  whisper_ear: `
    <path d="M168 32c28 0 46 22 46 52 0 32-18 58-42 64-10 2-18-2-22-10"/>
    <path d="M174 54c16 4 24 18 22 36-2 14-10 26-22 28-8 2-14-4-12-12 2-6 10-8 12-16 2-8-4-16-12-16"/>
    <path class="glow" d="M74 84c18-10 38-10 54 0-16 10-36 10-54 0Z"/>
    <path class="soft" d="M134 78c8-4 16-4 24 0M134 90c10 4 20 4 28 0"/>
  `,
  unbutton_collar: `
    <path d="M96 34l36 52 28-14 28 14 36-52"/>
    <path d="M132 86c-6 22-8 44-4 68M188 86c6 22 8 44 4 68"/>
    <path class="glow" d="M160 72v76"/>
    <circle cx="160" cy="94" r="3" class="glow"/>
    <circle cx="160" cy="118" r="3" class="soft"/>
    <path class="soft" d="M76 58c-16 24-22 56-18 92M244 58c16 24 22 56 18 92"/>
  `,
  neck_kiss_couple: `
    <path d="M132 28c20 4 32 20 32 42 0 14-6 26-14 38-8 12-10 28-8 44"/>
    <path d="M116 96c-22 10-42 26-50 56"/>
    <path d="M236 152c-6-22-18-38-36-46-6-6-6-14-1-19 5-4 4-10 0-15-8-10-4-28 14-36"/>
    <path class="glow" d="M162 84c8-6 18-6 24-1-8 8-16 11-24 8"/>
    <path class="soft" d="M150 62c6-2 12-1 16 3"/>
  `,
  closer_chairs: `
    <path d="M52 134c34-16 74-24 108-18 34-6 74 2 108 18"/>
    <path class="glow" d="M88 124c12-26 30-42 52-40 16 2 24 14 20 34"/>
    <path class="glow" d="M232 124c-12-26-30-42-52-40-16 2-24 14-20 34"/>
    <path class="soft" d="M126 68c2-11 11-18 21-16 9 1 15 10 13 20M194 68c-2-11-11-18-21-16-9 1-15 10-13 20"/>
    <path class="soft" d="M68 144c58-10 126-10 184 0"/>
  `,
  spark_compliment: `
    <path d="M148 36c22 4 36 22 36 46 0 12-5 24-11 33-5 8-6 18-4 28"/>
    <path d="M148 36c-14 2-24 14-26 30-1 8-6 14-11 18 5 3 7 7 5 11-2 4-5 6-2 10 2 3 8 3 12 1"/>
    <path d="M128 110c4 5 13 6 20 3 6-2 10-7 13-13"/>
    <path d="M126 70c7-3 14-3 21 0M131 76c4 2 9 2 13 0"/>
    <path d="M72 146c18-10 35-22 47-34 5-5 11-4 14 1 2 4-2 9-9 14-12 9-25 17-37 25"/>
    <path class="glow" d="M98 54c1 6 5 10 11 11-6 1-10 5-11 11-1-6-5-10-11-11 6-1 10-5 11-11Z"/>
  `,
  daydream_cloud: `
    <path d="M108 136c12-18 22-26 42-26 24 0 38 14 48 28"/>
    <path d="M122 88c6 6 18 6 24 0M172 88c6 6 18 6 24 0"/>
    <path d="M150 105c5 4 13 4 18 0"/>
    <path class="soft" d="M198 68c12-6 18-16 14-24-4-7-16-6-20 2-4 7 4 14 14 12 12-2 24-14 22-28"/>
    <path class="glow" d="M114 48c1 5 4 8 9 9-5 1-8 4-9 9-1-5-4-8-9-9 5-1 8-4 9-9Z"/>
  `,
  hands_touching: `
    <path d="M36 116c26-6 52-18 76-26 14-5 28-4 40 2 4 2 3 7-2 8-13 2-26 0-38 5"/>
    <path d="M116 90c14-10 30-15 44-12 5 1 5 6 0 8-12 4-24 6-36 12"/>
    <path d="M284 74c-26 8-52 20-76 28-14 5-28 4-40-2-4-2-3-7 2-8 13-2 26 0 38-5"/>
    <path d="M204 100c-14 10-30 15-44 12-5-1-5-6 0-8 12-4 24-6 36-12"/>
    <path class="glow" d="M160 72c1 5 4 8 9 9-5 1-8 4-9 9-1-5-4-8-9-9 5-1 8-4 9-9Z"/>
  `,
  slipping_strap: `
    <path d="M132 34c2 18 0 34-10 46-14 14-34 22-40 46-4 14-3 24-1 32"/>
    <path d="M188 34c-2 18 0 34 10 46 14 14 34 22 40 46 4 14 3 24 1 32"/>
    <path class="soft" d="M134 86c14 6 38 6 52 0"/>
    <path d="M126 74c-10 18-16 42-6 66 4 9 11 15 20 18"/>
    <path d="M196 76c14 10 24 24 22 40-2 12-10 20-20 26"/>
    <path class="glow" d="M198 78c18 14 16 34 2 50"/>
  `,
  four_hands_spotlight: `
    <path d="M84 126c16-24 44-36 76-36s60 12 76 36"/>
    <path d="M136 86c0-14 10-24 24-24s24 10 24 24"/>
    <path d="M148 80c3 3 9 3 12 0M162 80c3 3 9 3 12 0"/>
    <path class="glow" d="M46 66c22 6 44 14 62 28M274 66c-22 6-44 14-62 28M160 22c0 16 0 26 0 36"/>
    <path class="soft" d="M98 92c6 4 11 8 16 14M222 92c-6 4-11 8-16 14"/>
  `,
  back_chain: `
    <path d="M62 146c4-34 18-56 42-62 22-5 38 14 42 54"/>
    <path d="M126 146c6-34 22-58 46-62 24-4 40 16 44 58"/>
    <path d="M192 146c6-32 20-54 44-58 20-3 34 14 38 52"/>
    <path class="glow" d="M98 94c14-4 28-4 42 4M164 92c14-4 28-4 42 4"/>
    <path class="soft" d="M104 60c0-11 8-19 18-19s18 8 18 19M170 58c0-11 8-19 18-19s18 8 18 19M232 62c0-10 8-18 17-18s17 8 17 18"/>
  `,
  blind_touch_face: `
    <path d="M158 34c26 0 46 22 46 52 0 34-20 62-46 62s-46-28-46-62c0-30 20-52 46-52Z"/>
    <path d="M130 84c6 6 16 6 22 0M168 84c6 6 16 6 22 0"/>
    <path d="M148 116c6 4 14 4 20 0"/>
    <path class="glow" d="M66 144c22-18 42-34 58-46 5-4 10-2 11 3 1 5-4 11-12 18-14 12-30 22-46 32"/>
    <path class="soft" d="M254 134c-20-14-36-26-50-38"/>
  `,
  first_kiss_embrace: `
    <path d="M74 148c4-18 14-30 28-36 4-8 6-14 2-20-5-5-6-10-1-14 6-4 5-10 1-16-6-12-2-30 16-36"/>
    <path d="M246 148c-4-18-14-30-28-36-4-8-6-14-2-20 5-5 6-10 1-14-6-4-5-10-1-16 6-12 2-30-16-36"/>
    <path d="M120 26c16 4 26 20 26 38 0 10-4 18-2 24 2 4 7 6 4 10-4 4-8 6-6 11 2 4 6 6 4 11-4 8-16 12-26 10"/>
    <path d="M200 26c-16 4-26 20-26 38 0 10 4 18 2 24-2 4-7 6-4 10 4 4 8 6 6 11-2 4-6 6-4 11 4 8 16 12 26 10"/>
    <path class="glow" d="M160 88c1 5 4 8 9 9-5 1-8 4-9 9-1-5-4-8-9-9 5-1 8-4 9-9Z"/>
  `,
  bare_back_sheet: `
    <path d="M138 30c-4 20-16 32-24 52-8 20-4 42 4 62"/>
    <path d="M186 30c4 20 16 32 24 52 8 20 4 42-4 62"/>
    <path class="soft" d="M162 46c-2 24-2 48 0 74"/>
    <path class="glow" d="M68 128c30-16 64-18 96-8 30 9 62 6 88-10"/>
    <path d="M74 146c36-14 78-14 116-4 24 6 48 4 68-6"/>
  `,
  hands_tracing_waist: `
    <path d="M126 32c-6 22-14 40-10 58 4 18 16 28 16 48 0 8-2 14-4 18"/>
    <path d="M194 32c6 22 14 40 10 58-4 18-16 28-16 48 0 8 2 14 4 18"/>
    <path class="glow" d="M70 98c24 2 46 6 64 14 8 4 14 0 12-6-3-7-16-12-30-14"/>
    <path class="glow" d="M250 98c-24 2-46 6-64 14-8 4-14 0-12-6 3-7 16-12 30-14"/>
  `,
  guiding_hand: `
    <path d="M54 128c28-12 58-24 92-26 24-1 46 6 66 16"/>
    <path d="M144 102c22-12 46-18 70-12 6 2 6 8 0 10-18 4-36 6-54 14"/>
    <path class="glow" d="M84 72c26 4 50 12 72 22 14 6 28 10 44 8"/>
    <path class="soft" d="M116 62c22 4 42 12 60 22"/>
  `,
  silk_blindfold: `
    <path d="M158 30c28 0 46 22 46 54 0 34-20 64-46 64s-46-30-46-64c0-32 18-54 46-54Z"/>
    <path class="glow" d="M104 72c36-8 72-8 108 0 4 8 4 18 0 26-36 8-72 8-108 0-4-8-4-18 0-26Z"/>
    <path class="soft" d="M212 86c22 6 38 18 46 34M212 92c18 12 28 28 30 46"/>
    <path d="M144 120c8 5 20 5 28 0M150 124c5 3 11 3 16 0"/>
  `,
  entwined_hands_intimate: `
    <path d="M46 132c36-22 72-44 108-52 14-3 24 4 20 12-4 8-22 14-42 24"/>
    <path d="M274 132c-36-22-72-44-108-52-14-3-24 4-20 12 4 8 22 14 42 24"/>
    <path class="glow" d="M96 42c16 20 34 40 58 54 8 5 18 4 22-4"/>
    <path class="glow" d="M224 42c-16 20-34 40-58 54-8 5-18 4-22-4"/>
    <path class="soft" d="M160 126c-12-10-22-20-30-30M160 126c12-10 22-20 30-30"/>
  `,
  two_couples_bed: `
    <path d="M36 140c80-12 168-12 248 0"/>
    <path d="M68 134c10-30 30-46 52-44 20 2 32 18 34 42"/>
    <path d="M96 134c10-22 24-34 40-34 14 0 24 12 26 32"/>
    <path d="M166 134c10-30 30-46 52-44 20 2 32 18 34 42"/>
    <path d="M194 134c10-22 24-34 40-34 14 0 24 12 26 32"/>
    <path class="glow" d="M160 36c3 8 6 14 0 22-6-8-3-14 0-22ZM160 60v22"/>
  `,
  lips_collarbone: `
    <path d="M74 122c28-14 58-20 86-14 28-6 58 0 86 14"/>
    <path d="M134 42c2 22-4 44-16 60M186 42c-2 22 4 44 16 60"/>
    <path class="glow" d="M138 78c8-6 16-6 22-2 6-4 14-4 22 2-8 8-16 12-22 12s-14-4-22-12Z"/>
    <path class="soft" d="M144 80c10 2 22 2 32 0"/>
  `,
  throne_recline: `
    <path d="M58 134c28-28 62-42 102-36 38 6 70 22 102 36"/>
    <path d="M126 98c12-20 34-26 54-16 14 7 24 20 28 34"/>
    <path class="glow" d="M84 72c18 10 34 18 46 28M236 72c-18 10-34 18-46 28M160 36c0 16 0 28 0 40"/>
    <path class="soft" d="M160 22c1 5 4 8 9 9-5 1-8 4-9 9-1-5-4-8-9-9 5-1 8-4 9-9Z"/>
  `,
  slow_flame: `
    <path class="glow" d="M160 28c14 22 22 40 16 58-5 14-27 14-32 0-6-18 2-36 16-58Z"/>
    <path d="M160 52c6 10 8 20 5 28-2 6-8 6-10 0-3-8-1-18 5-28Z"/>
    <path d="M144 102h32v48h-32Z"/>
    <path class="soft" d="M98 148c10-28 24-44 42-50M222 148c-10-28-24-44-42-50"/>
  `,
  whisper_guide: `
    <path d="M92 148c4-28 18-50 40-56 18-5 34 4 42 20"/>
    <path d="M228 148c-4-28-18-50-40-56-16-4-30 2-38 14"/>
    <path d="M126 68c0-16 12-28 26-28s24 12 24 28"/>
    <path d="M164 68c0-16 12-28 26-28s24 12 24 28"/>
    <path class="glow" d="M148 76c8 4 16 4 24 0"/>
  `,
  embrace_from_behind: `
    <path d="M108 150c6-34 22-64 46-72 22-7 42 8 52 38 6 16 8 26 8 34"/>
    <path d="M138 150c6-26 18-48 38-54 16-5 30 6 38 28"/>
    <path class="glow" d="M146 56c0-14 10-24 22-24s22 10 22 24"/>
    <path d="M122 64c0-13 9-23 21-23 8 0 15 4 19 11"/>
    <path class="glow" d="M122 104c24 8 48 8 72-4"/>
  `,
  spooning_curves: `
    <path d="M52 122c34-34 86-44 134-26 28 10 54 22 82 26"/>
    <path class="glow" d="M68 136c34-30 82-38 126-22 24 9 46 18 70 22"/>
    <path class="soft" d="M88 148c32-24 74-30 112-16 20 7 38 14 58 18"/>
    <path d="M104 72c0-11 9-20 20-20s20 9 20 20M132 64c0-11 9-20 20-20s20 9 20 20"/>
  `,
  night_candle_flow: `
    <path d="M44 136c46-18 92-18 138 0 34 13 68 13 96-4"/>
    <path class="soft" d="M56 150c44-14 88-14 132 2 30 10 60 10 84-2"/>
    <path class="glow" d="M226 42c10 16 14 28 10 40-4 10-16 10-20 0-4-12 0-24 10-40Z"/>
    <path d="M218 90h16v34h-16"/>
    <path d="M114 96c16-14 36-18 54-8 10 6 16 16 16 28"/>
  `,
  fortune_wheel_art: `
    <circle cx="160" cy="90" r="56"/>
    <circle cx="160" cy="90" r="10" class="glow"/>
    <path class="soft" d="M160 34v112M104 90h112M120 50l80 80M200 50l-80 80"/>
    <path class="glow" d="M160 18l5 12h-10Z"/>
  `,
};

export function renderCardArt(artKey) {
  if (!artKey) return '';
  const rawPaths = SVG_PATHS[artKey] || SVG_PATHS.night_candle_flow;
  // Normalize every path/circle to pathLength="1" so ink-draw never clips long strokes
  const paths = rawPaths.replace(/<(path|circle)\b/g, '<$1 pathLength="1"');
  return `
    <figure class="card-art" aria-hidden="true">
      <svg class="card-art-svg" viewBox="0 0 320 176" fill="none" xmlns="http://www.w3.org/2000/svg">
        ${paths}
      </svg>
    </figure>
  `;
}
