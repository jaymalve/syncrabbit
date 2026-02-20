import { auth } from "@clerk/nextjs/server";
import { UserButton } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { ProjectList } from "@/components/project-list";

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  return (
    <main className="container grid">
      <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0 }}>Dashboard</h1>
          <p className="muted" style={{ marginBottom: 0 }}>
            Manage project lifecycle and pipeline controls.
          </p>
        </div>
        <UserButton />
      </div>
      <ProjectList />
    </main>
  );
}
