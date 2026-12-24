import dbConnect from '@/lib/mongodb';
import { handleRegistration } from '@/lib/registration';

export function POST(request) {
  return handleRegistration('verify', request, dbConnect);
}
