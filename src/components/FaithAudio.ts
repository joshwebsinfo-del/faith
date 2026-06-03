/**
 * Synthesis Sound Engine for Faith Quiz
 * Generates beautiful sound effects dynamically using browser's AudioContext.
 * Zero external asset dependencies! It always works.
 */

class FaithAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;

  private init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
  }

  toggle(state?: boolean) {
    this.enabled = state !== undefined ? state : !this.enabled;
    return this.enabled;
  }

  isEnabled() {
    return this.enabled;
  }

  playCorrect() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    
    // Play a shiny Major Third arpeggio
    this.playTone(523.25, 'sine', now, 0.15); // C5
    this.playTone(659.25, 'sine', now + 0.1, 0.15); // E5
    this.playTone(783.99, 'sine', now + 0.2, 0.3); // G5
  }

  playIncorrect() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    
    // Play a low, descending dissonant buzz
    this.playTone(220, 'triangle', now, 0.2); // A3
    this.playTone(196, 'triangle', now + 0.15, 0.35); // G3
  }

  playLevelUp() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    
    // Trumpet fanfare chords!
    const notes = [261.63, 329.63, 392.00, 523.25]; // C major chord
    notes.forEach((freq, idx) => {
      this.playTone(freq, 'sawtooth', now + idx * 0.08, 0.4, 0.05);
    });
    
    // Triumph end chord
    setTimeout(() => {
      const nowEnd = this.ctx?.currentTime || 0;
      this.playTone(523.25, 'sine', nowEnd, 0.6, 0.1);
      this.playTone(659.25, 'sine', nowEnd, 0.6, 0.1);
      this.playTone(783.99, 'sine', nowEnd, 0.6, 0.1);
    }, 400);
  }

  playStreak() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    
    // Accelerating upward chirps
    for (let i = 0; i < 4; i++) {
      this.playTone(400 + i * 150, 'sine', now + i * 0.08, 0.08, 0.06);
    }
  }

  playTick() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    // Woodblock-like tick
    this.playTone(1200, 'triangle', this.ctx.currentTime, 0.02, 0.04);
  }

  private playTone(freq: number, type: OscillatorType, startTime: number, duration: number, volume = 0.15) {
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      
      // Smooth fade out to prevent clicking
      gain.gain.setValueAtTime(volume, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(startTime);
      osc.stop(startTime + duration);
    } catch (e) {
      // Audio context state might be blocked, ignore
    }
  }
}

export const faithAudio = new FaithAudioEngine();
