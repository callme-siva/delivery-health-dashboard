import Link from "next/link";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="mx-auto flex max-w-xl flex-col items-start gap-4 px-4 py-20 sm:px-6">
        <p className="num text-sm text-muted-foreground">404</p>
        <h1 className="text-2xl font-bold tracking-tight">This page doesn&apos;t exist</h1>
        <p className="text-muted-foreground">The link may be old or mistyped. The dashboard and its sample organisations are on the home page.</p>
        <Link href="/" className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          Go to the dashboard
        </Link>
      </main>
      <Footer />
    </>
  );
}
