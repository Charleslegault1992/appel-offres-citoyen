import { NextResponse } from "next/server";
import { listerTarifsAvecTaxes } from "@/lib/services/tarifs";

/**
 * GET /api/tarifs — retourne les produits actifs avec taxes QC.
 */
export async function GET() {
  const tarifs = await listerTarifsAvecTaxes();
  return NextResponse.json(tarifs);
}
