
"use client";

import { authClient } from "@/app/lib/auth-client";

export default function GoogleSignInButton() {
  async function handleGoogleSignIn() {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: "/workspace/dashboard",
    });
  }

  return (
    <button
      type="button"
      onClick={handleGoogleSignIn}
      className="flex w-full items-center justify-center gap-3 rounded-lg border border-gray-700 bg-gray-900 p-3 text-white hover:bg-gray-800"
    >
      <span className="font-bold">G</span>
      Continue with Google
    </button>
  );
}
