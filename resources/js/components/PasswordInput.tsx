import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { TextInput } from '@astryxdesign/core/TextInput';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';

type PasswordInputProps = {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    autoComplete?: string;
    hasAutoFocus?: boolean;
    error?: string;
};

/** Password field with a show/hide toggle (Astryx TextInput + eye button). */
export default function PasswordInput({
    label,
    value,
    onChange,
    placeholder,
    autoComplete,
    hasAutoFocus,
    error,
}: PasswordInputProps) {
    const [visible, setVisible] = useState(false);

    return (
        <span className="relative block w-full">
            <TextInput
                label={label}
                type={visible ? 'text' : 'password'}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                autoComplete={autoComplete}
                hasAutoFocus={hasAutoFocus}
                width="100%"
                status={error ? { type: 'error', message: error } : undefined}
            />
            {/* Target sentuh 44px (REG-A11Y-1 F15): tombol sm 28px
                terlalu kecil untuk jempol. */}
            <span className="absolute right-1 top-7">
                <Button
                    label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
                    variant="ghost"
                    size="md"
                    isIconOnly
                    className="min-h-11 min-w-11"
                    icon={<Icon icon={visible ? EyeSlashIcon : EyeIcon} size="sm" />}
                    onClick={() => setVisible((current) => !current)}
                />
            </span>
        </span>
    );
}
