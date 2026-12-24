import Membership from '../../../models/Membership.js';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import User from '../../../models/User';

export async function POST(request) {
  try {
    const { scope, denied, user } = await authorize('own_preferences', request);
    if (denied) return denied;

    const { receiveLowStockAlerts } = await request.json();

    if (typeof receiveLowStockAlerts !== 'boolean') {
      return NextResponse.json({ message: 'Expected a boolean preference' }, { status: 400 });
    }

    if (scope.legacy) {
      await User.findByIdAndUpdate(user.id, {
        'preferences.receiveLowStockAlerts': receiveLowStockAlerts,
      });
    } else {
      const result = await Membership.updateOne({
        ...scope.match, userId: user.id, status: 'approved'
      }, { $set: { 'notificationPreferences.receiveLowStockAlerts': receiveLowStockAlerts } });
      if (!result.matchedCount) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({ message: 'Preferences updated successfully' });
  } catch {
    console.error('Error updating preferences');
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}