import { PageHeader } from "@/components/page-header";
import { ProjectDetail } from "@/components/project-detail";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="min-h-screen lg:grid lg:h-screen lg:grid-rows-[auto_1fr] lg:overflow-hidden">
      <PageHeader
        title="Project Console"
        description="Monitor status, run lifecycle actions, and verify usage."
        breadcrumbs={[{ label: "Projects", href: "/dashboard" }, { label: id }]}
      />
      <div className="mx-auto w-full max-w-[900px] px-6 py-6 lg:flex lg:h-full lg:overflow-hidden lg:px-6 lg:pb-3 lg:pt-2">
        <ProjectDetail projectId={id} />
      </div>
    </div>
  );
}
