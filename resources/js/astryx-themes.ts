/**
 * Theme wiring — NovaDex brand theme (dark arsa + gold) built from
 * resources/js/themes/novadexTheme.ts via `astryx theme build`.
 */

import { novadexTheme } from './themes/novadex';
// Layer order first: the theme stylesheet must never be the first sheet
// to name a cascade layer, or Tailwind preflight outranks Astryx styles.
import '../css/layers.css';
import './themes/novadex.css';

export const themes = {
    novadex: novadexTheme,
} as const;
export type ThemeSlug = keyof typeof themes;

export const defaultThemeSlug: keyof typeof themes = 'novadex';
