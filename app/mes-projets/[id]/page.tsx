import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AttributionError,
  listerOffresDuProjet,
} from "@/lib/services/attribution";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { projetIdSchema } from "@/lib/validation/projets";
import { BoutonAttribuer } from "./BoutonAttribuer";
import { obtenirProjetModifiable } from "@/lib/services/projet";
import { BoutonFermer } from "./BoutonFermer";

const dollarsCanadiens = new Intl.NumberFormat("fr-CA", {
  style: "currency",
  currency: "CAD",
});

const statutProjet = {
  DRAFT: "Brouillon",
  OPEN: "Ouvert",
  AWARDED: "Attribué",
  CLOSED: "Fermé",
  EXPIRED: "Expiré",
} as const;

const statutOffre = {
  SUBMITTED: "Reçue",
  ACCEPTED: "Acceptée",
  REJECTED: "Refusée",
  WITHDRAWN: "Retirée",
} as const;

/**
 * US-08 et US-09 : le citoyen propriétaire compare les offres reçues et en choisit une.
 * Page privée : proxy.ts exige une session Clerk, et le service vérifie la propriété (RM-09, ENF-06).
 */
export default async function MesProjetOffresPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const resultat = projetIdSchema.safeParse(id);
  if (!resultat.success) notFound();

  const utilisateur = await obtenirUtilisateurCourant();
  if (!utilisateur) redirect("/inscription/choix-role");
  if (utilisateur.role !== "CITIZEN") notFound();

  let donnees;
  try {
    donnees = await listerOffresDuProjet({
      citizenId: utilisateur.id,
      projectId: resultat.data,
    });
  } catch (erreur) {
    // Projet inexistant ou d'un autre citoyen : même réponse, pour ne rien révéler.
    if (erreur instanceof AttributionError) notFound();
    throw erreur;
  }
  const { projet, offres } = donnees;
  const ouvert = projet.status === "OPEN";

  const modifiable = await obtenirProjetModifiable(utilisateur.id, projet.id);

  return (
    <main>
      {/* Pas de lien vers /projets/[id] : cette page publique répond 404 pour un projet attribué ou expiré. */}
      <Link
        href="/projets"
        style={{ display: "inline-block", marginBottom: "1rem" }}
      >
        ← Retour aux projets
      </Link>

      <h1>Offres reçues : {projet.title}</h1>
      {modifiable && (
        <Link href={`/mes-projets/${projet.id}/modifier`} className="tarif-cta">
          Modifier mon projet
        </Link>
      )}

      <p>
        Statut : <strong>{statutProjet[projet.status]}</strong> · Budget maximal
        : <strong>{dollarsCanadiens.format(projet.budgetCents / 100)}</strong>
      </p>

      {projet.status === "AWARDED" && (
        <p role="status">
          Vous avez attribué ce projet. Les autres offres ont été refusées.
        </p>
      )}

      {offres.length === 0 ?
        <p>
          Aucune offre reçue pour l&apos;instant.
          {ouvert &&
            " Les entrepreneurs vérifiés peuvent soumissionner tant que le projet est ouvert."}
        </p>
      : <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <caption style={{ textAlign: "left", marginBottom: "0.5rem" }}>
            {offres.length} offre{offres.length > 1 ? "s" : ""}, de la moins
            chère à la plus chère
          </caption>
          <thead>
            <tr style={{ textAlign: "left" }}>
              <th>Entrepreneur</th>
              <th>Prix total</th>
              <th>Disponibilité</th>
              <th>Conditions</th>
              <th>Statut</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {offres.map((offre) => (
              <tr
                key={offre.id}
                style={{ borderTop: "1px solid #ddd", verticalAlign: "top" }}
              >
                <td>
                  {offre.contractor.name}
                  <br />
                  <small>
                    {offre.contractor.contractorProfile?.specialty ??
                      "Spécialité non indiquée"}{" "}
                    · {offre.contractor.region}
                  </small>
                </td>
                <td>{dollarsCanadiens.format(offre.amountCents / 100)}</td>
                <td>{offre.availability}</td>
                <td>{offre.conditions ?? "—"}</td>
                <td>{statutOffre[offre.status]}</td>
                <td>
                  {ouvert && offre.status === "SUBMITTED" && (
                    <BoutonAttribuer
                      projectId={projet.id}
                      bidId={offre.id}
                      entrepreneur={offre.contractor.name}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      {(ouvert || projet.status === "DRAFT") && (
        <section style={{ marginTop: "2rem" }}>
          <hr />
          <BoutonFermer projectId={projet.id} />
        </section>
      )}
    </main>
  );
}
