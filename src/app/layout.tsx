import type { Metadata } from "next";
import { IncidentManagementProvider } from "@/components/incident-management-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tracer — Incident Intelligence",
  description: "Investigate incidents, connect service signals, and find root causes faster with Tracer.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <IncidentManagementProvider>{children}</IncidentManagementProvider>
      </body>
    </html>
  );
}
