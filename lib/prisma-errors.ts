export type PrismaUniqueConstraintError = {
  code: "P2002";
  meta?: {
    modelName?: unknown;
  };
};

export function isPrismaUniqueConstraintError(error: unknown): error is PrismaUniqueConstraintError {
  if (typeof error !== "object" || error === null) return false;
  return (error as { code?: unknown }).code === "P2002";
}
