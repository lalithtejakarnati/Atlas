import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, iconLeft, iconRight, ...props }, ref) => {
    const hasIconLeft = !!iconLeft;
    const hasIconRight = !!iconRight;

    return (
      <div className="relative flex items-center">
        {iconLeft && (
          <span className="absolute left-3 text-muted-foreground pointer-events-none">
            {iconLeft}
          </span>
        )}
        <input
          type={type}
          className={cn(
            'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
            hasIconLeft && 'pl-10',
            hasIconRight && 'pr-10',
            className
          )}
          ref={ref}
          {...props}
        />
        {iconRight && (
          <span className="absolute right-3 text-muted-foreground pointer-events-none">
            {iconRight}
          </span>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export { Input };