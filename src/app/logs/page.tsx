import { LogExplorer } from "@/components/log-explorer";

export const metadata = {
  title: "Log Explorer — Tracer",
  description: "Inspect and filter application logs locally with Tracer Log Explorer.",
};

export default function LogsPage() {
  return <LogExplorer />;
}
