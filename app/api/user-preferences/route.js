import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import User from '../../../models/User';

export async function POST(request) {
  try {
    const { denied, user } = await authorize('own_preferences');
    if (denied) return denied;

    const { receiveLowStockAlerts } = await request.json();

    if (typeof receiveLowStockAlerts !== 'boolean') {
      return NextResponse.json({ message: 'Expected a boolean preference' }, { status: 400 });
    }

    await User.findByIdAndUpdate(user.id, {
      'preferences.receiveLowStockAlerts': receiveLowStockAlerts,
    });

    return NextResponse.json({ message: 'Preferences updated successfully' });
  } catch {
    console.error('Error updating preferences');
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}