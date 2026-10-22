import dotenv from "dotenv";

dotenv.config();

const env = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI || "",
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || process.env.ACCESS_TOKEN_SECRET || "",
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || process.env.REFRESH_TOKEN_SECRET || "",
  accessTokenExpiry: process.env.ACCESS_TOKEN_EXPIRY || "15m",
  refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY || "7d",
  corsOrigin: process.env.CORS_ORIGIN || "*",
};

export { env };
