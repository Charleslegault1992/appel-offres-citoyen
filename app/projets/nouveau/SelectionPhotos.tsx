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

export default function SelectionPhotos() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<File[]>([]);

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
        {photos.map((photo, index) => (
          <div key={index}>
            <ApercuPhoto photo={photo} />

            <button type="button" onClick={() => retirerPhoto(index)}>
              Retirer
            </button>
          </div>
        ))}
      </div>

      <small>{photos.length}/3 photos sélectionnées</small>
    </>
  );
}
