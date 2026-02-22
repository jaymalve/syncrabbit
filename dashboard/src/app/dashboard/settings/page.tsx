import { PageHeader } from "@/components/page-header";

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Account and workspace settings."
      />
      <div className="mx-auto max-w-[900px] px-6 py-6">
        <div className="rounded-md border border-white/10 bg-zinc-950 p-[18px]">
          <p className="text-zinc-500">Settings coming soon.</p>
        </div>
      </div>
    </>
  );
}
