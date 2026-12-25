import { CUSTOM_AUDIO } from '../data/assetsManifest';

export type SoundEffect =
  | 'shoot'
  | 'melee'
  | 'explode'
  | 'hit'
  | 'enemy_die'
  | 'player_hurt'
  | 'skill'
  | 'pickup'
  | 'chest_open'
  | 'room_clear'
  | 'portal'
  | 'boss_roar'
  | 'buy'
  | 'ui_click'
  | 'achievement';

export type BgmTrack = 'menu' | 'dungeon' | 'boss' | 'none';

const BGM_PATTERNS: Record<
  Exclude<BgmTrack, 'none'>,
  { bpm: number; lead: number[]; bass: number[] }
> = {
  menu: {
    bpm: 108,
    lead: [220, 0, 261.63, 329.63, 392, 0, 329.63, 293.66, 220, 0, 246.94, 293.66, 329.63, 0, 261.63, 196],
    bass: [110, 0, 110, 0, 130.81, 0, 130.81, 0, 98, 0, 98, 0, 110, 0, 82.41, 0]
  },
  dungeon: {
    bpm: 136,
    lead: [329.63, 0, 392, 440, 523.25, 0, 440, 392, 329.63, 293.66, 329.63, 392, 293.66, 0, 246.94, 0],
    bass: [110, 110, 0, 110, 130.81, 130.81, 0, 130.81, 98, 98, 0, 98, 82.41, 82.41, 98, 0]
  },
  boss: {
    bpm: 162,
    lead: [440, 466.16, 440, 392, 440, 523.25, 466.16, 440, 349.23, 392, 440, 392, 329.63, 349.23, 329.63, 293.66],
    bass: [110, 0, 110, 116.54, 110, 0, 98, 110, 87.31, 0, 87.31, 98, 82.41, 82.41, 98, 110]
  }
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private buffers = new Map<SoundEffect, AudioBuffer>();

  private muted = false;
  private volume = 0.7;
  private initialized = false;
  private unlocked = false;

  private currentTrack: BgmTrack = 'none';
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  constructor(initialVolume = 0.7, initialMuted = false) {
    this.volume = Math.max(0, Math.min(1, initialVolume));
    this.muted = initialMuted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.28;
      this.sfxGain.gain.value = 0.9;
      this.bgmGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.syncGain();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;

    if (!this.initialized) {
      this.initialized = true;
      this.tryPreloadFiles();
    }
    if (this.currentTrack !== 'none' && this.bgmTimer === null) {
      this.startBgmLoop();
    }
  }

  private syncGain(): void {
    if (!this.masterGain || !this.ctx) return;
    const target = this.muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  private tryPreloadFiles(): void {
    for (const raw of CUSTOM_AUDIO) {
      const name = raw as SoundEffect;
      void fetch(`/assets/audio/${name}.wav`)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((arr) => (arr && this.ctx ? this.ctx.decodeAudioData(arr) : null))
        .then((buf) => {
          if (buf) this.buffers.set(name, buf);
        })
        .catch(() => {
          // Fall back to Web Audio synth
        });
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.volume > 0 && this.muted) {
      this.muted = false;
    }
    this.syncGain();
  }

  public getVolume(): number {
    return this.volume;
  }

  public setBgm(track: BgmTrack): void {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.bgmStep = 0;
    this.stopBgmLoop();
    if (track !== 'none' && this.unlocked) {
      this.startBgmLoop();
    }
  }

  private startBgmLoop(): void {
    this.stopBgmLoop();
    if (this.currentTrack === 'none') return;
    const cfg = BGM_PATTERNS[this.currentTrack];
    const stepMs = Math.round((60 / cfg.bpm / 2) * 1000);
    this.bgmTimer = window.setInterval(() => {
      this.tickBgm();
    }, stepMs);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private tickBgm(): void {
    if (
      this.muted ||
      this.volume <= 0.001 ||
      this.currentTrack === 'none' ||
      !this.ctx ||
      !this.bgmGain ||
      this.ctx.state !== 'running'
    ) {
      return;
    }
    const cfg = BGM_PATTERNS[this.currentTrack];
    const idx = this.bgmStep % cfg.lead.length;
    this.bgmStep++;

    const now = this.ctx.currentTime;
    const stepSec = 60 / cfg.bpm / 2;

    const leadFreq = cfg.lead[idx];
    if (leadFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.currentTrack === 'boss' ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(leadFreq, now);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 0.85);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + stepSec * 0.9);
    }

    const bassFreq = cfg.bass[idx];
    if (bassFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassFreq, now);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 0.9);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + stepSec * 0.95);
    }
  }

  public destroy(): void {
    this.stopBgmLoop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  public play(sfx: SoundEffect): void {
    if (this.muted || this.volume <= 0.001) return;
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;

    const custom = this.buffers.get(sfx);
    if (custom) {
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      gain.gain.value = 0.25;
      src.buffer = custom;
      src.connect(gain);
      gain.connect(this.sfxGain);
      src.start();
      return;
    }

    this.playSynth(sfx, this.ctx, this.sfxGain);
  }

  private playSynth(sfx: SoundEffect, ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(dest);

    switch (sfx) {
      case 'shoot': {
        osc.type = 'square';
        osc.frequency.setValueAtTime(520 + Math.random() * 80, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.065);
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.075);
        break;
      }
      case 'melee': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }
      case 'explode': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(32, now + 0.28);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }
      case 'hit': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.05);
        gain.gain.setValueAtTime(0.085, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.start(now);
        osc.stop(now + 0.06);
        break;
      }
      case 'enemy_die': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.15);
        gain.gain.setValueAtTime(0.095, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
        break;
      }
      case 'player_hurt': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(175, now);
        osc.frequency.exponentialRampToValueAtTime(70, now + 0.18);
        gain.gain.setValueAtTime(0.13, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.start(now);
        osc.stop(now + 0.2);
        break;
      }
      case 'skill': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(330, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.14);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
        break;
      }
      case 'pickup': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(960, now + 0.08);
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.095);
        break;
      }
      case 'chest_open': {
        osc.type = 'square';
        osc.frequency.setValueAtTime(392, now);
        osc.frequency.setValueAtTime(523.25, now + 0.07);
        osc.frequency.setValueAtTime(783.99, now + 0.14);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.29);
        break;
      }
      case 'room_clear': {
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(554.37, now + 0.09);
        osc.frequency.setValueAtTime(659.25, now + 0.18);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now);
        osc.stop(now + 0.35);
        break;
      }
      case 'portal': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.37);
        osc.start(now);
        osc.stop(now + 0.38);
        break;
      }
      case 'boss_roar': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.42);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        osc.start(now);
        osc.stop(now + 0.45);
        break;
      }
      case 'buy': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(783.99, now + 0.06);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
        break;
      }
      case 'achievement': {
        osc.type = 'square';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        osc.frequency.setValueAtTime(1046.5, now + 0.24);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        osc.start(now);
        osc.stop(now + 0.46);
        break;
      }
      case 'ui_click': {
        osc.type = 'square';
        osc.frequency.setValueAtTime(600, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.start(now);
        osc.stop(now + 0.045);
        break;
      }
    }
  }
}
