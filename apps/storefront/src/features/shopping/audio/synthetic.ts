let context: AudioContext | undefined;
export function synthesize(kind: "click" | "success" | "error") {
  try {
    context ??= new AudioContext();
    void context.resume().catch(() => {});
    const start = context.currentTime;
    const tones =
      kind === "success" ? [880, 1174] : [kind === "error" ? 240 : 600];
    tones.forEach((frequency, i) => {
      const oscillator = context!.createOscillator(),
        gain = context!.createGain();
      const time = start + i * 0.035,
        duration = kind === "error" ? 0.09 : kind === "click" ? 0.025 : 0.035;
      oscillator.type = kind === "error" ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(frequency, time);
      gain.gain.setValueAtTime(0.04, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      oscillator.connect(gain);
      gain.connect(context!.destination);
      oscillator.start(time);
      oscillator.stop(time + duration);
    });
    if (kind !== "click" && typeof navigator.vibrate === "function")
      navigator.vibrate(kind === "error" ? [40, 30, 40] : 25);
  } catch {
    /* Feedback must never block shopping. */
  }
}
