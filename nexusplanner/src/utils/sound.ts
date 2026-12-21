/**
 * Gentle, zero-dependency Web Audio API sound cues for Focus Mode (Pomodoro).
 * Never requires external audio files and degrades silently if blocked.
 */
export function playFocusCompleteChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Soft warm harmonic triad: C5 (523.25Hz), E5 (659.25Hz), G5 (783.99Hz)
    const notes = [
      { freq: 523.25, delay: 0, duration: 0.9, peak: 0.12 },
      { freq: 659.25, delay: 0.16, duration: 1.0, peak: 0.1 },
      { freq: 783.99, delay: 0.34, duration: 1.35, peak: 0.11 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.delay);

      gain.gain.setValueAtTime(0.0001, now + note.delay);
      gain.gain.linearRampToValueAtTime(note.peak, now + note.delay + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.duration + 0.05);
    }

    // Release AudioContext cleanly after chime completes
    window.setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, 2200);
  } catch {
    // Ignore autoplay / audio context restrictions gracefully
  }
}
