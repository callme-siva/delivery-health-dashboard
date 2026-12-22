import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";

// useSearchParams needs a Suspense boundary on a prerendered page (Next.js docs: use-search-params).
export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <Header />
          <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6">
            <p className="text-sm text-muted-foreground" role="status">
              Loading the dashboard…
            </p>
          </main>
          <Footer />
        </>
      }
    >
      <Dashboard />
    </Suspense>
  );
}
