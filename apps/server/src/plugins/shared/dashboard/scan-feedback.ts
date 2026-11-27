/**
 * ECOMM-149: sonido y vibración al leer un código. Un tono corto si se validó y dos graves si no correspondía, para que
 * el bodeguero se entere sin mirar la pantalla. Si el navegador no lo permite, no hace nada.
 */
let audio: AudioContext | undefined;

function tone(frequency: number, start: number, length: number) {
    const context = audio!;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.12, context.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(context.currentTime + start);
    oscillator.stop(context.currentTime + start + length);
}

function play(notes: Array<[number, number, number]>) {
    try {
        const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Context) return;
        audio ??= new Context();
        if (audio.state === 'suspended') void audio.resume();
        for (const [frequency, start, length] of notes) tone(frequency, start, length);
    } catch { /* sin audio */ }
}

export function scanOk() {
    play([[880, 0, 0.12]]);
}

export function scanRejected() {
    navigator.vibrate?.([220, 90, 220]);
    play([[220, 0, 0.18], [180, 0.24, 0.26]]);
}
