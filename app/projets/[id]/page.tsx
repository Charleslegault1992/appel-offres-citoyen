import Link from "next/link";
import { notFound } from "next/navigation";
import { estProprietaireDuProjet } from "@/lib/services/attribution";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { obtenirProjet } from "@/lib/services/projet";
import { projetIdSchema } from "@/lib/validation/projets";
import { FormulaireSoumission } from "./FormulaireSoumission";

const dollarsCanadiens = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });

const dateFr = new Intl.DateTimeFormat("fr-CA", { dateStyle: "long" });

export default async function ProjetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const resultat = projetIdSchema.safeParse(id);
  if (!resultat.success) notFound();
  const projet = await obtenirProjet(resultat.data);

  if (!projet) notFound();

  // Le lien vers les offres n'apparaît que pour le citoyen qui a publié le projet (RM-09).
  // La page /mes-projets/[id] revérifie la propriété côté serveur (ENF-06).
  const utilisateur = await obtenirUtilisateurCourant();
  const proprietaire =
    utilisateur?.role === "CITIZEN" &&
    (await estProprietaireDuProjet({ citizenId: utilisateur.id, projectId: projet.id }));

  return (
    <main>
      <Link href="/projets" style={{ display: "inline-block", marginBottom: "1rem" }}>
        ← Retour aux projets
      </Link>

      <h1>{projet.title}</h1>

      {proprietaire && (
        <p>
          <Link href={`/mes-projets/${projet.id}`}>Voir les offres reçues et attribuer le projet →</Link>
        </p>
      )}

      <dl style={{ lineHeight: 1.8 }}>
        <dt><strong>Région</strong></dt>
        <dd>{projet.region}</dd>

        <dt><strong>Budget maximal</strong></dt>
        <dd>{dollarsCanadiens.format(projet.budgetCents / 100)}</dd>

        <dt><strong>Publié par</strong></dt>
        <dd>{projet.citizen.name} ({projet.citizen.region})</dd>

        <dt><strong>Date limite</strong></dt>
        <dd>{dateFr.format(projet.expiresAt)}</dd>

        <dt><strong>Soumissions reçues</strong></dt>
        <dd>{projet._count.bids}</dd>
      </dl>

      <h2>Description</h2>
      <p>{projet.description}</p>

      {/* US-07 : seul un entrepreneur voit le formulaire. Le service revérifie tout côté serveur (ENF-06). */}
      <h2>Déposer une offre</h2>
      {utilisateur?.role === "CONTRACTOR" ? (
        <FormulaireSoumission projectId={projet.id} budget={dollarsCanadiens.format(projet.budgetCents / 100)} />
      ) : proprietaire ? (
        <p>Vous avez publié ce projet : les entrepreneurs y déposent leurs offres.</p>
      ) : (
        <p>
          <Link href="/connexion">Connectez-vous en tant qu&apos;entrepreneur</Link> pour déposer une offre.
        </p>
      )}

      {projet.images.length > 0 && (
        <>
          <h2>Photos</h2>
          <ul style={{ display: "flex", gap: "1rem", listStyle: "none", padding: 0 }}>
            {projet.images.map((img) => (
              <li key={img.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={`Photo ${img.position + 1} du projet`}
                  style={{ maxWidth: "300px", borderRadius: "0.5rem" }}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
