import { handleOrganization } from '@/lib/organizationApi';

export function GET(request) {
  return handleOrganization('current', request);
}
