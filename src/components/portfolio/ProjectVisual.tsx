import Image from "next/image";
import type { Project } from "./projects";

export function ProjectVisual({ project, sizes }: { project: Project; sizes: string }) {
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
}
