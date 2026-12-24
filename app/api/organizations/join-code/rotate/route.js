import { handleOrganization } from '@/lib/organizationApi';

export function POST(request) {
  return handleOrganization('rotate', request);
}
