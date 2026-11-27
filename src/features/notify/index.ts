/**
 * Partner push notifications and the couple route's client calls. Mount `<PushRegistration />` once at the
 * root (it also opens tapped notifications at their `data.url`, for every feature's local reminders too).
 */
export { PushRegistration, pushStatus, type PushRegistrationProps } from './components/push-registration';
export { notifyPartner, sharePlan, unlinkOnServer, deleteEverythingOnServer, type NotifyResult, type SharedPlan, type ServerCleanup } from './api/partner';
export { CoupleRouteError, isCoupleRouteError, COUPLE_ROUTE_CONFIGURED, type CoupleRouteErrorCode } from './api/couple-route';
export { PARTNER_EVENTS, EVENT_PREF, type PartnerEvent } from './lib/events';

/** Plus surfaces: none. Partner pushes are part of the free core (a pulse, an answered question). */
export const PLUS_SURFACES: readonly { surface: string; note: string }[] = [];
