import { describe, expect, it } from "vitest";
import { routePublique } from "./routes-publiques";

describe("US-01 : accès aux routes publiques", () => {
  it("autorise les consultations et les routes de connexion", () => {
    expect(routePublique("/", "GET")).toBe(true);
    expect(routePublique("/projets/seed-project-kitchen", "GET")).toBe(true);
    expect(routePublique("/api/tarifs", "GET")).toBe(true);
    expect(routePublique("/connexion/sso-callback", "GET")).toBe(true);
  });
  it("ne rend pas publiques les écritures et les routes privées", () => {
    expect(routePublique("/projets", "POST")).toBe(false);
    expect(routePublique("/api/projets", "POST")).toBe(false);
    expect(routePublique("/compte", "GET")).toBe(false);
    expect(routePublique("/admin", "GET")).toBe(false);
    expect(routePublique("/api/projets/prive", "GET")).toBe(false);
    expect(routePublique("/projets/nouveau", "GET")).toBe(false);
  });
  it("permet le futur webhook Stripe sans session utilisateur, sur sa route exacte", () => {
    expect(routePublique("/api/webhooks/stripe", "POST")).toBe(true);
    expect(routePublique("/api/webhooks/stripe/autre", "POST")).toBe(false);
    expect(routePublique("/api/webhooks/stripe", "GET")).toBe(false);
  });
});
