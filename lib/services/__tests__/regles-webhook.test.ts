import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { estEvenementDejaRecu } from "../regles-webhook";

function erreurP2002(meta: Record<string, unknown>) {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
    meta,
  });
}

describe("RM-06 CA-08 ENF-07 : webhook Stripe déjà reçu (P2002 sur WebhookEvent.id)", () => {
  it("reconnaît la clé primaire de webhook_events, sous forme de colonnes ou de nom", () => {
    expect(estEvenementDejaRecu(erreurP2002({ modelName: "WebhookEvent", target: ["id"] }))).toBe(true);
    expect(estEvenementDejaRecu(erreurP2002({ target: ["id"] }))).toBe(true);
    expect(estEvenementDejaRecu(erreurP2002({ target: "webhook_events_pkey" }))).toBe(true);
  });

  it("ignore un P2002 sur la clé id d'une autre table", () => {
    expect(estEvenementDejaRecu(erreurP2002({ modelName: "Credit", target: ["id"] }))).toBe(false);
    expect(estEvenementDejaRecu(erreurP2002({ target: "credits_pkey" }))).toBe(false);
  });

  it("ignore un P2002 sur une autre contrainte unique", () => {
    expect(estEvenementDejaRecu(erreurP2002({ target: ["order_item_id"] }))).toBe(false);
  });

  it("ignore une erreur qui n'est pas un P2002 (une panne doit donner un 500)", () => {
    expect(estEvenementDejaRecu(new Error("panne"))).toBe(false);
    const autreCode = new Prisma.PrismaClientKnownRequestError("Timeout", {
      code: "P2028",
      clientVersion: "test",
    });
    expect(estEvenementDejaRecu(autreCode)).toBe(false);
  });
});
