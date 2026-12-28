import dbConnect from '@/lib/mongodb';
import { recover } from '@/lib/passwordRecovery';

export function POST(request) {
  return recover('reset', request, dbConnect);
}
