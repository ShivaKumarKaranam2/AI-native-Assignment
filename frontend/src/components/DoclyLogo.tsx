interface DoclyLogoProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZES = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
}

export function DoclyLogo({ size = 'md', className = '' }: DoclyLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      fill="none"
      className={`${SIZES[size]} shrink-0 drop-shadow-sm ${className}`}
      aria-label="Docly logo"
    >
      <defs>
        <linearGradient id="doclyLogoGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#4f46e5" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#doclyLogoGrad)" />
      <path
        d="M13 10.5C13 9.67157 13.6716 9 14.5 9H22.5L28 14.5V29.5C28 30.3284 27.3284 31 26.5 31H14.5C13.6716 31 13 30.3284 13 29.5V10.5Z"
        fill="white"
        fillOpacity="0.96"
      />
      <path d="M22.5 9V13.5C22.5 14.0523 22.9477 14.5 23.5 14.5H28L22.5 9Z" fill="#bae6fd" />
      <rect x="16" y="18" width="9" height="2" rx="1" fill="#0284c7" />
      <rect x="16" y="22" width="9" height="2" rx="1" fill="#0284c7" fillOpacity="0.7" />
      <rect x="16" y="26" width="6" height="2" rx="1" fill="#0284c7" fillOpacity="0.45" />
    </svg>
  )
}
