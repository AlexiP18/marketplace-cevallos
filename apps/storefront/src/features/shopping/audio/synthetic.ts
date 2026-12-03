export type FeedbackKind = "click" | "success" | "error" | "cash";

interface ToneSpec {
  frequency: number;
  type: OscillatorType;
  delay: number;
  duration: number;
  peak: number;
}

const PROFILES: Record<FeedbackKind, readonly ToneSpec[]> = {
  click: [{ frequency: 520, type: "sine", delay: 0, duration: 0.032, peak: 0.028 }],
  success: [
    { frequency: 587.33, type: "sine", delay: 0, duration: 0.055, peak: 0.032 },
    { frequency: 880, type: "sine", delay: 0.04, duration: 0.085, peak: 0.032 },
  ],
  error: [
    { frequency: 310, type: "triangle", delay: 0, duration: 0.065, peak: 0.03 },
    { frequency: 230, type: "triangle", delay: 0.055, duration: 0.095, peak: 0.03 },
  ],
  // ECOMM-177: cobro confirmado (PayPal): el golpe de la caja registradora y una campana de dos notas.
  cash: [
    { frequency: 1318.51, type: "triangle", delay: 0, duration: 0.04, peak: 0.03 },
    { frequency: 2093, type: "sine", delay: 0.07, duration: 0.32, peak: 0.034 },
    { frequency: 2637.02, type: "sine", delay: 0.09, duration: 0.42, peak: 0.028 },
  ],
};

/** Corte del filtro pasabajos: la campana del cobro necesita los agudos que el resto de los sonidos suaviza. */
const LOWPASS_HZ: Record<FeedbackKind, number> = { click: 1800, success: 1800, error: 1800, cash: 5200 };

let context: AudioContext | undefined;

export function synthesize(kind: FeedbackKind) {
  try {
    context ??= new AudioContext();
    void context.resume().catch(() => {});
    const start = context.currentTime;

    let destination: AudioNode = context.destination;
    if (typeof context.createBiquadFilter === "function") {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(LOWPASS_HZ[kind], start);
      filter.connect(context.destination);
      destination = filter;
    }

    for (const tone of PROFILES[kind]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const time = start + tone.delay;
      const attack = Math.min(0.006, tone.duration * 0.3);

      oscillator.type = tone.type;
      oscillator.frequency.setValueAtTime(tone.frequency, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(tone.peak, time + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + tone.duration);

      oscillator.connect(gain);
      gain.connect(destination);
      oscillator.start(time);
      oscillator.stop(time + tone.duration);
    }

    if (kind !== "click" && typeof navigator.vibrate === "function") {
      navigator.vibrate(kind === "error" ? [40, 30, 40] : kind === "cash" ? [20, 40, 20] : 25);
    }
  } catch {
    /* Feedback must never block shopping. */
  }
}
