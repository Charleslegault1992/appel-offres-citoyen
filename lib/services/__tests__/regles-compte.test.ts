import { describe, it, expect } from "vitest";
import { creditUtilisable } from "../regles-compte";

const maintenant = new Date("2026-12-09T12:00:00Z");

describe("L2-A13 RM-11 creditUtilisable", () => {
  it("compte un crédit acheté à l'unité, sans date d'expiration", () => {
    expect(creditUtilisable({ status: "AVAILABLE", expiresAt: null }, maintenant)).toBe(true);
  });

  it("compte un crédit Pro dont la période n'est pas finie", () => {
    expect(creditUtilisable({ status: "AVAILABLE", expiresAt: new Date("2026-12-18T00:00:00Z") }, maintenant)).toBe(true);
  });

  it("RM-11 : ne compte pas un crédit Pro dont la période est finie, même encore AVAILABLE", () => {
    expect(creditUtilisable({ status: "AVAILABLE", expiresAt: new Date("2026-12-01T00:00:00Z") }, maintenant)).toBe(false);
  });

  it("ne compte pas un crédit dont l'expiration tombe exactement maintenant", () => {
    expect(creditUtilisable({ status: "AVAILABLE", expiresAt: maintenant }, maintenant)).toBe(false);
  });

  it("ne compte pas un crédit USED, EXPIRED ou REFUNDED", () => {
    expect(creditUtilisable({ status: "USED", expiresAt: null }, maintenant)).toBe(false);
    expect(creditUtilisable({ status: "EXPIRED", expiresAt: null }, maintenant)).toBe(false);
    expect(creditUtilisable({ status: "REFUNDED", expiresAt: null }, maintenant)).toBe(false);
  });
});
