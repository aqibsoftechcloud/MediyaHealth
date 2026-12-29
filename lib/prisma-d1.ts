import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/app/generated/prisma/client";

// Kept so banner.service.ts keeps working; uses the shared D1 client.
export async function getD1Prisma(): Promise<PrismaClient> {
  return prisma;
}