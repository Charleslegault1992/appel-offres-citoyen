import { beforeEach, describe, expect, it, vi } from "vitest";

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/prisma", () => ({
  prisma: { product: { findMany } },
}));

import { listerProduitsActifs } from "../catalogue";

describe("L2-A5 UC-08 : listerProduitsActifs", () => {
  beforeEach(() => {
    findMany.mockReset();
    findMany.mockResolvedValue([]);
  });

  it("exclut les prix actifs qui ne sont pas en dollars canadiens", async () => {
    await listerProduitsActifs();

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          prices: expect.objectContaining({
            where: { active: true, currency: "cad" },
          }),
        }),
      }),
    );
  });
});
