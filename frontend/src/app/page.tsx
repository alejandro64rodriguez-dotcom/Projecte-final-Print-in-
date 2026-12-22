import { AuthModal } from "../features/auth/components/auth-modal";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8">
      <h1 className="text-4xl font-bold">
        Printin
      </h1>

      <AuthModal />
    </main>
  );
}