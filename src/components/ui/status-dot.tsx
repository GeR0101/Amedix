import * as React from 'react'
import { cn } from '@/lib/utils'

type StatusColor = 'gruen' | 'amber' | 'rot' | 'grau'

interface StatusDotProps {
  status: StatusColor
  size?: 'sm' | 'md' | 'lg'
  label?: string
  className?: string
}

const colorMap: Record<StatusColor, string> = {
  gruen: 'bg-primary',
  amber: 'bg-status-warning',
  rot: 'bg-status-error',
  grau: 'bg-neutral-placeholder',
}

const iconMap: Record<StatusColor, string> = {
  gruen: '✓',
  amber: '⏰',
  rot: '⚡',
  grau: '–',
}

const sizeMap = {
  sm: 'w-4 h-4 text-[8px]',
  md: 'w-6 h-6 text-[10px]',
  lg: 'w-8 h-8 text-xs',
}

export function StatusDot({ status, size = 'md', label, className }: StatusDotProps) {
  return (
    <div
      className={cn(
        'rounded-full flex items-center justify-center text-white font-bold shrink-0',
        colorMap[status],
        sizeMap[size],
        className
      )}
      title={label}
      aria-label={label ?? status}
    >
      {iconMap[status]}
    </div>
  )
}

export function firmaStatusToColor(status: string): StatusColor {
  switch (status) {
    case 'AKTIV': return 'gruen'
    case 'ONBOARDING':
    case 'VERTRAG_VERSANDT': return 'amber'
    case 'PAUSIERT':
    case 'BEENDET': return 'grau'
    case 'ANBAHNUNG': return 'grau'
    default: return 'grau'
  }
}
