import type { ReactNode } from 'react'

type IconProps = { size?: number; className?: string }

const icon = ({ size = 28, className }: IconProps, children: ReactNode) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

/** Haltère : la musculation. */
export const DumbbellIcon = (props: IconProps) => icon(props, <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />)

/** Vélo de route. */
export const BikeIcon = (props: IconProps) =>
  icon(
    props,
    <>
      <circle cx="5.4" cy="16.4" r="3.6" />
      <circle cx="18.6" cy="16.4" r="3.6" />
      <path d="M5.4 16.4L9 9.2h6.2l3.4 7.2M9 9.2l3.6 7.2H5.4M12.6 16.4l2.6-7.2-.9-2.7h2.6M7.6 6.7h2.8" />
    </>,
  )

/** Nageur sur les vagues : la natation. */
export const SwimmerIcon = (props: IconProps) =>
  icon(
    props,
    <>
      <circle cx="17.6" cy="8.4" r="2.1" />
      <path d="M4 13.4l5.6-3.6 4 3.4M9.6 9.8L13 6.4 9.4 4.6" />
      <path d="M2.5 17q2.4-2 4.75 0t4.75 0 4.75 0 4.75 0M2.5 21q2.4-2 4.75 0t4.75 0 4.75 0 4.75 0" />
    </>,
  )

/** Ballon : le football. */
export const BallIcon = (props: IconProps) =>
  icon(
    props,
    <>
      <circle cx="12" cy="12" r="9.2" />
      <path d="M12 8l3.8 2.8-1.5 4.4H9.7l-1.5-4.4zM12 3v5M20.6 9.3l-4.8 1.5M17.4 19.4l-3.1-4.2M6.6 19.4l3.1-4.2M3.4 9.3l4.8 1.5" />
    </>,
  )

/** Coureur : la course à pied. */
export const RunnerIcon = (props: IconProps) =>
  icon(
    props,
    <>
      <circle cx="14.5" cy="4.2" r="1.9" />
      <path d="M6.5 9.5l3.6-2.4 3.7 1.9-2.6 4.6 3.6 2.6-1 4.8M11.2 13.6l-2 3.4H5M13.8 9l2 2.4h3.2" />
    </>,
  )

/** Une pompe, bras tendus : le défi. */
export const PushUpIcon = (props: IconProps) =>
  icon(
    props,
    <>
      <circle cx="19" cy="8.4" r="2" />
      <path d="M2.6 17.6l9-4.4 4.6-2.2M16.2 11l.6 6.6M11.6 13.2l.4 4.4M1.8 20.6h20.4" />
    </>,
  )
