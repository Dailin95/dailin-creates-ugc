/** Cambia la velocidad de un pedazo de audio sin cambiar el tono (WSOLA). Todo en el dispositivo. */
export function stretch(ctx: BaseAudioContext, src: AudioBuffer, from: number, outSecs: number, speed: number): AudioBuffer {
  const sr = src.sampleRate;
  const n = Math.max(1, Math.ceil(outSecs * sr));
  const out = ctx.createBuffer(src.numberOfChannels, n, sr);
  const win = Math.round(sr * 0.04);
  const hop = win >> 1;
  const seek = Math.round(sr * 0.012);
  const at0 = Math.round(from * sr);
  const ins = Array.from({ length: src.numberOfChannels }, (_, c) => src.getChannelData(c));
  const outs = ins.map((_, c) => out.getChannelData(c));
  const fade = new Float32Array(win);
  for (let i = 0; i < win; i++) fade[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win);
  const ref = ins[0];
  let prev = at0;
  for (let o = 0, k = 0; o < n; o += hop, k++) {
    let pos = at0 + Math.round(o * speed);
    if (k) {
      // Busca el punto que mejor continúa la onda anterior: así no suena entrecortado.
      const want = prev + hop;
      let best = -Infinity;
      let off = 0;
      for (let d = -seek; d <= seek; d += 4) {
        let s = 0;
        for (let i = 0; i < hop; i += 8) s += (ref[want + i] ?? 0) * (ref[pos + d + i] ?? 0);
        if (s > best) {
          best = s;
          off = d;
        }
      }
      pos = Math.max(0, pos + off);
    }
    for (let c = 0; c < ins.length; c++)
      for (let i = 0; i < win && o + i < n; i++) outs[c][o + i] += (ins[c][pos + i] ?? 0) * (k === 0 && i < hop ? 1 : fade[i]);
    prev = pos;
  }
  return out;
}
