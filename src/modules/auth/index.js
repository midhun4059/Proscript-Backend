/**
 * Auth Module
 * - Authentication logic
 * - JWT token generation and validation
 * - User login, logout, and token refresh
 * - Session management via refresh tokens
 */

// Controller
export {
  loginController,
  refreshTokenController,
  logoutController,
} from "./auth.controller.js";

// Service
export { login, refreshToken, logout } from "./auth.service.js";

// Repository
export {
  findUserByEmail,
  findUserByEmailWithPassword,
  findUserById,
  updateUserLastLogin,
  createRefreshTokenSession,
  findRefreshTokenSessionByTokenId,
  revokeRefreshTokenSession,
  revokeAllUserRefreshTokens,
} from "./auth.repository.js";

// Routes
export { authRouter } from "./auth.routes.js";

// Schema
export { RefreshToken } from "./refreshToken.schema.js";

// Validation
export { loginValidation } from "./auth.validation.js";
