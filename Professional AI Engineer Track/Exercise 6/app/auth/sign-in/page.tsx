
import Link from "next/link";
import SignInForm from "@/app/components/auth/SignInForm";
import GoogleSignInButton from "@/app/components/auth/GoogleSignInButton";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f7f4] px-4 py-10 text-[#252923]">
  <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold">Welcome back</h1>
          <p className="mt-2 text-sm text-gray-400">
            Sign in to continue to AI Workspace.
          </p>
        </div>

        <SignInForm />

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-gray-700" />
          <span className="text-sm text-gray-500">OR</span>
          <div className="h-px flex-1 bg-gray-700" />
        </div>

        <GoogleSignInButton />

        <p className="mt-6 text-center text-sm text-gray-400">
          Don't have an account?{" "}
          <Link
            href="/auth/sign-up"
             className="font-medium text-gray-900 hover:underline"
          >
            Sign up
          </Link> 
        </p>
      </div>
    </main>
  );
}
