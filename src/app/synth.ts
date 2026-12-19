const key = 'nucleo.volumen';
let audio: AudioContext | undefined;
let bus: GainNode | undefined;
function restore() {
  try {
    const saved = Number(localStorage.getItem(key) ?? 55);
    if (Number.isFinite(saved) && saved >= 0 && saved <= 100) return saved;
  } catch { /* Almacenamiento privado */ }
  return 55;
}
let volume = restore();
export function getVolume() { return volume; }
export function setVolume(value:number) {
  volume = Math.min(100, Math.max(0,value));
  if (bus) bus.gain.value = volume / 100;
  try { localStorage.setItem(key, String(volume)); } catch { /* Solo durante esta sesión */ }
}

export type Tone = [at:number, start:number, end:number, duration:number, wave?:OscillatorType|'noise', peak?:number];
function source(ctx:AudioContext, wave:Tone[4], hz:number, end:number, t:number, length:number) {
  if (wave === 'noise') {
    const node = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 1;
    for(let i=0;i<samples.length;i++) {
      if (i % 6 === 0) seed = (seed * 16807) % 2147483647;
      samples[i] = seed / 1073741824 - 1;
    }
    node.buffer = buffer;
    return node;
  }
  const node = ctx.createOscillator();
  node.type = wave ?? 'square';
  node.frequency.setValueAtTime(hz,t);
  node.frequency.exponentialRampToValueAtTime(end,t+length);
  return node;
}

export function playTones(tones:Tone[], speed=1) {
  if (!volume || !tones.length || !globalThis.AudioContext) return;
  try {
    if (!audio || audio.state === 'closed') {
      audio = new AudioContext();
      bus = audio.createGain();
      bus.gain.value = volume / 100;
      bus.connect(audio.destination);
    }
    if (audio.state !== 'running') void audio.resume().catch(() => {});
    const start = audio.currentTime;
    for (const [at,hz,end,duration,wave,peak=.055] of tones) {
      const t = start + at * speed;
      const length = duration * speed;
      const voice = source(audio,wave,hz,end,t,length);
      const env = audio.createGain();
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(peak,t+.004);
      env.gain.exponentialRampToValueAtTime(.0001,t+length);
      voice.connect(env);
      env.connect(bus!);
      voice.onended = () => { voice.disconnect(); env.disconnect(); };
      voice.start(t);
      voice.stop(t+length+.005);
    }
  } catch { /* La partida sigue disponible sin salida de audio. */ }
}
