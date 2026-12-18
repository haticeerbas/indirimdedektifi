"use client";

import { ErrorView } from "@/components/error-view";
import "./globals.css";

// Kök yerleşimin kendisi hata verirse Next.js bunu gösterir; kendi <html>/<body> etiketlerini içermelidir.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="tr">
      <body>
        <ErrorView error={error} />
      </body>
    </html>
  );
}
