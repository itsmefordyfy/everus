/**
 * EverUs sells exactly one entitlement, so the one RevenueCat reports active is EverUs Pro whatever the dashboard
 * calls it (`everus_pro`, "EverUs Pro", `pro`). Matching only the one spelling left a paying customer locked out
 * (the purchase succeeded, no entitlement matched, every gate stayed shut). Pure.
 */
export function pickProEntitlement<T>(active: Record<string, T | undefined>, id: string): T | undefined {
  const named = active[id];
  if (named) return named;
  return Object.values(active).find((entitlement): entitlement is T => entitlement !== undefined);
}
