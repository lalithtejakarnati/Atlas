'use client';

import * as React from 'react';
import { X, AlertCircle, CheckCircle, Info } from 'lucide-react';

import { cn } from '@/lib/utils';

export function Alert({
  className,
  variant = 'default',
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  variant?: 'default' | 'destructive' | 'success' | 'info';
}) {
  const variants = {
    default: 'border-l-4 border-primary bg-primary/5 text-primary-foreground',
    destructive: 'border-l-4 border-destructive bg-destructive/5 text-destructive-foreground',
    success: 'border-l-4 border-green-500 bg-green-500/5 text-green-900 dark:text-green-100',
    info: 'border-l-4 border-blue-500 bg-blue-500/5 text-blue-900 dark:text-blue-100',
  };

  const icons = {
    default: <AlertCircle className="h-4 w-4" />,
    destructive: <AlertCircle className="h-4 w-4" />,
    success: <CheckCircle className="h-4 w-4" />,
    info: <Info className="h-4 w-4" />,
  };

  return (
    <div
      role="alert"
      className={cn(
        'relative w-full rounded-md border p-4 [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-foreground',
        variants[variant],
        className
      )}
      {...props}
    >
      <div className="flex">
        <div className="shrink-0">{icons[variant]}</div>
        <div className="flex-1">{props.children}</div>
      </div>
    </div>
  );
}

export const AlertTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h5
      ref={ref}
      className={cn('mb-1 font-medium leading-none tracking-tight', className)}
      {...props}
    />
  )
);
AlertTitle.displayName = 'AlertTitle';

export const AlertDescription = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('text-sm [&_p]:leading-relaxed', className)}
      {...props}
    />
  )
);
AlertDescription.displayName = 'AlertDescription';