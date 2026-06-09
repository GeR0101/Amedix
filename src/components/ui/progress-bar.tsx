import * as React from 'react'
import { cn } from '@/lib/utils'

interface ProgressBarProps {
  value: number  // 0–100
  label?: string
  showPercent?: boolean
  className?: string
}

function getBarColor(value: number): string {
  if (value >= 105) return 'bg-status-error'
  if (value >= 70) return 'bg-primary'
  return 'bg-status-warning'
}

export function ProgressBar({ value, label, showPercent = true, className }: ProgressBarProps) {
  const clamped = Math.min(value, 110)
  return (
    <div className={cn('w-full', className)}>
      {(label || showPercent) && (
        <div className="flex justify-between text-xs text-neutral mb-1">
          {label && <span>{label}</span>}
          {showPercent && <span>{value}%</span>}
        </div>
      )}
      <div className="h-2 w-full rounded-full bg-neutral-bg overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-all duration-300', getBarColor(value))}
          style={{ width: `${Math.min(clamped, 100)}%` }}
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </div>
  )
}
