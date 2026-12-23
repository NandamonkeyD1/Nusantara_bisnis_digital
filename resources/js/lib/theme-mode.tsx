import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Theme } from '@astryxdesign/core/theme';

import { defaultThemeSlug, themes } from '../astryx-themes';

export type ThemeModePreference = 'system' | 'light' | 'dark';
export type ResolvedThemeMode = 'light' | 'dark';

type ThemeModeContextValue = {
    preference: ThemeModePreference;
    resolvedMode: ResolvedThemeMode;
    setPreference: (preference: ThemeModePreference) => void;
};

const STORAGE_KEY = 'bnd.theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

const ThemeModeContext = createContext<ThemeModeContextValue | null>(null);

function loadPreference(): ThemeModePreference {
    if (typeof window === 'undefined') {
        return 'system';
    }
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
    } catch {
        return 'system';
    }
}

function systemPrefersDark(): boolean {
    return (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia(DARK_QUERY).matches
    );
}

/**
 * Mode tampilan aplikasi: Sistem mengikuti preferensi perangkat,
 * Terang/Gelap memaksa mode. Pilihan disimpan di localStorage agar
 * konsisten antar halaman dan kunjungan.
 */
export function ThemeModeProvider({ children }: { children: ReactNode }) {
    // Nilai awal harus identik dengan render server (system/terang) agar
    // hidrasi SSR tidak gagal; preferensi tersimpan dibaca setelah mount.
    // Skrip inline di app.html sudah memasang html[data-theme] sebelum cat
    // pertama, jadi tidak ada kedipan terang saat mode gelap aktif.
    const [preference, setPreferenceState] = useState<ThemeModePreference>('system');
    const [systemDark, setSystemDark] = useState<boolean>(false);

    useEffect(() => {
        setPreferenceState(loadPreference());
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
            return;
        }
        const query = window.matchMedia(DARK_QUERY);
        const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
        setSystemDark(query.matches);
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    }, []);

    const setPreference = useCallback((next: ThemeModePreference) => {
        setPreferenceState(next);
        try {
            window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
            // Penyimpanan tidak tersedia; pilihan tetap berlaku sesi ini.
        }
    }, []);

    const resolvedMode: ResolvedThemeMode = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

    // Token Astryx berganti lewat html[data-theme]; tanpa ini latar body
    // (di luar wrapper Theme) tetap terang saat mode gelap aktif.
    useEffect(() => {
        document.documentElement.dataset.theme = resolvedMode;
        document.documentElement.style.colorScheme = resolvedMode;
    }, [resolvedMode]);

    const value = useMemo<ThemeModeContextValue>(
        () => ({ preference, resolvedMode, setPreference }),
        [preference, resolvedMode, setPreference],
    );

    return (
        <ThemeModeContext.Provider value={value}>
            <Theme theme={themes[defaultThemeSlug]} mode={resolvedMode}>
                {children}
            </Theme>
        </ThemeModeContext.Provider>
    );
}

export function useThemeMode(): ThemeModeContextValue {
    const context = useContext(ThemeModeContext);
    if (!context) {
        throw new Error('useThemeMode harus dipakai di dalam ThemeModeProvider');
    }
    return context;
}
