const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const nodemailer = require("nodemailer");
const User = require("../Models/User");
const PasswordResetOTP = require("../Models/PasswordResetOTP");

const genericMessage =
  "If an account exists for that email, a password reset code will be sent.";

const createTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    throw new Error("SMTP configuration is incomplete");
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: SMTP_SECURE === "true",
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
};

const requestPasswordReset = async (req, res) => {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(200).json({ message: genericMessage });
    }

    const now = new Date();
    const previous = await PasswordResetOTP.findOne({ user: user._id });
    if (previous && now - previous.lastSentAt < 60 * 1000) {
      return res.status(200).json({ message: genericMessage });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = await bcrypt.hash(otp, 10);

    await PasswordResetOTP.findOneAndDelete({ user: user._id });
    await PasswordResetOTP.create({
      user: user._id,
      otpHash,
      expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
      lastSentAt: now,
      attempts: 0,
    });

    try {
      const transporter = createTransporter();
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: "LMAF TARA password reset code",
        text: `Your LMAF TARA password reset code is ${otp}. It expires in 5 minutes. If you did not request this, ignore this email.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#14202b"><h2>LMAF TARA</h2><p>Use this code to reset your password:</p><div style="font-size:30px;font-weight:bold;letter-spacing:8px;padding:16px;background:#f6f2ea;text-align:center">${otp}</div><p>This code expires in 5 minutes. If you did not request it, you can ignore this email.</p></div>`,
      });
    } catch (mailError) {
      await PasswordResetOTP.findOneAndDelete({ user: user._id });
      throw mailError;
    }

    return res.status(200).json({ message: genericMessage });
  } catch (error) {
    console.error("Password reset OTP email error:", error.message);
    return res.status(500).json({
      message: "Unable to send the reset code right now. Please try again later.",
    });
  }
};

const resetPasswordWithOTP = async (req, res) => {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const otp = typeof req.body?.otp === "string" ? req.body.otp.trim() : "";
    const newPassword =
      typeof req.body?.newPassword === "string" ? req.body.newPassword : "";

    if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: "Enter a valid email and 6-digit code." });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset code." });
    }

    const resetRecord = await PasswordResetOTP.findOne({ user: user._id }).select("+otpHash");
    if (!resetRecord || resetRecord.expiresAt <= new Date()) {
      if (resetRecord) await resetRecord.deleteOne();
      return res.status(400).json({ message: "Invalid or expired reset code. Request a new one." });
    }

    const matches = await bcrypt.compare(otp, resetRecord.otpHash);
    if (!matches) {
      resetRecord.attempts += 1;
      if (resetRecord.attempts >= 5) {
        await resetRecord.deleteOne();
        return res.status(400).json({ message: "Too many incorrect attempts. Request a new code." });
      }
      await resetRecord.save();
      return res.status(400).json({ message: "Incorrect reset code." });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    await PasswordResetOTP.deleteOne({ _id: resetRecord._id });

    return res.status(200).json({ message: "Password reset successfully. You can now log in." });
  } catch (error) {
    console.error("Password reset error:", error.message);
    return res.status(500).json({ message: "Unable to reset password right now. Please try again." });
  }
};

module.exports = { requestPasswordReset, resetPasswordWithOTP };
