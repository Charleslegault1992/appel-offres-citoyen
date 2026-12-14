import Link from "next/link";
import { listerProduitsActifs } from "@/lib/services/catalogue";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import BoutonAjouterAuPanier from "@/app/panier/BoutonAjouterAuPanier";
import { disponibiliteProduit } from "@/lib/services/disponibilite";

export const dynamic = "force-dynamic";

const dollarsCanadiens = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });

export default async function CataloguePage() {
  const [produits, utilisateur] = await Promise.all([listerProduitsActifs(), obtenirUtilisateurCourant()]);

  return (
    <main>
      <h1>Catalogue</h1>
      {produits.length === 0 ? <p>Aucun produit n’est offert pour le moment.</p> : (
        <ul className="cards">
          {produits.map((produit) => {
            const disponibilite = disponibiliteProduit(produit);
            return (
              <li className="card" key={produit.id}>
                <h2>{produit.name}</h2>
                {produit.prices.map((prix) => (
                  <p key={prix.id}>{dollarsCanadiens.format(prix.amountCents / 100)}{prix.interval === "MONTH" ? " par mois" : ""}</p>
                ))}
                {/* L2-A5 : disponibilité déduite de la base (pas de stock pour un crédit numérique). */}
                <p className="tarif-description">{disponibilite.message}</p>
                {/* L2-A5 : l'ajout passe par le panier enregistré en base. */}
                {disponibilite.ajoutPermis && (utilisateur?.role === "CONTRACTOR" ? (
                  <BoutonAjouterAuPanier produit={produit.code} label="Ajouter au panier" />
                ) : !utilisateur ? (
                  <Link href="/connexion" className="tarif-cta">Se connecter pour acheter</Link>
                ) : null)}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
