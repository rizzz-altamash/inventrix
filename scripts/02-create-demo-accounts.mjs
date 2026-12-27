import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import Membership from '../models/Membership.js';
import { demoOrganizations } from '../lib/demoAccounts.js';
import { generateJoinCode, hashJoinCode } from '../lib/organizationCode.js';
import { DemoError, runCLI } from './demo-db.mjs';

export async function demoTeam(def, session) {
  const org = await Organization.findOne({ slug: def.slug }).session(session);
  const users = await User.find({ email: { $in: def.accounts.map(a => a.email) } }).session(session);
  if (!org && !users.length) return null;
  const conflict = new DemoError('Conflicting or incomplete demo records for ' + def.name + '. No overwrite.');
  if (!org?.publicDemo || org.status !== 'active' || org.settings.allowJoinRequests ||
      users.length !== def.accounts.length) throw conflict;
  const team = [];
  for (const account of def.accounts) {
    const user = users.find(u => u.email === account.email);
    if (!user?.demoOrganizationId?.equals(org._id) || !user.organizationAccount ||
        !user.isActive || !user.emailVerified || !await bcrypt.compare(account.password, user.password) ||
        (account.role === 'admin' && !org.ownerId.equals(user._id)) ||
        !await Membership.exists({ organizationId: org._id, userId: user._id,
          role: account.role, status: 'approved' }).session(session)) throw conflict;
    team.push(user._id);
  }
  return { org, team };
}

export async function createAccounts(db, apply) {
  if (!apply) {
    for (const def of demoOrganizations) console.log(def.name, await demoTeam(def, null) ? 'already seeded' : 'would create three accounts');
    return;
  }
  // Enforce unique emails, slugs and memberships even on a fresh database.
  for (const model of [User, Organization, Membership]) await model.createIndexes();
  const created = await mongoose.connection.transaction(async session => {
    let count = 0;
    for (const def of demoOrganizations) {
      if (await demoTeam(def, session)) continue;
      const org = new Organization({
        name: def.name, slug: def.slug, publicDemo: true, businessEmail: def.accounts[0].email,
        joinCodeHash: hashJoinCode(generateJoinCode()),
        settings: { allowJoinRequests: false, notifyAdminOnJoinRequest: false }
      });
      for (const [index, account] of def.accounts.entries()) {
        const user = new User({ email: account.email, name: account.name,
          password: await bcrypt.hash(account.password, 12), organizationAccount: true,
          emailVerified: true, demoOrganizationId: org._id, preferences: { receiveLowStockAlerts: false } });
        await user.save({ session });
        if (!index) {
          org.ownerId = user._id;
          await org.save({ session });
        }
        await new Membership({ userId: user._id, organizationId: org._id, role: account.role,
          status: 'approved', department: ['Operations', 'Warehouse', 'Sales'][index],
          permissions: [[], ['view_inventory', 'manage_inventory', 'manage_categories'],
            ['view_inventory', 'manage_inventory', 'export_data']][index],
          reviewedBy: org.ownerId, reviewedAt: new Date(),
          notificationPreferences: { receiveLowStockAlerts: false, receiveJoinRequests: false }
        }).save({ session });
        count++;
      }
    }
    return count;
  });
  console.log('New verified demo accounts', created);
}

runCLI(import.meta.url, createAccounts);
