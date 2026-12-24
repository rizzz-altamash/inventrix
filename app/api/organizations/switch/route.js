import { handleOrganization } from '@/lib/organizationApi';

export function POST(request) {
  return handleOrganization('switch', request);
}
