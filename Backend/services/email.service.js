// backend/services/email.service.js
import nodemailer from "nodemailer";

/**
 * Production-grade Email Service for OTP and System Emails
 */

// Create transporter with proper Gmail configuration
const createTransport = () => {
  return nodemailer.createTransport({
    service: 'gmail', // Use service name instead of host/port
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    // Connection settings
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
    // TLS settings
    secure: false, // Use STARTTLS
    requireTLS: true,
    tls: {
      rejectUnauthorized: false
    }
  });
};

/* --------------------------------------------------
   BASIC EMAIL SENDER (Used by other services)
-------------------------------------------------- */

export const sendEmail = async ({ to, subject, html }) => {
  // Log env status when function is called
  console.log("EMAIL ENV CHECK:", {
    service: 'gmail',
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS ? "YES" : "NO"
  });

  if (!to || !subject || !html) {
    throw new Error("Missing required email fields (to | subject | html)");
  }

  try {
    const transporter = createTransport();
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
    };

    console.log("🔄 Attempting to connect to email server...");
    
    // Verify transporter connection first
    await transporter.verify();
    console.log("✅ Email server connection verified");

    console.log("📧 Sending email to:", to);
    const info = await transporter.sendMail(mailOptions);
    console.log("✅ Email sent successfully:", info.messageId);

    return {
      success: true,
      messageId: info.messageId,
      accepted: info.accepted,
    };

  } catch (err) {
    console.error("❌ Email sending failed:", err);
    
    // More specific error messages
    if (err.code === 'EAUTH') {
      throw new Error("Email authentication failed. Check your email credentials and app password.");
    } else if (err.code === 'ECONNECTION') {
      throw new Error(`Cannot connect to Gmail SMTP server. Check your internet connection.`);
    } else if (err.code === 'EENVELOPE') {
      throw new Error("Invalid email address or envelope configuration.");
    } else {
      throw new Error(`Email sending failed: ${err.message}`);
    }
  }
};

/* --------------------------------------------------
   SEND OTP EMAIL (Used in auth.controller.js)
-------------------------------------------------- */

export const sendOtpEmail = async (to, otp) => {
  if (!to || !otp) {
    throw new Error("Email and OTP are required for sendOtpEmail");
  }

  const subject = "Your Verification OTP - Virtual Exam Hall";

  const html = `
    <div style="font-family:Arial, sans-serif; max-width:500px; margin:auto; padding:20px; border:1px solid #e6e6e6; border-radius:8px; background:#fafafa;">
      <h2 style="color:#333; text-align:center;">🔐 Verification Code</h2>
      <p style="font-size:16px; color:#444;">
        Hello,
      </p>
      <p style="font-size:16px; color:#444;">
        Your One-Time Password (OTP) for verification is:
      </p>

      <p style="font-size:32px; font-weight:bold; letter-spacing:4px; text-align:center; color:#2b7cff; margin:20px 0;">
        ${otp}
      </p>

      <p style="font-size:15px; color:#666;">
        This OTP is valid for <strong>${process.env.OTP_EXPIRY_MINUTES || 10} minutes</strong>.  
        Please do not share it with anyone.
      </p>

      <p style="font-size:14px; color:#888; margin-top:30px;">
        Regards,<br>
        <strong>Virtual Exam Hall Team</strong>
      </p>
    </div>
  `;

  return await sendEmail({ to, subject, html });
};

/* --------------------------------------------------
   EXPORTS
-------------------------------------------------- */

export default {
  sendEmail,
  sendOtpEmail,
};