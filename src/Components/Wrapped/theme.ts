// Shared look for the Wrapped page and card. The accent follows the player's main time control.

const ACCENTS: Record<string, string> = {
  blitz: '#a855f7',
  bullet: '#f43f5e',
  rapid: '#38bdf8',
  daily: '#4ade80',
};

/** Title color, used only for GMs. */
export const GM_GOLD = '#fbbf24';

export const accentFor = (timeClass: string): string => ACCENTS[timeClass] ?? ACCENTS.blitz;

export const fmt = (value: number): string => value.toLocaleString('en-US');

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const plural = (count: number, word: string): string => `${fmt(count)} ${word}${count === 1 ? '' : 's'}`;

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Mar 3" for an ISO date or YYYY-MM-DD, read in UTC like the stats themselves. */
export const shortDate = (iso: string): string =>
  new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
