
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import type { LoginInput } from "@/validators/auth.validator";

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid email or password");
    this.name = "InvalidCredentialsError";
  }
}

export class InactiveUserError extends Error {
  constructor() {
    super("This account is inactive");
    this.name = "InactiveUserError";
  }
}

const SALT_ROUNDS = 10;

const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  "no-such-user-dummy-password",
  SALT_ROUNDS
);

export async function login(data: LoginInput) {
  const email = data.email.trim().toLowerCase();

  // Find the user in the Cloudflare D1 database.
  const user = await prisma.users.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      password: true,
      status: true,
      roles: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  // Always perform password comparison, even if the user does not exist.
  const passwordMatches = await bcrypt.compare(
    data.password,
    user?.password ?? DUMMY_PASSWORD_HASH
  );

  if (!user || !passwordMatches) {
    throw new InvalidCredentialsError();
  }

  if (user.status !== "active") {
    throw new InactiveUserError();
  }

  // Never return the password hash.
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    status: user.status,
    roles: user.roles,
  };
}
