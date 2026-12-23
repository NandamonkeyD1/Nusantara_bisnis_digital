import { ComputerDesktopIcon, MoonIcon, SunIcon } from '@heroicons/react/24/outline';

import { useThemeMode, type ThemeModePreference } from '../lib/theme-mode';
import SegmentedRadio from './SegmentedRadio';

/**
 * Pilihan mode tampilan Sistem/Terang/Gelap. Di topbar label disembunyikan
 * (ikon saja) agar tidak memakan ruang; label aksesibel tetap terbaca
 * pembaca layar.
 */
export default function ThemeModeToggle({ showLabels = false }: { showLabels?: boolean }) {
    const { preference, setPreference } = useThemeMode();

    return (
        <SegmentedRadio
            label="Mode tampilan"
            value={preference}
            onChange={(value) => setPreference(value as ThemeModePreference)}
            size="md"
            options={[
                {
                    value: 'system',
                    label: 'Sistem',
                    hideLabel: !showLabels,
                    icon: <ComputerDesktopIcon className="h-4 w-4" aria-hidden="true" />,
                },
                {
                    value: 'light',
                    label: 'Terang',
                    hideLabel: !showLabels,
                    icon: <SunIcon className="h-4 w-4" aria-hidden="true" />,
                },
                {
                    value: 'dark',
                    label: 'Gelap',
                    hideLabel: !showLabels,
                    icon: <MoonIcon className="h-4 w-4" aria-hidden="true" />,
                },
            ]}
        />
    );
}
