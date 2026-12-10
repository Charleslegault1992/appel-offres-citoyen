import Image from "next/image";
import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <div className="accueil-hero">
        <Image
          src="/logo-transparent.png"
          alt="Logo Appel d’offres citoyen"
          width={80}
          height={80}
          className="accueil-logo"
          priority
        />
        <h1>Appel d&apos;offres citoyen</h1>
      </div>
      <p>Publiez un projet résidentiel ou consultez les produits offerts aux entrepreneurs.</p>
      <div className="accueil-actions">
        <Link href="/catalogue" className="tarif-cta">Voir le catalogue</Link>
        <Link href="/projets" className="tarif-cta accueil-cta-secondary">Voir les projets ouverts</Link>
      </div>
    </main>
  );
}
