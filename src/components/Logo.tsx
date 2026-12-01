import type React from 'react';
import { cn } from '../services/api';

/** Mũ Noel nhỏ — cùng hình với icon trong scripts/gen-icons.py */
function SantaHat({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 108 80" aria-hidden="true" className={className} style={style}>
      <path
        fill="#D42426"
        d="M14 62C18 30 40 8 66 10C84 12 94 26 95 42C88 34 78 28 71 31C80 40 86 52 86 62Z"
      />
      <path fill="#A3161B" d="M66 10C84 12 94 26 95 42C88 34 78 28 71 31C64 22 62 14 66 10Z" />
      <rect x="8" y="58" width="84" height="18" rx="9" fill="#FFFFFF" />
      <rect x="9.5" y="69" width="81" height="6.5" rx="3.2" fill="#E6E6E6" />
      <circle cx="95" cy="44" r="10" fill="#FFFFFF" />
    </svg>
  );
}

/** Chữ NETFLOP, chữ N đội mũ Noel ở góc trên bên trái */
export default function Logo({
  className,
  style,
  hatClassName,
  hatStyle,
}: {
  className?: string;
  style?: React.CSSProperties;
  hatClassName?: string;
  hatStyle?: React.CSSProperties;
}) {
  return (
    <span className={cn('inline-block whitespace-nowrap', className)} style={style}>
      <span className="relative inline-block leading-none">
        N
        <SantaHat
          className={cn(
            'pointer-events-none absolute left-[-0.12em] top-[-0.04em] w-[0.6em] -rotate-[18deg] drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]',
            hatClassName,
          )}
          style={hatStyle}
        />
      </span>
      ETFLOP
    </span>
  );
}
