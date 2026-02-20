import { auth as clerkAuth, currentUser } from "@clerk/nextjs/server";
import { ensureUserForClerk } from "./db";

export type AuthResult = {
  userId: string;
  mode: "clerk";
};

function isClerkConfigured(): boolean {
  return Boolean(process.env.CLERK_SECRET_KEY);
}

export async function resolveRequestUser(): Promise<AuthResult | null> {
  if (!isClerkConfigured()) {
    return null;
  }

  try {
    const { userId: clerkUserId } = await clerkAuth();
    if (!clerkUserId) return null;

    const user = await currentUser();
    const primaryEmail = user?.emailAddresses.find(
      (e) => e.id === user.primaryEmailAddressId
    )?.emailAddress;

    const appUser = await ensureUserForClerk(
      clerkUserId,
      primaryEmail ?? `${clerkUserId}@clerk.local`
    );

    return { userId: appUser.id, mode: "clerk" };
  } catch {
    return null;
  }
}
