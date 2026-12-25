import { demoRepository } from "@/lib/repositories/demo-repository";
import { prismaRepository } from "@/lib/repositories/prisma-repository";
import type { SkinSherpaRepository } from "@/lib/repositories/types";
import { assertSafeRuntimeConfiguration } from "@/lib/runtime-config";

export function isPrismaRepositoryEnabled() {
  return process.env.USE_DEMO_STORE !== "true" && Boolean(process.env.DATABASE_URL);
}

export function getRepository(): SkinSherpaRepository {
  assertSafeRuntimeConfiguration();
  return isPrismaRepositoryEnabled() ? prismaRepository : demoRepository;
}
