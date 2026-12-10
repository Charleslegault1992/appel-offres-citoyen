"use client";

import { useRef, useState } from "react";

type Photo = {
  id: string;
  url: string;
  position: number;
};

export function GaleriePhotos({ images }: { images: Photo[] }) {
  const [selection, setSelection] = useState<Photo | null>(null);
  const dialogue = useRef<HTMLDialogElement>(null);

  return (
    <>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        {images.map((image) => (
          <button
            key={image.id}
            type="button"
            aria-label={`Agrandir la photo ${image.position + 1}`}
            onClick={() => {
              setSelection(image);
              dialogue.current?.showModal();
            }}
            style={{
              width: "300px",
              maxWidth: "100%",
              padding: 0,
              border: "none",
              background: "transparent",
              cursor: "zoom-in",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.url}
              alt={`Photo ${image.position + 1} du projet`}
              style={{
                display: "block",
                width: "100%",
                height: "220px",
                objectFit: "cover",
                borderRadius: "8px",
              }}
            />
          </button>
        ))}
      </div>

      <dialog
        ref={dialogue}
        aria-label="Photo agrandie"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            dialogue.current?.close();
          }
        }}
        style={{
          border: "none",
          borderRadius: "12px",
          padding: "12px",
          background: "#111827",
          maxWidth: "95vw",
          maxHeight: "95vh",
        }}
      >
        <button
          type="button"
          className="tarif-cta"
          onClick={() => dialogue.current?.close()}
          style={{
            display: "block",
            marginLeft: "auto",
            marginBottom: "12px",
          }}
        >
          Fermer ✕
        </button>

        {selection && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={selection.url}
            alt={`Photo ${selection.position + 1} du projet`}
            style={{
              display: "block",
              maxWidth: "85vw",
              maxHeight: "75vh",
              objectFit: "contain",
            }}
          />
        )}
      </dialog>
    </>
  );
}
