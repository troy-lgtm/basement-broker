'use client';

import type { AgentStatus } from '@/types';

interface AgentStatusDotProps {
  status: AgentStatus;
  color: string;
  size?: number;
}

export function AgentStatusDot({ status, color, size = 8 }: AgentStatusDotProps) {
  const dotStyle: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    backgroundColor: status === 'idle' ? '#D1D5DB' : status === 'error' ? '#DC2626' : color,
  };

  if (status === 'running') {
    return (
      <span className="relative inline-flex" style={{ width: size, height: size }}>
        <span
          className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-40"
          style={{ backgroundColor: color }}
        />
        <span className="relative inline-flex rounded-full" style={dotStyle} />
      </span>
    );
  }

  return <span style={dotStyle} />;
}
