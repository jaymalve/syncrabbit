import { PageHeader } from "@/components/page-header";
import { ProjectDetail } from "@/components/project-detail";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <>
      <PageHeader
        title="Project Detail"
        breadcrumbs={[
          { label: "Projects", href: "/dashboard" },
          { label: id },
        ]}
      />
      <div className="container">
        <ProjectDetail projectId={id} />
      </div>
    </>
  );
}
