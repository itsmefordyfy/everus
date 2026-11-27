import { handleCoupleRequest } from '@/lib/server/couple';

/** The couple's server steps: partner push, plan sharing, unlink and delete everything (see lib/server/couple.ts). */
export function POST(request: Request): Promise<Response> {
  return handleCoupleRequest(request);
}
