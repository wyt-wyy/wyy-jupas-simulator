import { TIER_HINTS, TIER_LABELS, type ChanceTier } from '../types'

export function TierBadge({ tier, showHint = false }: { tier: ChanceTier; showHint?: boolean }) {
  return (
    <span className={`tier tier-${tier}`} title={TIER_HINTS[tier]}>
      {TIER_LABELS[tier]}
      {showHint ? <span className="muted"> · {TIER_HINTS[tier]}</span> : null}
    </span>
  )
}
