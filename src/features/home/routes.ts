import type { Href } from 'expo-router';

/**
 * Every place Home links to, in one place (other modules own these routes). Cast to `Href`: typed routes are generated
 * by Metro, and routes still being built appear in them only after the next start.
 */
export const homeRoutes = {
  milestones: '/milestones' as Href,
  milestone: (id: string) => `/milestones/${encodeURIComponent(id)}` as Href,
  memory: (id: string) => `/memory/${encodeURIComponent(id)}` as Href,
  newMemory: '/memory/new' as Href,
  story: '/story' as Href,
  question: '/connect/question' as Href,
  plan: (id: string) => `/plan/${encodeURIComponent(id)}` as Href,
  newPlan: '/plan/new' as Href,
  plans: '/plans' as Href,
  newNote: '/notes/new' as Href,
  link: '/link' as Href,
  money: '/money' as Href,
  notifications: '/activity' as Href,
  lamp: '/lamp' as Href,
  ideas: '/plan/ideas' as Href,
  openWhen: '/open-when' as Href,
  capsules: '/capsules' as Href,
  evy: '/companion' as Href,
  distance: '/us/distance' as Href,
};
