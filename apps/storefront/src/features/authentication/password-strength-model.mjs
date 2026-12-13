/**
 * Fuerza de una contraseña (ECOMM-213, de «Password Strength» de devl.dev). Módulo puro, probado en
 * tests/authentication. Devuelve códigos, no textos: los traduce el componente. Es una ayuda para elegir: la única regla
 * obligatoria es la del servidor (`passwordValidationStrategy`: de 8 a 72 caracteres).
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
/** Intentos por segundo de un ataque con el archivo de contraseñas en la mano: el peor caso, como estimación. */
const GUESSES_PER_SECOND = 1e10;

const COMMON = [
    'contrasena', 'contraseña', 'clave', 'hola', 'teamo', 'ecuador', 'cevallos', 'ambato', 'tungurahua', 'calzarte', 'calzado', 'zapato', 'barcelona', 'emelec', 'quito', 'guayaquil',
    'password', 'qwerty', 'letmein', 'welcome', 'admin', 'iloveyou', 'monkey', 'dragon', 'football', 'futbol', 'baseball', 'sunshine', 'princess', 'princesa', 'estrella',
    'summer', 'winter', 'verano', 'shadow', 'master', 'hello', 'freedom', 'trustno1', 'starwars', 'login', 'secret', 'secreto', 'superman', 'batman', 'michael', 'jordan',
    'computer', 'internet', 'cookie', 'orange', 'banana', 'chelsea', 'liverpool', 'arsenal', 'passwort', 'hallo', 'schalke', 'abc123', '123456', 'passw0rd', 'changeme',
];
const RUNS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'abcdefghijklmnopqrstuvwxyz', '01234567890'];
const LEET = {0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i'};
const UNITS = [[60, 'second'], [60, 'minute'], [24, 'hour'], [30, 'day'], [12, 'month'], [100, 'year']];

/** @param {number} seconds @returns {{unit: string, count: number}} */
export function crackTime(seconds) {
    if (seconds < 1) return {unit: 'instant', count: 0};
    let value = seconds;
    for (const [size, unit] of UNITS) {
        if (value < size) return {unit, count: Math.max(1, Math.round(value))};
        value /= size;
    }
    return value < 1000 ? {unit: 'century', count: Math.max(1, Math.round(value))} : {unit: 'ages', count: 0};
}

function longestRun(text) {
    for (let length = 10; length >= 4; length--) {
        for (const run of RUNS) {
            for (let start = 0; start + length <= run.length; start++) {
                const part = run.slice(start, start + length);
                if (text.includes(part)) return part;
            }
        }
    }
    return '';
}

/**
 * @param {string} password
 * @returns {{score: 0|1|2|3|4, bits: number, fill: number, findings: Array<{kind: 'word'|'year'|'run'|'repeat', value: string}>, advice: 'empty'|'tooShort'|'tooLong'|'common'|'patterns'|'strong'|'case'|'mix'|'longer', crack: {unit: string, count: number}, checks: Array<{id: 'length'|'case'|'mix'|'pattern', met: boolean}>}}
 */
export function analysePassword(password) {
    const lower = /\p{Ll}/u.test(password), upper = /\p{Lu}/u.test(password), digit = /\d/.test(password), symbol = /[^\p{L}\d]/u.test(password);
    const perChar = Math.log2((lower ? 26 : 0) + (upper ? 26 : 0) + (digit ? 10 : 0) + (symbol ? 33 : 0) || 1);
    const text = password.toLowerCase();
    const plain = text.replace(/[013457@$!]/g, char => LEET[char] ?? char);
    const common = COMMON.includes(plain) || COMMON.includes(text);
    const findings = [];
    let bits = password.length * perChar;
    if (!common) {
        let word = COMMON.filter(item => plain.includes(item) || text.includes(item)).sort((a, b) => b.length - a.length)[0] ?? '';
        let run = longestRun(text);
        // Una palabra y una secuencia que se pisan («qwerty») se cuentan una sola vez, la más larga.
        if (word && run) {
            const at = plain.includes(word) ? plain.indexOf(word) : text.indexOf(word), from = text.indexOf(run);
            if (at < from + run.length && from < at + word.length) { if (run.length > word.length) word = ''; else run = ''; }
        }
        const year = password.match(/(19|20)\d{2}/)?.[0] ?? '';
        const repeat = password.match(/(.)\1{2,}/);
        if (word) { bits -= Math.max(0, word.length * perChar - 12); findings.push({kind: 'word', value: word}); }
        if (year) { bits -= Math.max(0, 4 * perChar - 7); findings.push({kind: 'year', value: year}); }
        if (run) { bits -= Math.max(0, run.length * perChar - 5); findings.push({kind: 'run', value: run}); }
        if (repeat) { bits -= (repeat[0].length - 1) * perChar; findings.push({kind: 'repeat', value: repeat[1]}); }
    } else bits = Math.min(bits, 8);
    bits = Math.max(0, bits);
    const short = password.length < PASSWORD_MIN_LENGTH;
    const rated = bits < 28 ? 0 : bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
    // Lo que el servidor rechaza por corto nunca se muestra como aceptable.
    const score = /** @type {0|1|2|3|4} */ (short ? Math.min(rated, 1) : rated);
    const advice = !password ? 'empty'
        : password.length > PASSWORD_MAX_LENGTH ? 'tooLong'
            : common ? 'common'
                : short ? 'tooShort'
                    : findings.length ? 'patterns'
                        : score >= 3 ? 'strong'
                            : !upper || !lower ? 'case' : !digit && !symbol ? 'mix' : 'longer';
    return {
        score, bits, advice, findings,
        fill: password ? Math.min(Math.max(bits / 90, 0.06), 1) : 0,
        crack: crackTime(2 ** bits / 2 / GUESSES_PER_SECOND),
        checks: [
            {id: 'length', met: !short && password.length <= PASSWORD_MAX_LENGTH},
            {id: 'case', met: lower && upper},
            {id: 'mix', met: digit || symbol},
            {id: 'pattern', met: password.length > 0 && !common && findings.length === 0},
        ],
    };
}
