import nodemailer from 'nodemailer';

let transport;

export async function sendStockAlert(email, subject, html) {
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
