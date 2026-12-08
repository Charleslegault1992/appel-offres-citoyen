"use client";

import { useActionState } from "react";

export type EtatFormulaire = {
  message?: string;
  erreurs?: {
    title?: string[];
    description?: string[];
    region?: string[];
    budgetCents?: string[];
  };
};

type Props = {
  action: (etat: EtatFormulaire, formData: FormData) => Promise<EtatFormulaire>;
};

export default function FormulaireProjet({ action }: Props) {
  const [etat, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="card">
      <div>
        <label htmlFor="title">Titre du projet</label>
        <input id="title" name="title" type="text" required />
        <p role="alert">{etat.erreurs?.title?.[0]}</p>
      </div>

      <div>
        <label htmlFor="description">Description des travaux</label>
        <textarea id="description" name="description" required />
        <p role="alert">{etat.erreurs?.description?.[0]}</p>
      </div>

      <div>
        <label htmlFor="region">Région</label>
        <input id="region" name="region" type="text" required />
        <p role="alert">{etat.erreurs?.region?.[0]}</p>
      </div>

      <div>
        <label htmlFor="budgetCents">Budget maximal ($)</label>
        <input
          id="budgetCents"
          name="budgetCents"
          type="number"
          min="0.01"
          step="0.01"
          required
        />
        <p role="alert">{etat.erreurs?.budgetCents?.[0]}</p>
      </div>

      <p role="alert">{etat.message}</p>

      <button type="submit" disabled={pending}>
        {pending ? "Publication en cours..." : "Publier le projet"}
      </button>
    </form>
  );
}
