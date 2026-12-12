let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
    return sharedAudioCtx;
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    sharedAudioCtx = new AudioCtx();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockNotificationAudio(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {
      // ignore resume failure outside user gesture
    });
  }
  return ctx.state === 'running';
}

function scheduleBellChime(
  ctx: AudioContext,
  startTime: number,
  fundamentalHz: number,
  durationSec: number,
  peakGain: number
) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, startTime);
  master.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
  master.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
  master.connect(ctx.destination);

  const partials: Array<{ ratio: number; weight: number; tailScale: number }> = [
    { ratio: 1, weight: 1, tailScale: 1 },
    { ratio: 2, weight: 0.28, tailScale: 0.65 },
    { ratio: 3, weight: 0.1, tailScale: 0.4 },
  ];

  for (const part of partials) {
    const osc = ctx.createOscillator();
    const partGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fundamentalHz * part.ratio, startTime);

    partGain.gain.setValueAtTime(part.weight, startTime);
    partGain.gain.exponentialRampToValueAtTime(
      0.001,
      startTime + Math.max(0.08, durationSec * part.tailScale)
    );

    osc.connect(partGain);
    partGain.connect(master);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.03);
  }
}

export async function playReminderDing(kind: 'pre' | 'final'): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime + 0.01;
    if (kind === 'pre') {
      // Crisp single bell "ding" for the 5-minute heads-up
      scheduleBellChime(ctx, now, 987.77, 0.6, 0.22); // B5
    } else {
      // Bright two-note "ding-ding" for the exact-time final release reminder
      scheduleBellChime(ctx, now, 987.77, 0.45, 0.22); // B5
      scheduleBellChime(ctx, now + 0.14, 1318.51, 0.75, 0.26); // E6
    }
  } catch {
    // ignore Web Audio playback errors if blocked by browser policy
  }
}

function scheduleSparkleTone(
  ctx: AudioContext,
  startTime: number,
  freqHz: number,
  durationSec: number,
  peakGain: number
) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
  gain.connect(ctx.destination);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqHz, startTime);
  osc.connect(gain);
  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.02);

  // Subtle warm overtone for crystalline shimmer
  const shimmerGain = ctx.createGain();
  shimmerGain.gain.setValueAtTime(0.0001, startTime);
  shimmerGain.gain.linearRampToValueAtTime(peakGain * 0.22, startTime + 0.006);
  shimmerGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.6);
  shimmerGain.connect(ctx.destination);

  const shimmerOsc = ctx.createOscillator();
  shimmerOsc.type = 'triangle';
  shimmerOsc.frequency.setValueAtTime(freqHz * 2, startTime);
  shimmerOsc.connect(shimmerGain);
  shimmerOsc.start(startTime);
  shimmerOsc.stop(startTime + durationSec + 0.02);
}

function scheduleHypeNotes(ctx: AudioContext, hyped: boolean) {
  const now = ctx.currentTime + 0.005;

  if (hyped) {
    // Crisp upward bubble-pop transient
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(340, now);
    popOsc.frequency.exponentialRampToValueAtTime(760, now + 0.055);
    popGain.gain.setValueAtTime(0.0001, now);
    popGain.gain.linearRampToValueAtTime(0.14, now + 0.006);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    popOsc.connect(popGain);
    popGain.connect(ctx.destination);
    popOsc.start(now);
    popOsc.stop(now + 0.08);

    // Bright two-note uplifting chime (G5 -> D6)
    scheduleSparkleTone(ctx, now + 0.025, 783.99, 0.17, 0.11);
    scheduleSparkleTone(ctx, now + 0.075, 1174.66, 0.26, 0.13);
  } else {
    // Soft downward tap when removing hype
    const tapOsc = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tapOsc.type = 'sine';
    tapOsc.frequency.setValueAtTime(440, now);
    tapOsc.frequency.exponentialRampToValueAtTime(250, now + 0.065);
    tapGain.gain.setValueAtTime(0.0001, now);
    tapGain.gain.linearRampToValueAtTime(0.085, now + 0.006);
    tapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    tapOsc.connect(tapGain);
    tapGain.connect(ctx.destination);
    tapOsc.start(now);
    tapOsc.stop(now + 0.09);
  }
}

export function playHypeSound(hyped: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'running') {
      scheduleHypeNotes(ctx, hyped);
    } else if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') {
            scheduleHypeNotes(ctx, hyped);
          }
        })
        .catch(() => {
          // ignore Web Audio resume failure
        });
    }
  } catch {
    // ignore Web Audio playback errors if blocked by browser policy
  }
}
