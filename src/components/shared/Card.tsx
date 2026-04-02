'use client';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'compact' | 'default' | 'large';
}

export function Card({ children, className = '', padding = 'default' }: CardProps) {
  const paddingClass = {
    compact: 'p-4',
    default: 'p-6',
    large: 'p-8',
  }[padding];

  return (
    <div className={`bg-surface rounded-card border border-DEFAULT ${paddingClass} ${className}`}>
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function CardHeader({ title, subtitle, action }: CardHeaderProps) {
  return (
    <div className="flex items-start justify-between mb-4">
      <div>
        <h3 className="text-heading-3 text-gray-900">{title}</h3>
        {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
