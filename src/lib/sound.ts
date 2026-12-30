import { getState } from "./store";

/** Every sound is synthesised, so there is nothing to download. */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!getState().settings.sound || typeof AudioContext === "undefined") return null;
  ctx ??= new AudioContext();
  // Safari also interrupts it, for a call or when you leave the app.
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
  return ctx;
}

function knock(at: number, pitch: number, volume: number) {
  const a = ctx!;
  const len = Math.floor(a.sampleRate * 0.05);
  const buffer = a.createBuffer(1, len, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = pitch;
  filter.Q.value = 2.5;
  const gain = a.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(a.currentTime + at);
}

function tone(
  at: number,
  freq: number,
  len: number,
  volume: number,
  type: OscillatorType = "sine",
) {
  const a = ctx!;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = a.currentTime + at;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + len);
}

export type Sound =
  "move" | "capture" | "check" | "right" | "wrong" | "win" | "loss" | "draw" | "low" | "chat";

export function play(sound: Sound) {
  try {
    if (!audio()) return;
    if (sound === "move") knock(0, 900, 1.6);
    if (sound === "capture") (knock(0, 1300, 2), knock(0.045, 700, 1.6));
    if (sound === "check") (knock(0, 1000, 1.6), tone(0.02, 660, 0.18, 0.08, "triangle"));
    if (sound === "right") (tone(0, 659, 0.16, 0.09), tone(0.09, 988, 0.28, 0.09));
    if (sound === "wrong") tone(0, 185, 0.26, 0.12, "triangle");
    if (sound === "win") [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.1, f, 0.45, 0.08));
    if (sound === "loss") [392, 330, 262].forEach((f, i) => tone(i * 0.16, f, 0.5, 0.07));
    if (sound === "draw") [440, 440].forEach((f, i) => tone(i * 0.16, f, 0.3, 0.07));
    if (sound === "chat") tone(0, 520, 0.07, 0.035);
    if (sound === "low") tone(0, 880, 0.09, 0.06, "square");
  } catch {
    // Audio is a nicety. Never let it break a move.
  }
}

export function playMove(san: string) {
  if (/[+#]/.test(san)) play("check");
  else play(san.includes("x") ? "capture" : "move");
}

/** Phones only allow sound that began with a tap, and the bot's moves don't. */
export function wakeSound() {
  for (const tap of ["pointerup", "keydown"])
    document.addEventListener(tap, () => void audio(), { passive: true });
}
