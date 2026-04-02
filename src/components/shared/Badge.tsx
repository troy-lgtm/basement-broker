'use client';

interface BadgeProps {
  variant: 'savings' | 'danger' | 'amber' | 'neutral';
  children: React.ReactNode;
}

const VARIANT_STYLES: Record<string, { bg: string; color: string }> = {
  savings: { bg: 'rgba(5, 150, 105, 0.08)', color: '#059669' },
  danger: { bg: 'rgba(220, 38, 38, 0.08)', color: '#DC2626' },
  amber: { bg: 'rgba(217, 119, 6, 0.08)', color: '#D97706' },
  neutral: { bg: '#F3F4F6', color: '#4B5563' },
};

export function Badge({ variant, children }: BadgeProps) {
  const style = VARIANT_STYLES[variant];

  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
      style={{ backgroundColor: style.bg, color: style.color }}
    >
      {children}
    </span>
  );
}
