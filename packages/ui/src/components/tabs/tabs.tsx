'use client';

import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

const TabsRoot = TabsPrimitive.Root;

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex h-10 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground',
      className
    )}
    {...props}
  />
));
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm',
      className
    )}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      className
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

interface TabsComponentProps {
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'underline';
}

function TabsComponent({ value, onValueChange, children, className, variant = 'default' }: TabsComponentProps) {
  return (
    <TabsRoot value={value} onValueChange={onValueChange} className={className}>
      {React.Children.map(children, (child) => {
        if (!React.isValidElement(child)) return child;

        const childElement = child as React.ReactElement<any>;
        const childType = childElement.type as React.ComponentType<any>;
        const childProps = childElement.props;

        if (childType === TabsList) {
          return React.cloneElement(childElement, {
            className: cn(
              childProps.className,
              variant === 'underline'
                ? 'bg-transparent p-0'
                : 'bg-muted p-1'
            ),
          } as React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>);
        }
        if (childType === TabsTrigger) {
          return React.cloneElement(childElement, {
            className: cn(
              childProps.className,
              variant === 'underline'
                ? 'bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground border-b-2 border-transparent hover:text-foreground hover:border-transparent data-[state=active]:text-primary data-[state=active]:border-primary'
                : undefined
            ),
          } as React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>);
        }
        return child;
      })}
    </TabsRoot>
  );
}

export { TabsRoot as Tabs, TabsList, TabsTrigger, TabsContent, TabsComponent };