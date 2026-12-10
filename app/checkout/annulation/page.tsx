import Link from "next/link";

/**
 * Page affichée quand l'utilisateur annule le paiement Stripe Checkout.
 * La commande PENDING sera automatiquement annulée à l'expiration
 * de la session Stripe (31 minutes après sa création).
 */
export default function AnnulationPage() {
  return (
    <main>
      <h1>Paiement annulé</h1>

      <div className="card">
        <p>
          Vous avez annulé le paiement. Aucun montant n&apos;a été prélevé.
        </p>
        <p>
          La session de paiement expire automatiquement après 31&nbsp;minutes.
          Vous pouvez recommencer un achat à tout moment.
        </p>
      </div>

      <div className="panier-actions">
        <Link href="/tarifs">Retour aux tarifs</Link>
        <Link href="/compte">Mon compte</Link>
      </div>
    </main>
  );
}
