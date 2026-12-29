import { Dashboard } from "@/components/dashboard/Dashboard";
import { PageHeader } from "@/components/marble/primitives";

export default function StatuePage() {
  return (
    <>
      <PageHeader title="Your statue" kicker="The David" />
      <Dashboard />
    </>
  );
}
