'use client';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
}

export function LoadingSpinner({ size = 'md' }: LoadingSpinnerProps) {
  const sizeClass = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-8 w-8',
  }[size];

  return (
    <div className="flex items-center justify-center">
      <div
        className={`${sizeClass} border-2 border-gray-200 border-t-gray-600 rounded-full animate-spin`}
      />
    </div>
  );
}
