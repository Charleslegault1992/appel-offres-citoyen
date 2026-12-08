import Link from "next/link";
import { listerProjetsOuverts } from "@/lib/services/projet";
import { filtresProjetsSchema } from "@/lib/validation/projets";

export const dynamic = "force-dynamic";

const dollarsCanadiens = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });

const dateFr = new Intl.DateTimeFormat("fr-CA", { dateStyle: "long" });

/** Régions connues dans le seed — extensible au besoin. */
const REGIONS = ["Laval", "Montréal", "Québec", "Sherbrooke", "Gatineau"];

export default async function ProjetsPage({
  searchParams,
}: {
  searchParams: Promise<{ region?: string | string[] }>;
}) {
  const params = await searchParams;
  const resultat = filtresProjetsSchema.safeParse({ region: params.region });
  if (!resultat.success) {
    return <main><h1>Projets ouverts</h1><p>Filtre de région invalide.</p><Link href="/projets">Afficher tous les projets</Link></main>;
  }
  const { region } = resultat.data;
  const projets = await listerProjetsOuverts(resultat.data);

  return (
    <main>
      <h1>Projets ouverts</h1>

      <nav aria-label="Filtrer par région" style={{ marginBottom: "1.5rem" }}>
        <Link href="/projets" style={{ marginRight: "0.75rem", fontWeight: !region ? "bold" : "normal" }}>
          Toutes
        </Link>
        {REGIONS.map((r) => (
          <Link
            key={r}
            href={`/projets?region=${encodeURIComponent(r)}`}
            style={{ marginRight: "0.75rem", fontWeight: region === r ? "bold" : "normal" }}
          >
            {r}
          </Link>
        ))}
      </nav>

      {projets.length === 0 ? (
        <p>Aucun projet ouvert pour le moment.</p>
      ) : (
        <ul className="cards">
          {projets.map((projet) => (
            <li className="card" key={projet.id}>
              <h2 style={{ margin: "0 0 0.5rem" }}>
                <Link href={`/projets/${projet.id}`}>{projet.title}</Link>
              </h2>
              <p>Région : {projet.region}</p>
              <p>Budget max. : {dollarsCanadiens.format(projet.budgetCents / 100)}</p>
              <p>{projet._count.bids} soumission{projet._count.bids !== 1 ? "s" : ""}</p>
              <p style={{ fontSize: "0.875rem", color: "#666" }}>
                Date limite : {dateFr.format(projet.expiresAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
