// Bind each outcome to the password that was actually checked. MongoDB serializes
// changes to one account, including concurrent attempts on shared demo logins.
export async function recordLogin(User, user, valid) {
  const now = new Date();
  const filter = {
    _id: user._id, password: user.password, organizationAccount: true, isActive: true,
    $or: [{ lockUntil: null }, { lockUntil: { $lte: now } }]
  };
  const update = valid
    ? { $set: { loginAttempts: 0, lastLogin: now }, $unset: { lockUntil: 1 } }
    : [
      { $set: { loginAttempts: { $cond: [
        { $ne: [{ $ifNull: ['$lockUntil', null] }, null] }, 1,
        { $add: [{ $ifNull: ['$loginAttempts', 0] }, 1] }
      ] } } },
      { $set: { lockUntil: { $cond: [
        { $gte: ['$loginAttempts', 5] }, { $add: ['$$NOW', 900000] }, '$$REMOVE'
      ] } } }
    ];
  return (await User.updateOne(filter, update)).matchedCount === 1;
}
