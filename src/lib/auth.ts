import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, schema, type Db } from "@/lib/db";

function createAuth(db: Db) {
  return betterAuth({
    appName: "Threadshot",
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      // Set ALLOW_SIGNUPS=false once your own account exists, until the app
      // is opened to other sellers.
      disableSignUp: process.env.ALLOW_SIGNUPS === "false",
      minPasswordLength: 8,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days
    },
    // Lets Server Actions set auth cookies. Must be the last plugin.
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;

const globalForAuth = globalThis as unknown as { __threadshotAuth?: Promise<Auth> };

/** The auth instance is created lazily because the database is. */
export function getAuth(): Promise<Auth> {
  if (!globalForAuth.__threadshotAuth) {
    globalForAuth.__threadshotAuth = getDb()
      .then(createAuth)
      .catch((err) => {
        globalForAuth.__threadshotAuth = undefined;
        throw err;
      });
  }
  return globalForAuth.__threadshotAuth;
}

export type SessionUser = { id: string; name: string; email: string };

/** Current user, or null. Reads the request cookies, so render it inside <Suspense>. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
}

/** Current user, or a redirect to sign-in. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  return user;
}
