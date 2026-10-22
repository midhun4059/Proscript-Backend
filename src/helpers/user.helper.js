function sanitizeUser(user) {
  if (!user) {
    return null;
  }

  const plainUser =
    typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete plainUser.passwordHash;
  delete plainUser.__v;
  return plainUser;
}

export { sanitizeUser };
