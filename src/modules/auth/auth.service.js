import bcrypt from "bcryptjs";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../../utils/jwt.js";
import { hashToken, generateTokenId } from "../../helpers/token.helper.js";
import { sanitizeUser } from "../../helpers/user.helper.js";
import {
  findUserByEmail,
  findUserByEmailWithPassword,
  findUserById,
  updateUserLastLogin,
  createRefreshTokenSession,
  findRefreshTokenSessionByTokenId,
  revokeRefreshTokenSession,
  consumeRefreshTokenSession,
} from "./auth.repository.js";

function toMs(expiryValue) {
  if (typeof expiryValue === "number") {
    return expiryValue;
  }

  const match = String(expiryValue)
    .trim()
    .match(/^(\d+)([smhd])$/i);
  if (!match) {
    return 7 * 24 * 60 * 60 * 1000;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return amount * multipliers[unit];
}

async function login({ email, password }) {
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();
  const user = await findUserByEmailWithPassword(normalizedEmail);

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (!user.isActive) {
    throw new ApiError(403, "User account is inactive");
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new ApiError(401, "Invalid email or password");
  }

  const tokenId = generateTokenId();
  const accessTokenPayload = {
    sub: user._id.toString(),
    email: user.email,
    roleId: user.roleId?._id?.toString() || user.roleId?.toString(),
    roleName: user.roleId?.roleName || null,
    fullName: user.fullName,
  };

  const refreshTokenPayload = {
    sub: user._id.toString(),
    jti: tokenId,
  };

  const accessToken = generateAccessToken(accessTokenPayload);
  const refreshToken = generateRefreshToken(refreshTokenPayload);

  await createRefreshTokenSession({
    tokenId,
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + toMs(env.refreshTokenExpiry)),
  });

  await updateUserLastLogin(user._id, new Date());

  const refreshedUser = await findUserById(user._id);

  return {
    user: sanitizeUser(refreshedUser),
    accessToken,
    refreshToken,
  };
}


async function refreshToken({ refreshToken }) {
  if (!refreshToken) {
    throw new ApiError(401, "Refresh token is required");
  }

  let decodedToken;

  try {
    decodedToken = verifyRefreshToken(refreshToken);
  } catch (error) {
    throw new ApiError(401, "Invalid refresh token");
  }

  // Atomically consume the existing refresh-token session
  const consumedSession = await consumeRefreshTokenSession(
    decodedToken.jti,
    hashToken(refreshToken)
  );

  if (!consumedSession) {
    throw new ApiError(
      401,
      "Refresh token is invalid, expired, or already used"
    );
  }

  // Find the user associated with this refresh token
  const user = await findUserById(decodedToken.sub);

  if (!user || !user.isActive) {
    throw new ApiError(401, "User is not available");
  }

  // Generate the next token pair
  const nextTokenId = generateTokenId();

  const nextAccessToken = generateAccessToken({
    sub: user._id.toString(),
    email: user.email,
    roleId: user.roleId?._id?.toString() || user.roleId?.toString(),
    roleName: user.roleId?.roleName || null,
    fullName: user.fullName,
  });

  const nextRefreshToken = generateRefreshToken({
    sub: user._id.toString(),
    jti: nextTokenId,
  });

  // Save the new refresh-token session
  await createRefreshTokenSession({
    tokenId: nextTokenId,
    userId: user._id,
    tokenHash: hashToken(nextRefreshToken),
    expiresAt: new Date(
      Date.now() + toMs(env.refreshTokenExpiry)
    ),
  });

  return {
    user: sanitizeUser(user),
    accessToken: nextAccessToken,
    refreshToken: nextRefreshToken,
  };
}


async function logout({ refreshToken }) {
  if (!refreshToken) {
    return { success: true };
  }

  try {
    const decodedToken = verifyRefreshToken(refreshToken);
    await revokeRefreshTokenSession(decodedToken.jti);
  } catch (error) {
    return { success: true };
  }

  return { success: true };
}

export { login, refreshToken, logout };
