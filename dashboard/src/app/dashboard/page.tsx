import { PageHeader } from "@/components/page-header";
import { ProjectList } from "@/components/project-list";
import { CreateProjectButton } from "@/components/create-project-dialog";

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Projects"
        description="Manage project lifecycle and pipeline controls."
        action={<CreateProjectButton />}
      />
      <div className="container">
        <ProjectList />
      </div>
    </>
  );
}
