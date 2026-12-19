import { useState } from 'react';
import { getVolume, setVolume, playTones } from './synth';

export function Volume() {
  const [level, set] = useState(getVolume);
  function change(value:number) {
    setVolume(value);
    set(value);
    playTones([[0,523,659,.08,'triangle']]);
  }
  return <label className="volume">
    Sonido
    <input type="range" aria-label="Volumen del juego" min="0" max="100" step="5"
      value={level} onChange={e => change(e.target.valueAsNumber)} />
    <span>{level ? level+'%' : 'Silencio'}</span>
  </label>;
}
