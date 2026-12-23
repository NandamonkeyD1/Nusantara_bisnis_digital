/**
 * Stub pengganti `@astryxdesign/core/dist/i18n/useCalendarSystem.js`
 * (dipasang lewat plugin di vite.config.ts, client + SSR).
 *
 * Modul aslinya hanya menormalisasi identifier kalender, tetapi
 * impor statisnya ke utils/calendarSystem.js menarik mesin
 * kalender Temporal + plainDate ke graf provider — jadi ke setiap
 * rute, termasuk publik yang tidak punya input tanggal. Logika
 * resolusinya disalin persis (daftar kalender dikenal, set
 * Gregorian-aligned, probe Temporal untuk kalender lain, fallback
 * gregory + peringatan sekali khusus dev), hanya tanpa impor
 * mesinnya.
 * Komponen tanggal admin tetap mengimpor calendarSystem langsung
 * untuk pemformatannya; yang diganti hanya resolusi identifier.
 * Konfigurasi kita memang gregory (provider tanpa prop calendar,
 * locale id-ID, tidak ada prop calendar di kode aplikasi).
 */
import { use } from 'react';

import { InternationalizationContext } from '../../../node_modules/@astryxdesign/core/dist/i18n/InternationalizationContext.js';

const KNOWN_CALENDARS = new Set([
    'gregory',
    'iso8601',
    'buddhist',
    'roc',
    'japanese',
    'persian',
    'indian',
    'hebrew',
    'chinese',
    'dangi',
    'coptic',
    'ethiopic',
    'ethioaa',
    'islamic-civil',
    'islamic-tbla',
    'islamic-umalqura',
]);

const GREGORIAN_ALIGNED = new Set(['gregory', 'iso8601', 'buddhist', 'roc', 'japanese']);

const warned = new Set<string>();
function warnOnce(key: string, message: string): void {
    // Dev-only, sama seperti utils/devWarning.js aslinya:
    // peringatan adalah pagar untuk pembangun, bukan noise
    // console di produksi.
    if (!import.meta.env.DEV) {
        return;
    }
    if (!warned.has(key)) {
        warned.add(key);
        console.warn(`[astryx] ${message}`);
    }
}

function isCalendarSystemAvailable(calendar: string): boolean {
    if (GREGORIAN_ALIGNED.has(calendar)) {
        return true;
    }
    const temporal = (globalThis as { Temporal?: { PlainDate?: unknown } }).Temporal;
    if (typeof temporal?.PlainDate !== 'function') {
        return false;
    }
    try {
        new (temporal.PlainDate as new (y: number, m: number, d: number, c: string) => unknown)(2000, 1, 1, calendar);
        return true;
    } catch {
        return false;
    }
}

export function resolveCalendarSystem(id: string, source: string): string {
    if (KNOWN_CALENDARS.has(id)) {
        return id;
    }
    warnOnce(
        `calendar-unsupported:${id}`,
        `${source}: The calendar "${id}" is not supported; showing Gregorian dates.`,
    );
    return 'gregory';
}

export function resolveShownCalendar(calendar: string, source: string): string {
    const resolved = resolveCalendarSystem(calendar, source);
    if (isCalendarSystemAvailable(resolved)) {
        return resolved;
    }
    warnOnce(
        `calendar-unavailable:${resolved}`,
        `${source}: The "${resolved}" calendar needs a Temporal that supports it, and this runtime has none; showing Gregorian dates.`,
    );
    return 'gregory';
}

export function useCalendarSystem(calendar: string | undefined, source: string): string {
    const context = use(InternationalizationContext) as { calendar?: string };
    return resolveShownCalendar(calendar ?? context.calendar ?? 'gregory', source);
}
