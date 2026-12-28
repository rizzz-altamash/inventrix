import dbConnect from '@/lib/mongodb';
import { recover } from '@/lib/passwordRecovery';

export function POST(request) {
  return recover('forgot', request, dbConnect);
}
