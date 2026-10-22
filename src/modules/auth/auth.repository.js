import { User } from "../users/user.schema.js";
import { RefreshToken } from "./refreshToken.schema.js";

function findUserByEmail(email) {
  return User.findOne({ email }).populate(
    "roleId",
    "roleName defaultPageModuleId",
  );
}

function findUserByEmailWithPassword(email) {
  return User.findOne({ email })
    .select("+passwordHash")
    .populate("roleId", "roleName defaultPageModuleId");
}

function findUserById(userId) {
  return User.findById(userId).populate(
    "roleId",
    "roleName defaultPageModuleId",
  );
}

function updateUserLastLogin(userId, lastLogin) {
  return User.findByIdAndUpdate(userId, { lastLogin }, { new: true }).populate(
    "roleId",
    "roleName defaultPageModuleId",
  );
}

async function createRefreshTokenSession(sessionData) {
  return RefreshToken.create(sessionData);
}

async function findRefreshTokenSessionByTokenId(tokenId) {
  return RefreshToken.findOne({ tokenId }).select("+tokenHash");
}

async function revokeRefreshTokenSession(tokenId) {
  return RefreshToken.findOneAndUpdate(
    { tokenId },
    { revokedAt: new Date() },
    { new: true },
  );
}

async function revokeAllUserRefreshTokens(userId) {
  return RefreshToken.updateMany(
    { userId, revokedAt: null },
    { revokedAt: new Date() },
  );
}

export {
  findUserByEmail,
  findUserByEmailWithPassword,
  findUserById,
  updateUserLastLogin,
  createRefreshTokenSession,
  findRefreshTokenSessionByTokenId,
  revokeRefreshTokenSession,
  revokeAllUserRefreshTokens,
};
