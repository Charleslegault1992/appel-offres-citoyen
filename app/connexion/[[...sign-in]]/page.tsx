import { SignIn } from "@clerk/nextjs";

export default function ConnexionPage() {
  return (
    <main className="auth-page">
      <SignIn path="/connexion" />
    </main>
  );
}
