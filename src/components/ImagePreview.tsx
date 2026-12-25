import { useEffect, useRef } from "react";
import { Expand, X } from "lucide-react";

export function ImagePreview({
  src,
  alt,
  className = "",
  eager = false,
}: {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const unlock = () => {
      document.body.style.overflow = "";
    };
    dialog.addEventListener("close", unlock);
    return () => {
      dialog.removeEventListener("close", unlock);
      unlock();
    };
  }, []);

  const open = () => {
    dialogRef.current?.showModal();
    document.body.style.overflow = "hidden";
  };

  return (
    <>
      <button
        type="button"
        className={`image-preview ${className}`}
        onClick={open}
        aria-label={`Enlarge image: ${alt}`}
      >
        <img
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
        />
        <span className="image-expand" aria-hidden="true">
          <Expand size={16} />
        </span>
      </button>
      <dialog
        ref={dialogRef}
        className="image-dialog"
        aria-label={alt}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        <div className="image-dialog-content">
          <button
            type="button"
            className="icon-button image-dialog-close"
            aria-label="Close image"
            onClick={() => dialogRef.current?.close()}
          >
            <X size={20} />
          </button>
          <img src={src} alt={alt} loading="lazy" />
          <p>{alt}</p>
        </div>
      </dialog>
    </>
  );
}
