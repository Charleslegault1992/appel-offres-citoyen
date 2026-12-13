"use client";

import { useActionState } from "react";
import { modifierQuantiteAction, retirerDuPanierAction } from "./actions";

interface LigneDuPanierProps {
  code: string;
  nom: string;
  quantite: number;
  quantiteMax: number;
  prixUnitaire: string;
  sousTotal: string;
}

/** L2-A5 : une ligne du panier, avec sa quantité modifiable et un bouton pour la retirer. */
export default function LigneDuPanier({ code, nom, quantite, quantiteMax, prixUnitaire, sousTotal }: LigneDuPanierProps) {
  const [etatModif, modifier, modifEnCours] = useActionState(modifierQuantiteAction, null);
  const [etatRetrait, retirer, retraitEnCours] = useActionState(retirerDuPanierAction, null);
  const enCours = modifEnCours || retraitEnCours;
  const idQuantite = `quantite-${code}`;
  const erreur = etatModif?.erreur ?? etatRetrait?.erreur;

  return (
    <tr>
      <td>{nom}</td>
      <td>
        <form action={modifier} className="panier-quantite">
          <input type="hidden" name="produit" value={code} />
          <label htmlFor={idQuantite}>Quantité</label>
          <input
            id={idQuantite}
            name="quantite"
            type="number"
            min={1}
            max={quantiteMax}
            step={1}
            defaultValue={quantite}
            required
            disabled={enCours || quantiteMax === 1}
          />
          {quantiteMax > 1 && (
            <button type="submit" disabled={enCours}>
              {modifEnCours ? "…" : "Modifier"}
            </button>
          )}
        </form>
        {erreur && <p role="alert" className="panier-erreur">{erreur}</p>}
      </td>
      <td>{prixUnitaire}</td>
      <td>{sousTotal}</td>
      <td>
        <form action={retirer}>
          <input type="hidden" name="produit" value={code} />
          <button type="submit" className="panier-retirer" disabled={enCours} aria-label={`Retirer ${nom} du panier`}>
            {retraitEnCours ? "Retrait…" : "Retirer"}
          </button>
        </form>
      </td>
    </tr>
  );
}
