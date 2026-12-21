import React from 'react';
import { PillarId, getResolvedPillarMeta } from '../types/planner';
import { usePlanner } from '../context/PlannerContext';

interface PillarBadgeProps {
  pillar: PillarId;
  compact?: boolean;
}

export const PillarBadge: React.FC<PillarBadgeProps> = ({ pillar, compact = false }) => {
  const { state } = usePlanner();
  const meta = getResolvedPillarMeta(pillar, state.settings.customPillars);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${meta.badgeClass}`}
    >
      <span
        className="h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: meta.hex }}
        aria-hidden="true"
      />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
};

export const PillarSideBar: React.FC<{ pillar: PillarId }> = ({ pillar }) => {
  const { state } = usePlanner();
  const meta = getResolvedPillarMeta(pillar, state.settings.customPillars);
  return (
    <span
      className="w-[3px] self-stretch rounded-full shrink-0"
      style={{ backgroundColor: meta.hex }}
      aria-hidden="true"
    />
  );
};
