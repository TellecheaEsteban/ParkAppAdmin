// Platform Admin design tokens — ported 1:1 from src/index.css (Figma Make export).
// The source design is dark-only (no light variant was designed for this B2B
// backoffice), so unlike ParkApp there is no theme toggle — just a fixed palette
// exposed the same way (`colors`) for convention consistency with ParkApp.
export const colors = {
  background: '#070C14',
  foreground: '#E2EAF4',
  card: '#0D1525',
  cardForeground: '#E2EAF4',
  primary: '#4F8EF7',
  primaryForeground: '#FFFFFF',
  secondary: '#111D30',
  secondaryForeground: '#A8BBCF',
  muted: '#0F1A2E',
  mutedForeground: '#6B7FA3',
  accent: '#00CCA9',
  accentForeground: '#070C14',
  border: '#1A2740',
  sidebarBg: '#060A12',
  sidebarBorder: '#131F35',
  // Status accents (match src/components/ui.tsx badgeStyles)
  emerald: '#34D399',
  amber: '#FBBF24',
  blue: '#60A5FA',
  red: '#F87171',
  orange: '#FB923C',
  purple: '#C084FC',
  slate: '#94A3B8',
}

/** '#RRGGBB' + 0-100 -> '#RRGGBBAA' (percent opacity as a hex alpha suffix). */
export function alpha(hex: string, percent: number): string {
  const a = Math.round((percent / 100) * 255)
  return hex + a.toString(16).padStart(2, '0').toUpperCase()
}

export const MONO = 'monospace'
