import Link from "next/link";
import { redirect } from "next/navigation";
import type { User } from "@prisma/client";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import {
  lireCompteCitoyen,
  lireCompteEntrepreneur,
} from "@/lib/services/compte";
import {
  libelleStatutAbonnement,
  libelleStatutCommande,
  libelleStatutOffre,
  libelleStatutProfilCompte,
  libelleStatutProjet,
} from "@/lib/services/regles-compte";

const dollarsCanadiens = new Intl.NumberFormat("fr-CA", {
  style: "currency",
  currency: "CAD",
});
const dateLongue = new Intl.DateTimeFormat("fr-CA", {
  dateStyle: "long",
  timeZone: "America/Toronto",
});

/**
 * L2-A13 (#35) : tableau de bord de l'utilisateur connecté.
 * Page privée : proxy.ts exige une session Clerk. Les données sont lues pour l'utilisateur
 * de la session seulement, et l'affichage dépend du rôle lu dans la base (ENF-06).
 */
export default async function ComptePage() {
  const utilisateur = await obtenirUtilisateurCourant();
  if (!utilisateur) redirect("/inscription/choix-role");

  return (
    <main className="compte">
      <h1>Bonjour {utilisateur.name}</h1>
      {utilisateur.role === "CITIZEN" && (
        <CompteCitoyen utilisateur={utilisateur} />
      )}
      {utilisateur.role === "CONTRACTOR" && (
        <CompteEntrepreneur utilisateur={utilisateur} />
      )}
      {utilisateur.role === "ADMIN" && (
        <section>
          <h2>Administration</h2>
          <ul>
            <li>
              <Link href="/admin/profils">Profils RBQ à vérifier</Link>
            </li>
            <li>
              <Link href="/admin/commandes">
                Commandes et statut de paiement
              </Link>
            </li>
          </ul>
        </section>
      )}
    </main>
  );
}

async function CompteCitoyen({ utilisateur }: { utilisateur: User }) {
  const projets = await lireCompteCitoyen(utilisateur.id);

  return (
    <section>
      <Link href="/projets/nouveau" className="tarif-cta">
        Publier un projet
      </Link>
      {projets.length === 0 ?
        <div className="card compte-vide">
          <p>
            <strong>Aucun projet publié</strong>
          </p>
        </div>
      : <ul className="cards">
          {projets.map((projet) => (
            <li key={projet.id} className="card">
              <h3 className="compte-titre-carte">
                <Link href={`/mes-projets/${projet.id}`}>{projet.title}</Link>
              </h3>
              <p>
                {projet.region} · Budget maximal :{" "}
                <strong>
                  {dollarsCanadiens.format(projet.budgetCents / 100)}
                </strong>
              </p>
              <p>
                <span className="compte-badge">
                  {libelleStatutProjet[projet.status]}
                </span>{" "}
                {projet._count.bids} offre{projet._count.bids > 1 ? "s" : ""}{" "}
                reçue{projet._count.bids > 1 ? "s" : ""}
              </p>
            </li>
          ))}
        </ul>
      }
    </section>
  );
}

async function CompteEntrepreneur({ utilisateur }: { utilisateur: User }) {
  const {
    profil,
    nombreCreditsDisponibles,
    abonnement,
    soumissions,
    commandes,
  } = await lireCompteEntrepreneur(utilisateur.id);
  // Une annulation n'a de sens que pour un abonnement encore en cours et pas déjà annulé pour la fin de période.
  const abonnementEnCours =
    abonnement !== null &&
    (abonnement.status === "ACTIVE" || abonnement.status === "PAST_DUE");

  return (
    <>
      <p className="compte-sous-titre">
        {profil ?
          <>
            Profil entrepreneur {libelleStatutProfilCompte[profil.status]} · RBQ{" "}
            {profil.rbqNumber} · <Link href="/profil">Voir mon profil</Link>
          </>
        : <>
            Profil entrepreneur incomplet :{" "}
            <Link href="/profil">fournir mon numéro RBQ</Link> pour pouvoir
            soumissionner.
          </>
        }
      </p>

      <div className="compte-resume">
        <div className="compte-credits">
          <p className="compte-credits-libelle">Crédits disponibles</p>
          <p className="compte-credits-nombre">{nombreCreditsDisponibles}</p>
          <Link href="/tarifs">Acheter des crédits</Link>
        </div>

        <div className="card">
          <h2 className="compte-titre-carte">Abonnement Pro</h2>
          {abonnement === null ?
            <p>
              Aucun abonnement. <Link href="/tarifs">Voir le forfait Pro</Link>
            </p>
          : <>
              <p>
                <span className="compte-badge">
                  {libelleStatutAbonnement[abonnement.status]}
                </span>
              </p>
              {abonnementEnCours && (
                <p>
                  {abonnement.cancelAtPeriodEnd ?
                    "Se termine le "
                  : "Prochain renouvellement : "}
                  {dateLongue.format(abonnement.periodEndAt)}
                </p>
              )}
              {abonnement.status === "PAST_DUE" && (
                <p>
                  Le dernier paiement a échoué. Vos crédits déjà payés restent
                  valides jusqu&apos;à la fin de la période.
                </p>
              )}
              {abonnementEnCours && !abonnement.cancelAtPeriodEnd && (
                <>
                  {/* L'annulation passe par Stripe : elle sera branchée au laboratoire 3. */}
                  <button type="button" disabled className="compte-annuler">
                    Annuler à la fin de la période
                  </button>
                  <p className="compte-note">
                    Disponible au laboratoire 3 (Stripe).
                  </p>
                </>
              )}
            </>
          }
        </div>
      </div>

      <section>
        <h2>Soumissions récentes</h2>
        {soumissions.length === 0 ?
          <div className="card compte-vide">
            <p>
              <strong>Aucune soumission récente</strong>
            </p>
            <p>Explorez les projets ouverts pour utiliser vos crédits.</p>
            <Link href="/projets" className="tarif-cta">
              Explorer les projets
            </Link>
          </div>
        : <table className="compte-table">
            <thead>
              <tr>
                <th>Projet</th>
                <th>Prix total</th>
                <th>Date</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {soumissions.map((offre) => (
                <tr key={offre.id}>
                  <td>
                    {/* La page publique d'un projet n'existe que tant qu'il est ouvert. */}
                    {offre.project.status === "OPEN" ?
                      <Link href={`/projets/${offre.project.id}`}>
                        {offre.project.title}
                      </Link>
                    : offre.project.title}
                  </td>
                  <td>{dollarsCanadiens.format(offre.amountCents / 100)}</td>
                  <td>{dateLongue.format(offre.createdAt)}</td>
                  <td>{libelleStatutOffre[offre.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      </section>

      <section>
        <h2>Historique d&apos;achats</h2>
        {commandes.length === 0 ?
          <div className="card compte-vide">
            <p>
              <strong>Aucun achat</strong>
            </p>
          </div>
        : <table className="compte-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Produit</th>
                <th>Total</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {commandes.map((commande) => (
                <tr key={commande.id}>
                  <td>{dateLongue.format(commande.createdAt)}</td>
                  <td>
                    {commande.items
                      .map(
                        (ligne) =>
                          `${ligne.productNameSnapshot} × ${ligne.quantity}`,
                      )
                      .join(", ")}
                  </td>
                  <td>{dollarsCanadiens.format(commande.totalCents / 100)}</td>
                  <td>{libelleStatutCommande[commande.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      </section>
    </>
  );
}
