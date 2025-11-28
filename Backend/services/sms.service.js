// backend/services/sms.service.js

/**
 * SMS Service for Sending OTPs
 *
 * Supports multiple providers:
 *  - twilio        (recommended for global use)
 *  - msg91         (popular in India)
 *  - fast2sms      (cheap Indian provider)
 *  - 2factor       (easy OTP API)
 *
 * The provider is chosen via .env:
 *   SMS_PROVIDER=twilio | msg91 | fast2sms | 2factor
 *
 * This service only SENDS OTP.
 * It does NOT generate OTP. (otp.service handles that)
 */

import axios from "axios";
import twilio from "twilio";

/* --------------------------------------------------
   ENV SETTINGS
-------------------------------------------------- */
const PROVIDER = (process.env.SMS_PROVIDER || "twilio").toLowerCase();

/* --------------------------------------------------
   TWILIO CLIENT (if used)
-------------------------------------------------- */
let twilioClient = null;
if (PROVIDER === "twilio") {
  twilioClient = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  );
}

/* --------------------------------------------------
   1. TWILIO BASIC SMS SENDER
   NOT Twilio Verify (we do OTP logic ourselves)
-------------------------------------------------- */
const sendViaTwilio = async (to, message) => {
  try {
    const fromNumber = process.env.TWILIO_PHONE_NUMBER;
    if (!fromNumber) {
      throw new Error("TWILIO_PHONE_NUMBER is not set.");
    }

    const sms = await twilioClient.messages.create({
      body: message,
      from: fromNumber,
      to,
    });

    return { success: true, sid: sms.sid };
  } catch (err) {
    console.error("❌ Twilio SMS Error:", err.message);
    throw new Error("Failed to send SMS via Twilio.");
  }
};

/* --------------------------------------------------
   2. MSG91 SENDER (INDIA)
-------------------------------------------------- */
const sendViaMSG91 = async (to, message) => {
  try {
    const apiKey = process.env.MSG91_API_KEY;
    if (!apiKey) throw new Error("MSG91_API_KEY missing.");

    const url = `https://api.msg91.com/api/sendhttp.php?sender=EXAMAP&route=4&mobiles=${to}&authkey=${apiKey}&country=91&message=${encodeURIComponent(
      message
    )}`;

    const res = await axios.get(url);

    if (res.data.includes("MESSAGE SENT")) {
      return { success: true };
    }

    throw new Error("MSG91 failed: " + res.data);
  } catch (err) {
    console.error("❌ MSG91 Error:", err.message);
    throw new Error("Failed to send SMS via MSG91.");
  }
};

/* --------------------------------------------------
   3. FAST2SMS (INDIA)
-------------------------------------------------- */
const sendViaFast2SMS = async (to, message) => {
  try {
    const apiKey = process.env.FAST2SMS_API_KEY;
    if (!apiKey) throw new Error("FAST2SMS_API_KEY missing.");

    await axios.post(
      "https://www.fast2sms.com/dev/bulkV2",
      {
        message,
        language: "english",
        route: "q",
        numbers: to.replace("+91", ""),
      },
      {
        headers: {
          authorization: apiKey,
        },
      }
    );

    return { success: true };
  } catch (err) {
    console.error("❌ Fast2SMS Error:", err.message);
    throw new Error("Failed to send SMS via Fast2SMS.");
  }
};

/* --------------------------------------------------
   4. 2FACTOR (INDIA, very easy)
-------------------------------------------------- */
const sendVia2Factor = async (to, message) => {
  try {
    const apiKey = process.env.TWOFACTOR_API_KEY;
    if (!apiKey) throw new Error("TWOFACTOR_API_KEY missing.");

    const res = await axios.get(
      `https://2factor.in/API/V1/${apiKey}/ADDON_SERVICES/SEND/TSMS?message=${encodeURIComponent(
        message
      )}&to=${to}`
    );

    if (res.data && res.data.Status === "Success") {
      return { success: true };
    }

    throw new Error("2Factor failed");
  } catch (err) {
    console.error("❌ 2Factor Error:", err.message);
    throw new Error("Failed to send SMS via 2Factor.");
  }
};

/* --------------------------------------------------
   MAIN EXPORT: sendOtpSMS()
-------------------------------------------------- */
export const sendOtpSMS = async (phone, otp) => {
  if (!phone || !otp) {
    throw new Error("Phone and OTP are required to send SMS.");
  }

  const message = `Your Virtual Exam Hall OTP is ${otp}. It is valid for ${process.env.OTP_EXPIRY_MINUTES || 10} minutes. Do NOT share it with anyone.`;

  try {
    switch (PROVIDER) {
      case "twilio":
        return await sendViaTwilio(phone, message);

      case "msg91":
        return await sendViaMSG91(phone, message);

      case "fast2sms":
        return await sendViaFast2SMS(phone, message);

      case "2factor":
        return await sendVia2Factor(phone, message);

      default:
        throw new Error(`Unknown SMS provider: ${PROVIDER}`);
    }
  } catch (err) {
    console.error("❌ SMS Send Error:", err.message);
    throw new Error("Failed to send OTP SMS. Try again later.");
  }
};

/* --------------------------------------------------
   EXPORT DEFAULT
-------------------------------------------------- */
export default {
  sendOtpSMS,
};
