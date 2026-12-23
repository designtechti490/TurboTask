/* eslint-disable react-refresh/only-export-components */
let pomodoroAudioContext: AudioContext | null = null;

function getPomodoroAudioContext() {
  if (!pomodoroAudioContext) {
    pomodoroAudioContext = new AudioContext();
  }
  if (pomodoroAudioContext.state === "suspended") {
    void pomodoroAudioContext.resume();
  }
  return pomodoroAudioContext;
}

export function playPomodoroTick() {
  try {
    const context = getPomodoroAudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;

    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(1150, now);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.025);
  } catch {
    // O timer continua funcionando caso o navegador bloqueie o áudio.
  }
}

export function primePomodoroAudio() {
  getPomodoroAudioContext();
}

export function playPomodoroAlarm() {
  try {
    const context = getPomodoroAudioContext();
    const now = context.currentTime;

    [0, 0.22, 0.44].forEach((delay, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + delay;

      oscillator.type = "sawtooth";
      oscillator.frequency.setValueAtTime(index % 2 === 0 ? 880 : 660, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.17);
    });
  } catch {
    // O timer continua funcionando caso o navegador bloqueie o áudio.
  }
}

interface TomatoPomodoroProps {
  /** Tempo restante em segundos */
  secondsLeft: number;
  /** Duração total do ciclo atual (ex.: 25 * 60 = 1500) */
  totalSeconds: number;
  /** Modo atual para destacar o estado visual */
  mode: "focus" | "break";
  /** Quantidade de pausas concluídas ou ativas (0 a 5) */
  breakLeavesCount: number;
  /** Separa levemente as 4 metades/fatias quando em foco */
  splitSlices?: boolean;
  /** Quantidade de fatias consumidas em ciclos de 25 minutos concluídos */
  completedCycles?: number;
}

const QUARTER_OFFSETS = [
  { tx: -4.5, ty: -3.5 }, // superior esquerdo
  { tx: 4.5, ty: -3.5 }, // superior direito
  { tx: 4.5, ty: 4.5 }, // inferior direito
  { tx: -4.5, ty: 4.5 }, // inferior esquerdo
] as const;

// 5 sépalas em ângulos radiais saindo do cálice
const SEPALS = [-72, -36, 0, 36, 72] as const;

export function TomatoPomodoro({
  secondsLeft,
  totalSeconds,
  mode,
  breakLeavesCount,
  splitSlices = true,
  completedCycles = 0,
}: TomatoPomodoroProps) {
  const clampedTotal = Math.max(totalSeconds, 1);
  const focusSecondsElapsed = Math.min(
    Math.max(clampedTotal - secondsLeft, 0),
    clampedTotal,
  );
  const activeCycleProgress =
    mode === "focus" ? focusSecondsElapsed / clampedTotal : 0;

  const quarterRemaining = (index: number) => {
    if (index < completedCycles) return 0;
    if (index > completedCycles) return 1;

    return mode === "focus" ? 1 - activeCycleProgress : 1;
  };

  return (
    <div className="relative flex flex-col items-center gap-2">
      <svg
        viewBox="-95 -100 190 195"
        className="h-48 w-48 overflow-visible drop-shadow-[0_14px_24px_rgba(0,0,0,0.45)]"
        role="img"
        aria-label="Tomate realista em 4 fatias com 5 folhas de pausa"
      >
        <defs>
          {/* Gradiente de volume da casca */}
          <radialGradient id="tomatoSkinGrad" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ff6b5b" />
            <stop offset="55%" stopColor="#e11d2a" />
            <stop offset="100%" stopColor="#7f0d16" />
          </radialGradient>

          {/* Polpa interna quando a fatia é consumida */}
          <radialGradient id="tomatoPulpGrad" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#fb7185" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#4c0519" stopOpacity="0.85" />
          </radialGradient>

          {/* Brilho úmido da casca */}
          <linearGradient id="tomatoGloss" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Cabinho (caule) no topo */}
        <path
          d="M -3 -54 C -4 -66, -1 -74, 3 -77 C 6 -73, 5 -64, 4 -54 Z"
          fill="#3f6212"
        />

        {/* 5 folhinhas verdes (cálice / pausas) */}
        <g>
          {SEPALS.map((angle, idx) => {
            const isLit = idx < breakLeavesCount;
            const isCurrentBreak =
              mode === "break" && idx === Math.max(breakLeavesCount - 1, 0);

            return (
              <g
                key={angle}
                transform={`translate(0, -52) rotate(${angle}) scale(${isLit ? 1.08 : 0.9})`}
                className="transition-all duration-500 ease-out"
              >
                {/* Folha orgânica alongada com nervura central */}
                <path
                  d="M 0 0 C -8 -10, -11 -24, 0 -38 C 11 -24, 8 -10, 0 0 Z"
                  fill={isLit ? "#22c55e" : "#166534"}
                  stroke="#052e16"
                  strokeWidth="1.2"
                  opacity={isLit ? 1 : 0.55}
                  className={isCurrentBreak ? "animate-pulse" : ""}
                />
                <path
                  d="M 0 -4 L 0 -30"
                  stroke={isLit ? "#bbf7d0" : "#4ade80"}
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  opacity={isLit ? 0.8 : 0.3}
                />
              </g>
            );
          })}
        </g>

        {/* 4 fatias orgânicas do tomate (25 min) */}
        <g>
          {QUARTER_OFFSETS.map((offset, idx) => {
            const remaining = mode === "focus" ? quarterRemaining(idx) : 1;
            const isActiveSlice =
              mode === "focus" && remaining > 0 && remaining < 1;
            const tx = splitSlices ? offset.tx : 0;
            const ty = splitSlices ? offset.ty : 0;

            return (
              <g
                key={idx}
                transform={`translate(${tx}, ${ty})`}
                className="transition-transform duration-500 ease-out"
              >
                {/* Base interna (aparece conforme a fatia vai esvaziando) */}
                <path
                  d={getOrganicQuarterPath(idx)}
                  fill="url(#tomatoPulpGrad)"
                  stroke="#991b1b"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />

                {/* Casca/carne ativa */}
                <g
                  style={{
                    transform: `scale(${0.82 + remaining * 0.18})`,
                    transformOrigin: "0px 0px",
                    opacity: 0.25 + remaining * 0.75,
                  }}
                  className="transition-all duration-500 ease-out"
                >
                  <path
                    d={getOrganicQuarterPath(idx)}
                    fill={isActiveSlice ? "#f97316" : "url(#tomatoSkinGrad)"}
                    stroke="#7f1d1d"
                    strokeWidth="1.2"
                  />

                  {/* Câmara de sementes em formato de gota */}
                  <SeedChamber quadrant={idx} visible={remaining > 0.12} />

                  {/* Brilho curvo apenas nos quadrantes superiores */}
                  {(idx === 0 || idx === 1) && (
                    <ellipse
                      cx={idx === 0 ? -24 : 22}
                      cy={-26}
                      rx={idx === 0 ? 11 : 7}
                      ry={5.5}
                      transform={`rotate(${idx === 0 ? -28 : 24} ${idx === 0 ? -24 : 22} -26)`}
                      fill="url(#tomatoGloss)"
                      opacity={0.75}
                    />
                  )}
                </g>
              </g>
            );
          })}
        </g>
      </svg>

      <span className="text-xs font-medium text-slate-400">
        {mode === "focus"
          ? `Foco: ${completedCycles}/4 ciclos concluídos`
          : `Pausas: ${breakLeavesCount}/5`}
      </span>
    </div>
  );
}

/** Contornos orgânicos de cada quarto com ombros levemente achatados */
function getOrganicQuarterPath(index: number): string {
  switch (index) {
    case 0: // superior esquerdo
      return "M 0 0 L 0 -54 C -24 -58, -56 -46, -62 -16 C -65 -4, -60 0, -54 0 Z";
    case 1: // superior direito
      return "M 0 0 L 54 0 C 60 0, 65 -4, 62 -16 C 56 -46, 24 -58, 0 -54 Z";
    case 2: // inferior direito
      return "M 0 0 L 62 0 C 64 34, 40 62, 0 64 Z";
    default: // inferior esquerdo
      return "M 0 0 L 0 64 C -40 62, -64 34, -62 0 Z";
  }
}

function SeedChamber({
  quadrant,
  visible,
}: {
  quadrant: number;
  visible: boolean;
}) {
  if (!visible) return null;

  const coords = [
    { cx: -28, cy: -22, rot: -35 },
    { cx: 28, cy: -22, rot: 35 },
    { cx: 26, cy: 24, rot: 135 },
    { cx: -26, cy: 24, rot: -135 },
  ][quadrant];

  return (
    <g
      transform={`translate(${coords.cx}, ${coords.cy}) rotate(${coords.rot})`}
      opacity={0.85}
    >
      <ellipse cx="0" cy="0" rx="11" ry="6.5" fill="#fecdd3" opacity="0.35" />
      <ellipse cx="-3" cy="0" rx="3.2" ry="1.6" fill="#fef08a" />
      <ellipse cx="3.5" cy="1.2" rx="3" ry="1.5" fill="#fef08a" />
    </g>
  );
}
