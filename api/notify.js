import nodemailer from 'nodemailer';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }
  }

  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim() : '';

  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Valid name and email are required' });
  }

  const smtpHost = process.env.SMTP_SERVER || 'smtp.gmail.com';
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER || process.env.SENDER_DISPLAY_EMAIL;
  const smtpPass = process.env.EMAIL_APP_PASSWORD || process.env.SMTP_PASS;
  const notifyTo = process.env.NOTIFY_EMAIL || 'xanderelsmith@gmail.com';

  if (!smtpUser || !smtpPass) {
    return res.status(500).json({ error: 'SMTP credentials are not configured on the server' });
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const submittedAt = new Date().toISOString();
  const googleFormUrl =
    process.env.GOOGLE_FORM_URL ||
    'https://docs.google.com/forms/d/e/1FAIpQLSeI70DcqGU6rjLk0OpDBqDVXnwLGU9cw4I0SMLQ6E4PeU351w/viewform';

  try {
    await transporter.sendMail({
      from: `"Luminous EHR" <${smtpUser}>`,
      to: notifyTo,
      replyTo: email,
      subject: `New Luminous EHR Registration / Request: ${name}`,
      text: [
        'New Luminous EHR Registration / Access Request',
        '',
        `Name: ${name}`,
        `Email: ${email}`,
        `Submitted At: ${submittedAt}`,
        '',
        `Access it here: ${googleFormUrl}`,
      ].join('\n'),
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1e293b;">
          <h2 style="color: #0f766e; margin-bottom: 12px;">New Luminous EHR Registration / Access Request</h2>
          <p style="margin: 0 0 16px;">Someone just submitted their details on the Luminous website:</p>
          <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border-radius: 8px;">
            <tr>
              <td style="padding: 10px 14px; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Name</td>
              <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0;">${safeName}</td>
            </tr>
            <tr>
              <td style="padding: 10px 14px; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Email</td>
              <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0;"><a href="mailto:${safeEmail}">${safeEmail}</a></td>
            </tr>
            <tr>
              <td style="padding: 10px 14px; font-weight: 600;">Submitted</td>
              <td style="padding: 10px 14px;">${submittedAt}</td>
            </tr>
          </table>
          <p style="margin: 16px 0 0;">
            Access it here: <a href="${googleFormUrl}" target="_blank" rel="noopener noreferrer">${googleFormUrl}</a>
          </p>
        </div>
      `,
    });

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Failed to send waitlist notification email:', err);
    return res.status(500).json({ error: 'Failed to send notification email' });
  }
}
