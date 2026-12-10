interface ImagePlaceholderProps {
  caption?: string;
  aspectRatio?: string;
  className?: string;
}

export function ImagePlaceholder({
  caption = "Image — replace with final asset",
  aspectRatio = "4/5",
  className = "",
}: ImagePlaceholderProps) {
  return (
    <div
      className={`bg-cream-dark rounded-sm flex items-center justify-center ${className}`}
      style={{ aspectRatio }}
    >
      <span className="text-muted-light text-xs tracking-wide text-center px-4">
        {caption}
      </span>
    </div>
  );
}
