import * as React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, type, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s/g, '-')
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-semibold text-neutral-dark"
          >
            {label}
            {!props.required && (
              <span className="ml-1 text-xs font-normal text-neutral-placeholder">
                (Optional)
              </span>
            )}
          </label>
        )}
        <input
          id={inputId}
          type={type}
          className={cn(
            'flex h-10 w-full rounded border border-neutral-border bg-white px-3 py-2 text-base text-neutral-dark placeholder:text-neutral-placeholder',
            'focus:outline-none focus:border-primary focus:ring-0 focus:shadow-focus',
            'disabled:cursor-not-allowed disabled:opacity-50',
            error && 'border-status-error focus:border-status-error',
            className
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <p className="text-xs text-status-error">{error}</p>
        )}
        {hint && !error && (
          <p className="text-xs text-neutral-placeholder">{hint}</p>
        )}
      </div>
    )
  }
)
Input.displayName = 'Input'

export { Input }
