import crypto from "crypto";
import { DEMO_USERS } from "../src/data/seed.ts";
import { AuthStatusInfo, Role } from "../src/types/index.ts";

const TOKEN_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");

interface SignedSessionPayload {
  userId: string;
  role: Role;
  displayName: string;
  exp: number;
}

let claimedAdminSalt: string | null = null;
let claimedAdminHash: string | null = null;

export function getAuthStatus(): AuthStatusInfo {
  const envPass = process.env.ADMIN_ACCESS_PASSCODE?.trim();
  const envPasscodeActive = Boolean(envPass && envPass.length >= 4);
  return {
    passcodeConfigured: envPasscodeActive || Boolean(claimedAdminHash),
    envPasscodeActive,
    privilegedRolesProtected: true,
  };
}

export function bootstrapAdminPasscode(passcode: string): {
  ok: boolean;
  reason?: string;
} {
  const envPass = process.env.ADMIN_ACCESS_PASSCODE?.trim();
  if (envPass && envPass.length >= 4) {
    return {
      ok: false,
      reason:
        "Server ADMIN_ACCESS_PASSCODE environment secret is already configured.",
    };
  }
  if (claimedAdminHash) {
    return {
      ok: false,
      reason: "Admin passcode has already been claimed on this server.",
    };
  }
  const trimmed = passcode.trim();
  if (trimmed.length < 4 || trimmed.length > 64) {
    return {
      ok: false,
      reason: "Choose a passcode between 4 and 64 characters.",
    };
  }
  claimedAdminSalt = crypto.randomBytes(16).toString("hex");
  claimedAdminHash = crypto
    .scryptSync(trimmed, claimedAdminSalt, 64)
    .toString("hex");
  return { ok: true };
}

export function verifyAdminPasscode(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;

  const envPass = process.env.ADMIN_ACCESS_PASSCODE?.trim();
  if (envPass && envPass.length >= 4) {
    const a = Buffer.from(trimmed, "utf8");
    const b = Buffer.from(envPass, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  if (claimedAdminSalt && claimedAdminHash) {
    const derived = crypto.scryptSync(trimmed, claimedAdminSalt, 64);
    const stored = Buffer.from(claimedAdminHash, "hex");
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  }

  return false;
}

export function issueSignedSessionToken(
  payload: Omit<SignedSessionPayload, "exp">
): string {
  const fullPayload: SignedSessionPayload = {
    ...payload,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const body = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifySignedSessionToken(
  token: string | undefined | null
): SignedSessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(body)
    .digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as SignedSessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    const validRoles: Role[] = [
      "visitor",
      "donor",
      "volunteer",
      "ngo",
      "admin",
    ];
    if (!validRoles.includes(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createPublicSession(params: {
  role: "visitor" | "donor" | "volunteer";
  userId?: string;
  name?: string;
}) {
  const preset =
    DEMO_USERS.find((u) => u.id === params.userId && u.role === params.role) ||
    DEMO_USERS.find((u) => u.role === params.role) ||
    DEMO_USERS[0];

  const cleanName = params.name?.trim().slice(0, 60);
  const displayName = cleanName || preset.name;
  const userId = cleanName
    ? `u_${params.role}_${crypto.createHash("sha256").update(cleanName).digest("hex").slice(0, 8)}`
    : preset.id;

  const token = issueSignedSessionToken({
    userId,
    role: params.role,
    displayName,
  });

  return {
    ok: true,
    token,
    role: params.role,
    userId,
    displayName,
    authStatus: getAuthStatus(),
  };
}
