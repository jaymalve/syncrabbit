import { auth as clerkAuth, currentUser } from "@clerk/nextjs/server";
import { ensureUserForClerk } from "./db";

export type AuthResult = {
  userId: string;
  mode: "clerk";
};

export type AuthFailureReason =
  | "clerk_not_configured"
  | "missing_clerk_session"
  | "user_sync_failed";

function isClerkConfigured(): boolean {
  return Boolean(process.env.CLERK_SECRET_KEY);
}

export async function resolveRequestUserWithReason(): Promise<
  | { ok: true; auth: AuthResult }
  | { ok: false; reason: AuthFailureReason }
> {
  if (!isClerkConfigured()) {
    return { ok: false, reason: "clerk_not_configured" };
  }

  try {
    const { userId: clerkUserId } = await clerkAuth();
    if (!clerkUserId) {
      return { ok: false, reason: "missing_clerk_session" };
    }

    const user = await currentUser();
    const primaryEmail = user?.emailAddresses.find(
      (e) => e.id === user.primaryEmailAddressId
    )?.emailAddress;

    const appUser = await ensureUserForClerk(
      clerkUserId,
      primaryEmail ?? `${clerkUserId}@clerk.local`
    );

    return { ok: true, auth: { userId: appUser.id, mode: "clerk" } };
  } catch (error) {
    console.error("[auth] failed to sync Clerk user into app database", error);
    return { ok: false, reason: "user_sync_failed" };
  }
}

export async function resolveRequestUser(): Promise<AuthResult | null> {
  const result = await resolveRequestUserWithReason();
  if (!result.ok) {
    return null;
  }
  return result.auth;
}
