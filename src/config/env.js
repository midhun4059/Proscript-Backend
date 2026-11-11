import dotenv from "dotenv";

dotenv.config();

// STEP 1: Check whether required environment variables exist
function getRequiredEnv(name, fallbackName = null) {
  const value =
    process.env[name] ||
    (fallbackName ? process.env[fallbackName] : "");

  if (!value || !value.trim()) {
    throw new Error(
      `Missing required environment variable: ${name}`,
    );
  }

  return value.trim();
}

// STEP 2: Validate JWT secret length
function validateJwtSecret(name, value) {
  if (value.length < 32) {
    throw new Error(
      `${name} must contain at least 32 characters.`,
    );
  }
}

// STEP 3: Read the required environment variables
const jwtAccessSecret = getRequiredEnv(
  "JWT_ACCESS_SECRET",
  "ACCESS_TOKEN_SECRET",
);

const jwtRefreshSecret = getRequiredEnv(
  "JWT_REFRESH_SECRET",
  "REFRESH_TOKEN_SECRET",
);

// STEP 4: Validate the JWT secrets
validateJwtSecret("JWT_ACCESS_SECRET", jwtAccessSecret);
validateJwtSecret("JWT_REFRESH_SECRET", jwtRefreshSecret);

// STEP 5: Ensure both secrets are different
if (jwtAccessSecret === jwtRefreshSecret) {
  throw new Error(
    "JWT access and refresh secrets must be different.",
  );
}

const env = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI  ,
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || process.env.ACCESS_TOKEN_SECRET,
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || process.env.REFRESH_TOKEN_SECRET ,
  accessTokenExpiry: process.env.ACCESS_TOKEN_EXPIRY || "15m",
  refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY || "7d",
  corsOrigin: process.env.CORS_ORIGIN || "*",
  bootstrapSecret: process.env.BOOTSTRAP_SECRET || "",
};

export { env };
