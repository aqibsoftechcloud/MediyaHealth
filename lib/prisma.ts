import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaD1 } from "@prisma/adapter-d1";
import { PrismaClient } from "@/app/generated/prisma/client";

type D1Binding = ConstructorParameters<typeof PrismaD1>[0];

// One client per request context. The D1 binding only exists at request time.
const clients = new WeakMap<object, PrismaClient>();

function getClient(): PrismaClient {
  const { env, ctx } = getCloudflareContext();
  let client = clients.get(ctx);

  if (!client) {
    const { DB } = env as unknown as { DB: D1Binding };
    client = new PrismaClient({ adapter: new PrismaD1(DB) });
    clients.set(ctx, client);
  }

  return client;
}

// Keeps `import { prisma } from "@/lib/prisma"` working in every service.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient();
    const value = Reflect.get(client, property);
    return typeof value === "function" ? value.bind(client) : value;
  },
});