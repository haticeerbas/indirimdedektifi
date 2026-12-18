"use client";

import { ErrorView } from "@/components/error-view";

export default function Error({ error }: { error: Error & { digest?: string } }) {
  return <ErrorView error={error} />;
}
