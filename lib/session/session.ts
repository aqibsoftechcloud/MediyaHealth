
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  decryptUserId,
  encryptUserId,
  InvalidUserIdError,
} from "@/lib/user-id";
import { sessionCookieOptions } from "./cookie-options";
import { signSessionToken, verifySessionToken } from "./token";

export const SESSION_COOKIE_NAME = "session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;

export class UnauthenticatedError extends Error {
  constructor() {
    super("Authentication required");
    this.name = "UnauthenticatedError";
  }
}

export type SafeSessionUser = {
  user_id: string;
  name: string;
  email: string;
  status: string;
  role: {
    id: number;
    name: string;
  };
};

// session_version is intentionally not required here because
// toSafeSessionUser does not use it.
type SessionUserRecord = {
  id: number;
  name: string;
  email: string;
  status: string;
  roles: {
    id: number;
    name: string;
  };
};

const sessionUserSelect = {
  id: true,
  name: true,
  email: true,
  status: true,
  session_version: true,
  roles: {
    select: {
      id: true,
      name: true,
    },
  },
} as const;

export function toSafeSessionUser(
  user: SessionUserRecord
): SafeSessionUser {
  return {
    user_id: encryptUserId(user.id),
    name: user.name,
    email: user.email,
    status: user.status,
    role: user.roles,
  };
}

export async function createSession(userId: number): Promise<void> {
  const record = await prisma.users.findUnique({
    where: { id: userId },
    select: { session_version: true },
  });

  if (!record) {
    throw new UnauthenticatedError();
  }

  const token = await signSessionToken(
    {
      sub: encryptUserId(userId),
      sv: record.session_version,
    },
    SESSION_MAX_AGE_SECONDS
  );

  const cookieStore = await cookies();

  cookieStore.set(
    SESSION_COOKIE_NAME,
    token,
    sessionCookieOptions(SESSION_MAX_AGE_SECONDS)
  );
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    ...sessionCookieOptions(0),
    maxAge: 0,
    expires: new Date(0),
  });
}

export async function revokeUserSessions(userId: number): Promise<void> {
  await prisma.users.update({
    where: { id: userId },
    data: {
      session_version: { increment: 1 },
    },
    select: { id: true },
  });
}

export async function invalidateSession(): Promise<void> {
  try {
    const userId = await getSessionUserId();

    if (userId !== null) {
      await revokeUserSessions(userId);
    }
  } finally {
    await clearSessionCookie();
  }
}

async function getSessionUserId(): Promise<number | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const payload = token ? await verifySessionToken(token) : null;

  if (!payload) {
    return null;
  }

  let userId: number;

  try {
    userId = decryptUserId(payload.sub);
  } catch (error) {
    if (error instanceof InvalidUserIdError) {
      return null;
    }
    throw error;
  }

  const record = await prisma.users.findUnique({
    where: { id: userId },
    select: { session_version: true },
  });

  return record && record.session_version === payload.sv
    ? userId
    : null;
}

export async function getCurrentUser(): Promise<SafeSessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const payload = await verifySessionToken(token);

  if (!payload) {
    return null;
  }

  let userId: number;

  try {
    userId = decryptUserId(payload.sub);
  } catch (error) {
    if (error instanceof InvalidUserIdError) {
      return null;
    }
    throw error;
  }

  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: sessionUserSelect,
  });

  if (
    !user ||
    user.status !== "active" ||
    user.session_version !== payload.sv
  ) {
    return null;
  }

  return toSafeSessionUser(user);
}

export async function requireAuthenticatedUser(): Promise<SafeSessionUser> {
  const user = await getCurrentUser();

  if (!user) {
    throw new UnauthenticatedError();
  }

  return user;
}
