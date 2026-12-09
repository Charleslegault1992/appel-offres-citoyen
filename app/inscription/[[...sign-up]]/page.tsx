import { SignUp } from "@clerk/nextjs";

export default function InscriptionPage() {
  return (
    <main className="auth-page">
      <SignUp path="/inscription" />
    </main>
  );
}
