import { useEffect } from 'react';

import { useCouple } from '@/features/couple';

import { identifyPurchaser, shareWithPartner, startSubscriptions } from '../api/customer';

/**
 * Mount once at the root (renders nothing). Starts the store, names RevenueCat's customer with this phone's Supabase
 * identity as soon as it exists, and shares this phone's plan with the couple whenever the phone becomes linked (so
 * a subscription bought before connecting reaches the partner too).
 */
export function SubscriptionSync() {
  const { status, coupleId } = useCouple();

  useEffect(() => {
    startSubscriptions();
  }, []);

  useEffect(() => {
    if (status !== 'linked') return;
    void identifyPurchaser().then(() => shareWithPartner());
  }, [status, coupleId]);

  return null;
}
