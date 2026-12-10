"use client";

import styles from "./formulaire.module.css";
import SelectionPhotos from "./SelectionPhotos";
import { useActionState } from "react";

export type EtatFormulaire = {
  message?: string;
  erreurs?: {
    title?: string[];
    description?: string[];
    region?: string[];
    budget?: string[];
    images?: string[];
  };
};

type Props = {
  action: (etat: EtatFormulaire, formData: FormData) => Promise<EtatFormulaire>;
  projet?: {
    title: string;
    description: string;
    region: string;
    budgetCents: number;
    images: {
      id: string;
      url: string;
    }[];
  };
};

export default function FormulaireProjet({ action, projet }: Props) {
  const [etat, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className={`card ${styles.formulaire}`}>
      <div>
        <label htmlFor="title">Titre du projet</label>
        <input
          id="title"
          name="title"
          type="text"
          defaultValue={projet?.title}
          required
        />
        <p role="alert">{etat.erreurs?.title?.[0]}</p>
      </div>

      <div>
        <label htmlFor="description">Description des travaux</label>
        <textarea
          id="description"
          name="description"
          defaultValue={projet?.description}
          required
        />
        <p role="alert">{etat.erreurs?.description?.[0]}</p>
      </div>

      <div>
        <label htmlFor="region">Région</label>
        <input
          id="region"
          name="region"
          type="text"
          defaultValue={projet?.region}
          required
        />
        <p role="alert">{etat.erreurs?.region?.[0]}</p>
      </div>

      <div>
        <label htmlFor="budget">Budget maximal ($)</label>
        <input
          id="budget"
          name="budget"
          type="number"
          min="0.01"
          step="0.01"
          defaultValue={projet ? projet.budgetCents / 100 : undefined}
          required
        />
        <p role="alert">{etat.erreurs?.budget?.[0]}</p>
      </div>

      <fieldset>
        <legend>Photos facultatives</legend>

        <SelectionPhotos imagesExistantes={projet?.images} />

        <small>
          Maximum 3 photos de 1 Mo chacune. Formats JPEG, PNG et WEBP.
        </small>

        <p role="alert">{etat.erreurs?.images?.[0]}</p>
      </fieldset>

      <p role="alert">{etat.message}</p>

      <button type="submit" disabled={pending}>
        {pending ?
          "Enregistrement en cours..."
        : projet ?
          "Enregistrer les modifications"
        : "Publier le projet"}
      </button>
    </form>
  );
}
