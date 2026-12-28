import { isDemoEmail } from './demoAccounts.js';
import nodemailer from 'nodemailer';

let transport;

async function deliver(email, subject, html) {
  if (isDemoEmail(email)) return;
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_PORT === '465',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  return transport.sendMail({
    from: process.env.SMTP_FROM,
    to: { name: '', address: email },
    subject: subject.replace(/[\r\n]+/g, ' '),
    html
  });
}

export function sendStockAlert(email, subject, html) {
  return deliver(email, subject, html);
}

function appUrl(path) {
  const url = new URL(path, process.env.NEXTAUTH_URL);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(url.hostname))) {
    throw new Error('Invalid verification origin');
  }
  return url;
}

export function sendVerificationEmail(email, token) {
  const url = appUrl('/auth/verify-email');
  // A fragment keeps the token out of page requests and access logs.
  url.hash = new URLSearchParams({ token }).toString();
  return deliver(email, 'Verify your Inventrix email', [
    '<h1>Verify your Inventrix email</h1>',
    '<p>Confirm your registration with the password you chose. This link expires in 30 minutes.</p>',
    `<p><a href="${url.href}">Verify email address</a></p>`,
    '<p>If you did not request this, ignore this email.</p>'
  ].join(''));
}

export function sendResetEmail(email, token) {
  const url = appUrl('/auth/reset-password');
  url.hash = new URLSearchParams({ token }).toString();
  return deliver(email, 'Reset your Inventrix password', [
    '<h1>Choose a new Inventrix password</h1>',
    '<p>Use the link below within 30 minutes. Only the latest link works, and it can be used once.</p>',
    `<p><a href="${url.href}">Reset password</a></p>`,
    '<p>After resetting, sign in again on each device. If you did not request this, ignore this message.</p>'
  ].join(''));
}

export function sendTeamEmail(email, status, organization, reason) {
  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const name = escape(organization);
  const pending = status === 'pending';
  const approved = status === 'approved';
  const title = pending ? 'New staff request' : approved ? 'Membership approved' : 'Membership declined';
  const message = pending
    ? `A verified account requested access to <strong>${name}</strong>. Sign in, select this organization and review Team requests.`
    : `Your request to join <strong>${name}</strong> was ${approved ? 'approved' : 'declined'}.`;
  const note = status === 'rejected' && reason ? `<p>Reason: ${escape(reason)}</p>` : '';
  const url = appUrl(pending ? '/team' : '/auth/signin');
  const link = status === 'rejected'
    ? `<p><a href="${escape(url.href)}">Sign in</a> to reapply after 24 hours or request another organization with a current joining code.</p>`
    : pending || approved
    ? `<p><a href="${escape(url.href)}">${pending ? 'Review team requests' : 'Sign in'}</a></p>` : '';
  return deliver(email, title + ' | Inventrix', `<h1>${title}</h1><p>${message}</p>${note}${link}`);
}
