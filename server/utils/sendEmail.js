const nodemailer = require('nodemailer');

/**
 * Send email via configured SMTP transport.
 * Falls back to console logging when SMTP credentials are not configured.
 */
const sendEmail = async ({ to, subject, text, html }) => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('Email service is not configured (missing SMTP_HOST, SMTP_USER, or SMTP_PASS)');
        }
        console.log(`[DEV EMAIL] To: ${to} | Subject: ${subject}\n${text}`);
        return { mocked: true };
    }

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT) || 587,
        secure: Number(SMTP_PORT) === 465,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS
        }
    });

    return transporter.sendMail({
        from: SMTP_FROM || `"Tic-Tac-Toe Pro" <${SMTP_USER}>`,
        to,
        subject,
        text,
        html
    });
};

module.exports = sendEmail;
