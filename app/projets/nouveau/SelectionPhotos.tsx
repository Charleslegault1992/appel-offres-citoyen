"use client";

import { useState, useRef, useEffect } from "react";

function ApercuPhoto({ photo }: { photo: File }) {
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(photo);

    if (imageRef.current) {
      imageRef.current.src = url;
    }

    return () => URL.revokeObjectURL(url);
  }, [photo]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imageRef}
      alt={photo.name}
      style={{
        width: "100%",
        height: "110px",
        objectFit: "cover",
        borderRadius: "8px",
      }}
    />
  );
}

type PhotoExistante = {
  id: string;
  url: string;
};

const aucunePhoto: PhotoExistante[] = [];

export default function SelectionPhotos({
  imagesExistantes = aucunePhoto,
}: {
  imagesExistantes?: PhotoExistante[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [conservees, setConservees] = useState(imagesExistantes);

  useEffect(() => {
    const formulaire = inputRef.current?.form;

    function reinitialiser() {
      setPhotos([]);
      setConservees(imagesExistantes);
    }

    formulaire?.addEventListener("reset", reinitialiser);

    return () => {
      formulaire?.removeEventListener("reset", reinitialiser);
    };
  }, [imagesExistantes]);

  function retirerPhoto(index: number) {
    const nouvellesPhotos = photos.filter((_, i) => i !== index);

    const transfert = new DataTransfer();

    nouvellesPhotos.forEach((photo) => {
      transfert.items.add(photo);
    });

    if (inputRef.current) {
      inputRef.current.files = transfert.files;
    }

    setPhotos(nouvellesPhotos);
  }

  return (
    <>
      <input
        ref={inputRef}
        id="photos"
        name="photos"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={(e) => setPhotos(Array.from(e.target.files ?? []))}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "10px",
          marginTop: "12px",
        }}
      >
        {conservees.map((image) => (
          <div key={image.id}>
            <input
              type="hidden"
              name="photosConservees"
              value={image.id}
            />

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.url}
              alt="Photo existante du projet"
              style={{
                width: "100%",
                height: "110px",
                objectFit: "cover",
                borderRadius: "8px",
              }}
            />

            <button
              type="button"
              onClick={() =>
                setConservees((anciennes) =>
                  anciennes.filter((p) => p.id !== image.id),
                )
              }
            >
              Retirer
            </button>
          </div>
        ))}

        {photos.map((photo, index) => (
          <div key={index}>
            <ApercuPhoto photo={photo} />

            <button type="button" onClick={() => retirerPhoto(index)}>
              Retirer
            </button>
          </div>
        ))}
      </div>

      <small>
        {conservees.length + photos.length}/3 photos sélectionnées
      </small>

      {conservees.length + photos.length > 3 && (
        <p role="alert">Un maximum de 3 photos est autorisé.</p>
      )}
    </>
  );
}
