/** Celular de Ecuador (`096 264 6958`): lo comparten el registro de vendedores y el de clientes. Sin dependencias. */
export const ECUADOR_MOBILE = /^09\d \d{3} \d{4}$/;

/** Formatea mientras se escribe: solo dígitos, máximo 10, agrupados 3-3-4. */
export function formatEcuadorianMobile(value: string): string {
    if (!value) return '';
    const digits = value.replace(/\D/g, '').slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}
