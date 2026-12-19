/** @jest-environment node */

jest.mock("@prisma/client", () => ({
  PrismaClient: jest.fn().mockImplementation((options) => ({ options })),
}));

const prismaClientMock = jest.requireMock("@prisma/client").PrismaClient as jest.Mock;
const globalPrisma = globalThis as typeof globalThis & { prisma?: unknown };
const setNodeEnv = (value: string) => {
  Reflect.set(process.env, "NODE_ENV", value);
};

describe("Prisma client singleton", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    prismaClientMock.mockClear();
    delete globalPrisma.prisma;
  });

  afterEach(() => {
    setNodeEnv(originalNodeEnv);
    delete globalPrisma.prisma;
  });

  it("creates and caches one client in development with warning logs", () => {
    setNodeEnv("development");
    let exported: { prisma: { options: unknown } } | undefined;
    jest.isolateModules(() => {
      exported = require("@/lib/prisma") as typeof exported;
    });

    expect(prismaClientMock).toHaveBeenCalledWith({ log: ["warn", "error"] });
    expect(globalPrisma.prisma).toBe(exported?.prisma);
  });

  it("reuses an existing global client during hot reload", () => {
    setNodeEnv("development");
    const cached = { cached: true };
    globalPrisma.prisma = cached;
    let exported: { prisma: unknown } | undefined;
    jest.isolateModules(() => {
      exported = require("@/lib/prisma") as typeof exported;
    });

    expect(exported?.prisma).toBe(cached);
    expect(prismaClientMock).not.toHaveBeenCalled();
  });

  it("uses error-only logs and does not add a production global cache", () => {
    setNodeEnv("production");
    jest.isolateModules(() => {
      require("@/lib/prisma");
    });

    expect(prismaClientMock).toHaveBeenCalledWith({ log: ["error"] });
    expect(globalPrisma.prisma).toBeUndefined();
  });
});
