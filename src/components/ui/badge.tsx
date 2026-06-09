import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        gruen: 'bg-[#e8f5ee] text-status-success',
        amber: 'bg-[#fef3e2] text-status-warning',
        rot: 'bg-[#fdeaea] text-status-error',
        blau: 'bg-[#e8f0fb] text-status-info',
        grau: 'bg-neutral-bg text-neutral',
      },
    },
    defaultVariants: { variant: 'grau' },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
