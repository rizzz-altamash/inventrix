import nodemailer from 'nodemailer';

let transport;

async function deliver(email, subject, html) {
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

export function sendVerificationEmail(email, token) {
  const url = new URL('/auth/verify-email', process.env.NEXTAUTH_URL);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(url.hostname))) {
    throw new Error('Invalid verification origin');
  }
  // A fragment keeps the token out of page requests and access logs.
  url.hash = new URLSearchParams({ token }).toString();
  return deliver(email, 'Verify your Inventrix email', [
    '<h1>Verify your Inventrix email</h1>',
    '<p>Confirm your registration with the password you chose. This link expires in 30 minutes.</p>',
    `<p><a href="${url.href}">Verify email address</a></p>`,
    '<p>If you did not request this, ignore this email.</p>'
  ].join(''));
}
