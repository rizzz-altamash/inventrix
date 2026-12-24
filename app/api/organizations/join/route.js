import { handleOrganization } from '@/lib/organizationApi';

export function POST(request) {
  return handleOrganization('join', request);
}
