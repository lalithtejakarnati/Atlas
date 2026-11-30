'use client';

import { ReactNode } from 'react';

import { useToast as useToastContext, ToastProvider } from '@/components/ui/Toast';

export function useToast() {
  return useToastContext();
}

// Standalone toast function for non-React contexts (backward compatibility)
let toastFn: ((props: any) => string) | null = null;

export function setToastFunction(fn: (props: any) => string) {
  toastFn = fn;
}

export function toast(props: { title: string; description?: string; variant?: 'default' | 'destructive' | 'success' | 'info' }) {
  if (toastFn) {
    return toastFn(props);
  }
  // Fallback to console + alert for SSR or before provider mounts
  const message = props.title + (props.description ? ': ' + props.description : '');
  if (props.variant === 'destructive') {
    console.error(message);
  } else if (props.variant === 'success') {
    console.log(message);
  } else {
    console.log(message);
  }
  if (typeof window !== 'undefined') {
    alert(message);
  }
  return '';
}

// Re-export ToastProvider for convenience
export { ToastProvider };