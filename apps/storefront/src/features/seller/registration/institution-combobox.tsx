'use client';

import {useTranslations} from 'next-intl';
import {filterInstitution} from './institution-search';
import {Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList} from '@/components/ui/combobox';

/**
 * Selector con buscador de las instituciones financieras del marketplace (ECOMM-95). Solo admite un nombre de la lista;
 * escribir filtra por todas las palabras, sin tildes ni mayúsculas.
 */
export function InstitutionCombobox({institutions, value, onChange, onBlur, ...aria}: {
    institutions: string[];
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    /** Los pasa `FormControl`: enlazan la etiqueta y el mensaje de error con el campo. */
    id?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean;
}) {
    const t = useTranslations('SellerRegistration');
    return <Combobox items={institutions} value={value || null} onValueChange={next => onChange(typeof next === 'string' ? next : '')}
                     filter={filterInstitution} limit={60} autoHighlight>
        <ComboboxInput {...aria} className="w-full" placeholder={t('bankNamePlaceholder')} onBlur={onBlur} showClear={Boolean(value)}/>
        <ComboboxContent>
            <ComboboxEmpty>{institutions.length ? t('bankNameEmpty') : t('bankNameUnavailable')}</ComboboxEmpty>
            <ComboboxList>
                {(name: string) => <ComboboxItem key={name} value={name}>{name}</ComboboxItem>}
            </ComboboxList>
        </ComboboxContent>
    </Combobox>;
}
