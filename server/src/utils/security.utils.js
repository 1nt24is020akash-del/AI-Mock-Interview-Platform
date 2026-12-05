const crypto = require("crypto");
const { JWT_SECRET } = require("../config/jwt.js");

const ENCRYPTION_KEY = crypto
  .createHash("sha256")
  .update(process.env.ENCRYPTION_SECRET || JWT_SECRET)
  .digest();

/**
 * Validates password strength against enterprise security policy.
 * Requires >= 8 chars, uppercase, lowercase, digit, and special character.
 */
function validatePasswordStrength(password) {
  const errors = [];
  if (typeof password !== "string" || password.length < 8) {
    errors.push("Password must be at least 8 characters long.");
  }
  if (!/[A-Z]/.test(password || "")) {
    errors.push("Password must contain at least one uppercase letter.");
  }
  if (!/[a-z]/.test(password || "")) {
    errors.push("Password must contain at least one lowercase letter.");
  }
  if (!/[0-9]/.test(password || "")) {
    errors.push("Password must contain at least one number.");
  }
  if (!/[^A-Za-z0-9]/.test(password || "")) {
    errors.push("Password must contain at least one special character.");
  }

  const weakPasswords = new Set([
    "password",
    "password123",
    "12345678",
    "qwerty123",
    "admin123",
    "welcome123",
  ]);
  if (weakPasswords.has((password || "").toLowerCase())) {
    errors.push("Password is too common. Choose a more unique passphrase.");
  }

  let score = 0;
  if ((password || "").length >= 8) score += 20;
  if ((password || "").length >= 12) score += 15;
  if (/[A-Z]/.test(password || "")) score += 20;
  if (/[a-z]/.test(password || "")) score += 15;
  if (/[0-9]/.test(password || "")) score += 15;
  if (/[^A-Za-z0-9]/.test(password || "")) score += 15;

  return {
    isValid: errors.length === 0,
    score: Math.min(100, score),
    label: score >= 85 ? "Strong" : score >= 60 ? "Moderate" : "Weak",
    errors,
  };
}

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function generateSecureToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}

function generateVerificationCode() {
  return String(crypto.randomInt(100000, 999999));
}

/**
 * Encrypts sensitive metadata with AES-256-GCM.
 */
function encryptSensitive(plainText) {
  if (!plainText) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

function decryptSensitive(cipherText) {
  if (!cipherText || !String(cipherText).includes(":")) return "";
  try {
    const [ivHex, tagHex, dataHex] = String(cipherText).split(":");
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      ENCRYPTION_KEY,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

function parseDeviceInfo(req) {
  const ua = req.headers["user-agent"] || "Unknown Client";
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded || req.ip || req.socket?.remoteAddress || "127.0.0.1")
    .split(",")[0]
    .trim();

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/Chrome\//i.test(ua)) browser = "Google Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Mozilla Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";
  else if (/curl|node|axios|postman/i.test(ua)) browser = "API Client";

  let os = "Unknown OS";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad/i.test(ua)) os = "iOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  const deviceName = `${browser} on ${os}`;
  return { userAgent: ua.slice(0, 240), ipAddress: ip, browser, os, deviceName };
}

module.exports = {
  validatePasswordStrength,
  hashToken,
  generateSecureToken,
  generateVerificationCode,
  encryptSensitive,
  decryptSensitive,
  parseDeviceInfo,
};
