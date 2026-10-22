import crypto from "crypto";

function generateTokenId() {
  return crypto.randomUUID();
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export { generateTokenId, hashToken };
