import Image from "next/image";
import type { Project } from "./projects";
import { AlmunakhPreview } from "./previews/AlmunakhPreview";

const previews: Record<string, () => React.ReactNode> = { almunakh: AlmunakhPreview };

export function ProjectVisual({ project, sizes }: { project: Project; sizes: string }) {
  if (project.image)
    return (
      <Image
        src={project.image.src}
        alt={project.image.alt}
        fill
        sizes={sizes}
        className="object-cover"
        style={{ objectPosition: project.image.position ?? "center" }}
      />
    );
  const Preview = previews[project.id];
  return Preview ? <Preview /> : null;
}
