import Link from "next/link";
import { z } from "zod";
import { obtenirExpirationSession } from "@/lib/services/checkout";

export const dynamic = "force-dynamic";

const sessionIdSchema = z.string().startsWith("cs_").min(10);

const formatHeure = new Intl.DateTimeFormat("fr-CA", {
  timeZone: "America/Toronto",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

interface AnnulationPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Page affichée quand l'utilisateur annule le paiement Stripe Checkout.
 * Affiche l'heure limite réelle d'expiration en America/Toronto.
 */
export default async function AnnulationPage({ searchParams }: AnnulationPageProps) {
  const params = await searchParams;
  const parsed = sessionIdSchema.safeParse(params.session_id);

  let heureLimite: string | null = null;
  if (parsed.success) {
    const expiresAt = await obtenirExpirationSession(parsed.data);
    if (expiresAt) {
      heureLimite = formatHeure.format(new Date(expiresAt * 1000));
    }
  }

  return (
    <main>
      <h1>Paiement annulé</h1>

      <div className="card">
        <p>
          Vous avez annulé le paiement. Aucun montant n&apos;a été prélevé.
        </p>
        <p>
          {heureLimite
            ? <>La session de paiement expire à <strong>{heureLimite}</strong> (heure de Montréal). Vous pouvez recommencer un achat à tout moment.</>
            : "La session de paiement expire automatiquement. Vous pouvez recommencer un achat à tout moment."}
        </p>
      </div>

      <div className="panier-actions">
        <Link href="/tarifs">Retour aux tarifs</Link>
        <Link href="/compte">Mon compte</Link>
      </div>
    </main>
  );
}
