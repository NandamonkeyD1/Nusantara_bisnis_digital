/**
 * Pengganti ringan paket `intl-messageformat` (dipasang lewat alias
 * di vite.config.ts, client + SSR) untuk diet JS.
 *
 * Satu-satunya pemakai paket itu di Astryx adalah i18n/resolve.js:
 * provider kita hanya membawa 14 string override id-ID, sisanya
 * fallback katalog Inggris Astryx. Mesin ICU penuh (parser +
 * skeleton parser FormatJS) jauh lebih besar dari kebutuhan itu.
 *
 * Cakupan format ini disesuaikan dengan yang benar-benar ada di
 * katalog Inggris Astryx + override kita, dan dibuktikan setara
 * dengan intl-messageformat asli untuk SELURUH katalog (uji paritas
 * saat perubahan ini dibuat: semua pesan katalog + override, nilai
 * contoh termasuk plural 0/1/2, select, dan skeleton angka):
 * - {nama} interpolasi sederhana
 * - {nama, number} dan skeleton {nama, number, ::group-off} /
 *   {nama, number, :: .0 group-off}
 * - {nama, plural, =1 {...} one {...} other {...}} termasuk offset
 *   dan tanda # (kategori plural dari Intl.PluralRules)
 * - {nama, select, kunci {...} other {...}} dan selectordinal
 * - {nama, date|time[, short|medium|long|full]} dasar
 * - kutip apostrof ICU ('' dan '{...}')
 *
 * Di luar cakupan itu fungsi ini melempar error yang jelas, bukan
 * menghasilkan string yang salah diam-diam: kalau katalog Astryx
 * kelak memakai sintaks ICU baru, cabut alias-nya di vite.config.ts.
 */

type Values = Record<string, unknown>;

function formatNumber(value: unknown, locale: string, style: string | undefined): string {
    const options: Intl.NumberFormatOptions = {};
    if (style !== undefined) {
        const skeleton = style.trim().replace(/^::/, '').trim();
        for (const token of skeleton.split(/\s+/).filter(Boolean)) {
            if (token === 'group-off') {
                options.useGrouping = false;
            } else if (token === '.0') {
                // Skeleton .0 = tepat satu digit pecahan (dibuktikan uji paritas).
                options.minimumFractionDigits = 1;
                options.maximumFractionDigits = 1;
            } else if (token === 'percent') {
                options.style = 'percent';
            } else {
                throw new Error(
                    `[bnd] skeleton angka ICU "${token}" di luar cakupan stub intl-messageformat; ` +
                        'cabut alias intl-messageformat di vite.config.ts.',
                );
            }
        }
    }
    return new Intl.NumberFormat(locale, options).format(Number(value));
}

function formatMessage(message: string, locale: string, values: Values, pound: number | undefined): string {
    let out = '';
    let i = 0;

    const readUntil = (stops: string): string => {
        const start = i;
        while (i < message.length && !stops.includes(message[i] as string)) {
            i++;
        }
        return message.slice(start, i);
    };
    const skipSpaces = () => {
        while (message[i] === ' ') {
            i++;
        }
    };

    while (i < message.length) {
        const ch = message[i] as string;
        if (ch === "'") {
            const next = message[i + 1];
            if (next === "'") {
                out += "'";
                i += 2;
            } else if (next !== undefined && '{}#|<'.includes(next)) {
                // Literal terkutip sampai apostrof berikutnya ('' = satu ').
                i++;
                while (i < message.length) {
                    if (message[i] === "'") {
                        if (message[i + 1] === "'") {
                            out += "'";
                            i += 2;
                        } else {
                            i++;
                            break;
                        }
                    } else {
                        out += message[i];
                        i++;
                    }
                }
            } else {
                out += "'";
                i++;
            }
        } else if (ch === '#') {
            out += pound === undefined ? '#' : new Intl.NumberFormat(locale).format(pound);
            i++;
        } else if (ch === '{') {
            i++;
            skipSpaces();
            const name = readUntil(',}').trim();
            if (!(name in values)) {
                throw new Error(`[bnd] nilai ICU "${name}" tidak diberikan untuk pesan: ${message}`);
            }
            const value = values[name];
            if (message[i] === '}') {
                i++;
                // Paket asli merender null/undefined sebagai ""
                // (bukan literal "null"/"undefined").
                out += String(value ?? '');
                continue;
            }
            i++; // koma
            skipSpaces();
            const type = readUntil(',}').trim();
            let style: string | undefined;
            if (message[i] === ',') {
                i++;
                if (type === 'plural' || type === 'select' || type === 'selectordinal') {
                    // Baca opsi: [offset:N] (pemilih {subpesan})+
                    skipSpaces();
                    let offset = 0;
                    if (message.startsWith('offset:', i)) {
                        i += 'offset:'.length;
                        offset = Number(readUntil(' '));
                        skipSpaces();
                    }
                    const options = new Map<string, string>();
                    while (i < message.length && message[i] !== '}') {
                        skipSpaces();
                        if (message[i] === '}') {
                            break;
                        }
                        const selector = readUntil(' {').trim();
                        skipSpaces();
                        if (message[i] !== '{') {
                            throw new Error(`[bnd] sintaks ICU tidak dikenal di: ${message}`);
                        }
                        i++;
                        // Subpesan sampai } pasangannya, menghormati kurung bersarang + kutip.
                        const start = i;
                        let depth = 1;
                        while (i < message.length && depth > 0) {
                            const c = message[i] as string;
                            if (c === "'") {
                                i += message[i + 1] === "'" ? 2 : 1;
                                if (
                                    message[i - 1] === "'" &&
                                    message[i] !== undefined &&
                                    '{}#|<'.includes(message[i] as string)
                                ) {
                                    while (i < message.length && message[i] !== "'") {
                                        i++;
                                    }
                                    i++;
                                }
                                continue;
                            }
                            if (c === '{') {
                                depth++;
                            } else if (c === '}') {
                                depth--;
                                if (depth === 0) {
                                    break;
                                }
                            }
                            i++;
                        }
                        options.set(selector, message.slice(start, i));
                        i++; // } penutup subpesan
                        skipSpaces();
                    }
                    i++; // } penutup argumen
                    let chosen: string | undefined;
                    let nextPound = pound;
                    if (type === 'select') {
                        chosen = options.get(String(value)) ?? options.get('other');
                    } else {
                        const n = Number(value);
                        chosen = options.get(`=${n}`);
                        if (chosen === undefined) {
                            const category = new Intl.PluralRules(locale, {
                                type: type === 'selectordinal' ? 'ordinal' : 'cardinal',
                            }).select(n - offset);
                            chosen = options.get(category) ?? options.get('other');
                        }
                        nextPound = n - offset;
                    }
                    if (chosen === undefined) {
                        throw new Error(`[bnd] opsi ICU "${type}" tanpa "other" di: ${message}`);
                    }
                    out += formatMessage(chosen, locale, values, nextPound);
                    continue;
                }
                style = readUntil('}');
            }
            if (message[i] === '}') {
                i++;
            }
            if (type === 'number') {
                out += formatNumber(value, locale, style);
            } else if (type === 'date' || type === 'time') {
                const dateStyle = style?.trim() as 'short' | 'medium' | 'long' | 'full' | undefined;
                out += new Intl.DateTimeFormat(
                    locale,
                    type === 'date' ? { dateStyle: dateStyle ?? 'medium' } : { timeStyle: dateStyle ?? 'medium' },
                ).format(value as Date | number);
            } else {
                throw new Error(
                    `[bnd] tipe ICU "${type}" di luar cakupan stub intl-messageformat; ` +
                        'cabut alias intl-messageformat di vite.config.ts.',
                );
            }
        } else {
            out += ch;
            i++;
        }
    }
    return out;
}

export default class IntlMessageFormat {
    private readonly message: string;
    private readonly locale: string;

    constructor(message: string, locale: string = 'en', ...rest: unknown[]) {
        // Tanda tangan asli: (message, locales, overrideFormats,
        // opts). Stub ini tidak mendukung formats/options —
        // lempar error jelas daripada mengabaikannya diam-diam
        // dan menghasilkan format yang salah.
        if (rest.some((arg) => arg !== undefined)) {
            throw new Error(
                '[bnd] argumen formats/options IntlMessageFormat di luar cakupan stub intl-messageformat; ' +
                    'cabut alias intl-messageformat di vite.config.ts.',
            );
        }
        this.message = message;
        this.locale = locale;
    }

    format(values: Values = {}): string {
        return formatMessage(this.message, this.locale, values, undefined);
    }
}
