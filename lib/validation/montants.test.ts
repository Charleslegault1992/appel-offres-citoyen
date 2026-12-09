import { describe, expect, it } from "vitest";
import { montantEnCentsSchema } from "./montants";

describe("RM-04 : conversion des montants en cents", () => {
  it("convertit les dollars en cents", () => {
    expect(montantEnCentsSchema.parse("25")).toBe(2500);
  });

  it("accepte les décimales", () => {
    expect(montantEnCentsSchema.parse("19.99")).toBe(1999);
    expect(montantEnCentsSchema.parse("19,99")).toBe(1999);
    expect(montantEnCentsSchema.parse("25,9")).toBe(2590);
  });

  it("refuse les montants invalides", () => {
    for (const montant of ["", "abc", "-5", "0", "1.999", "1e5", "99999999"]) {
      expect(montantEnCentsSchema.safeParse(montant).success).toBe(false);
    }
  });
});
