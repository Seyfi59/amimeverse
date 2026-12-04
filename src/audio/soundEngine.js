class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmInterval = null;
    this.step = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopMusic();
    return this.muted;
  }

  playTone(freq, type = 'sine', duration = 0.15, vol = 0.12, slideTo = null) {
    if (this.muted) return;
    this.init();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playLaser() { this.playTone(920, 'sawtooth', 0.14, 0.1, 180); }
  playJump()  { this.playTone(260, 'square', 0.16, 0.08, 620); }
  playHit(combo = 1) { this.playTone(320 + combo * 35, 'triangle', 0.12, 0.12, 140); }
  playCoin()  {
    this.playTone(987, 'sine', 0.08, 0.1);
    setTimeout(() => this.playTone(1318, 'sine', 0.16, 0.1), 70);
  }
  playExplosion() {
    this.playTone(140, 'sawtooth', 0.35, 0.16, 35);
    this.playTone(90, 'square', 0.3, 0.14, 28);
  }
  playWin() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.playTone(f, 'triangle', 0.2, 0.12), i * 110));
  }

  startMusic(eraId) {
    this.stopMusic();
    if (this.muted) return;
    this.init();

    const scales = {
      ancient:    [293.66, 329.63, 392.00, 440.00, 523.25, 440.00, 392.00, 329.63], // Mistik Pentatonik
      modern:     [146.83, 146.83, 220.00, 196.00, 146.83, 261.63, 220.00, 196.00], // Elektronik Bas
      postmodern: [220.00, 261.63, 329.63, 440.00, 392.00, 329.63, 261.63, 196.00]  // Synthwave Arpej
    };
    const notes = scales[eraId] || scales.ancient;
    const wave = eraId === 'ancient' ? 'sine' : (eraId === 'modern' ? 'triangle' : 'sawtooth');
    const tempo = eraId === 'ancient' ? 360 : 240;

    this.step = 0;
    this.bgmInterval = setInterval(() => {
      if (this.muted) return;
      const note = notes[this.step % notes.length];
      this.playTone(note, wave, 0.18, 0.035);
      this.step++;
    }, tempo);
  }

  stopMusic() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}

export const sound = new SoundEngine();
