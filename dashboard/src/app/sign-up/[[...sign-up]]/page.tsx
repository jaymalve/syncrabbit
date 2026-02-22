import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <main className="mx-auto grid min-h-screen max-w-[1060px] place-items-start px-6 pt-12">
      <SignUp />
    </main>
  );
}
