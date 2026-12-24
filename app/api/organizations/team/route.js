import { handleOrganization } from '@/lib/organizationApi';

export function GET(request) {
  return handleOrganization('team', request);
}

export function POST(request) {
  return handleOrganization('review', request);
}
