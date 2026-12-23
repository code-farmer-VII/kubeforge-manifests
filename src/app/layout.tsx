import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "KubeForge — Kubernetes Manifest Generator",
  description:
    "Generate production-ready Kubernetes Deployment, Service, ConfigMap, Secret, and Ingress YAML manifests. Export as a ZIP package or push directly to a new GitHub repository.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#080d17] font-sans text-[#edf2f9] antialiased selection:bg-blue-500/30 selection:text-blue-100">
        {children}
      </body>
    </html>
  );
}
