import { useId, type ReactNode } from 'react'
import type { PlanetName } from './progress'

/** Couleurs claire (reflet) et foncée (ombre) de chaque planète, comme dans les maquettes. */
const COLORS: Record<PlanetName, [string, string]> = {
  Cérès: ['#c9c4bd', '#6f6a64'],
  Pluton: ['#f0d9c0', '#9a7558'],
  Lune: ['#f2f2f2', '#8d8d8d'],
  Mercure: ['#cfc2b2', '#7a6a5a'],
  Mars: ['#ff9a5c', '#a3361a'],
  Vénus: ['#fff1c4', '#c79a3e'],
  Terre: ['#7cc6ff', '#1d4f9c'],
  Neptune: ['#6f8dff', '#1f2f99'],
  Uranus: ['#c8f6f8', '#4fb3c4'],
  Saturne: ['#f5e2b0', '#b08a4a'],
  Jupiter: ['#f3d7b0', '#a8683d'],
  Soleil: ['#fff7b0', '#ff8a00'],
}
const CRATERS: [number, number, number][] = [[-0.3, -0.2, 0.18], [0.25, 0.15, 0.13], [-0.05, 0.45, 0.1]]
const BANDS: [number, number][] = [[-0.55, 0.12], [-0.2, 0.16], [0.2, 0.12], [0.5, 0.1]]

/** Dessin d'un échelon (SVG fait main, sans image externe). `size` : diamètre en pixels. */
export function Planet({ name, size, dim = false }: { name: PlanetName; size: number; dim?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const [light, dark] = COLORS[name]
  const r = size / 2
  const width = name === 'Saturne' ? size * 1.75 : size
  const cx = width / 2
  const fill = `url(#g${id})`
  const body = <circle cx={cx} cy={r} r={r} fill={fill} />
  const gradient = (
    <radialGradient id={`g${id}`} cx="35%" cy="32%" r="75%">
      <stop offset="0" stopColor={light} />
      <stop offset="1" stopColor={dark} />
    </radialGradient>
  )
  const svg = (viewBox: string, defs: ReactNode, children: ReactNode, w = width) => (
    <svg className="planet" data-planet={name} width={w} height={size} viewBox={viewBox} opacity={dim ? 0.35 : undefined} aria-hidden="true" focusable="false">
      <defs>
        {gradient}
        {defs}
      </defs>
      {children}
    </svg>
  )

  if (name === 'Saturne') {
    const stroke = Math.max(2, size * 0.07)
    const ry = r * 0.32
    return svg(
      `0 0 ${width} ${size}`,
      <clipPath id={`t${id}`}>
        <rect x="0" y="0" width={width} height={r} />
      </clipPath>,
      <>
        <g clipPath={`url(#t${id})`}>
          <ellipse cx={cx} cy={r} rx={width / 2 - 1} ry={ry} fill="none" stroke="#e8d3a0" strokeWidth={stroke} />
        </g>
        {body}
        <path d={`M1 ${r} A${width / 2 - 1} ${ry} 0 0 0 ${width - 1} ${r}`} fill="none" stroke="#e8d3a0" strokeWidth={stroke} />
      </>,
    )
  }
  if (name === 'Soleil') {
    return svg(
      `${-size * 0.12} ${-size * 0.12} ${size * 1.24} ${size * 1.24}`,
      <radialGradient id={`h${id}`} r="50%">
        <stop offset=".6" stopColor="#ffb300" stopOpacity=".55" />
        <stop offset="1" stopColor="#ffb300" stopOpacity="0" />
      </radialGradient>,
      <>
        <circle cx={r} cy={r} r={r * 1.2} fill={`url(#h${id})`} />
        {body}
      </>,
    )
  }

  let extra: ReactNode = null
  if (name === 'Cérès' || name === 'Lune' || name === 'Mercure')
    extra = CRATERS.map(([dx, dy, rr]) => <circle key={dx} cx={cx + dx * r} cy={r + dy * r} r={rr * r} fill="#000" opacity=".14" />)
  else if (name === 'Pluton') extra = <ellipse cx={cx + 0.15 * r} cy={r + 0.2 * r} rx={0.35 * r} ry={0.3 * r} fill="#fff" opacity=".45" />
  else if (name === 'Terre')
    extra = (
      <path
        d={`M${cx - 0.5 * r} ${r - 0.3 * r} q${0.3 * r} ${-0.4 * r} ${0.6 * r} ${-0.1 * r} q${0.1 * r} ${0.4 * r} ${-0.2 * r} ${0.5 * r} z M${cx + 0.1 * r} ${r + 0.3 * r} q${0.4 * r} ${-0.2 * r} ${0.5 * r} ${0.15 * r} q${-0.2 * r} ${0.3 * r} ${-0.5 * r} ${0.1 * r} z`}
        fill="#4caf50"
        opacity=".85"
      />
    )
  else if (name === 'Jupiter')
    extra = (
      <>
        <g clipPath={`url(#k${id})`}>
          {BANDS.map(([dy, h]) => <rect key={dy} x={cx - r} y={r + dy * r} width={size} height={h * r} fill="#7a3f1d" opacity=".28" />)}
        </g>
        <ellipse cx={cx + 0.3 * r} cy={r + 0.32 * r} rx={0.18 * r} ry={0.1 * r} fill="#c0392b" opacity=".8" />
      </>
    )
  else if (name === 'Uranus') extra = <ellipse cx={cx} cy={r} rx={r * 0.18} ry={r} fill="none" stroke="#e6fbff" strokeWidth="1.5" opacity=".6" />
  else if (name === 'Neptune') extra = <ellipse cx={cx - 0.2 * r} cy={r - 0.25 * r} rx={0.2 * r} ry={0.1 * r} fill="#0b1a66" opacity=".5" />

  return svg(
    `0 0 ${width} ${size}`,
    <clipPath id={`k${id}`}>
      <circle cx={cx} cy={r} r={r} />
    </clipPath>,
    <>
      {body}
      {extra}
    </>,
  )
}
