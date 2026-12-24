import { handleOrganization } from '@/lib/organizationApi';

export function GET(request) {
  return handleOrganization('mine', request);
}
