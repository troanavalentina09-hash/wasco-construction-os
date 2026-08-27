export function isWascoAdmin(email: string | null | undefined) {
  const configured = (process.env.WASCO_ADMIN_EMAILS ?? "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  return Boolean(email && configured.includes(email.toLowerCase()));
}
