import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import LoginForm from "@/components/forms/login-form";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/auth";

export default async function AuthEntryPage() {
  const sessionToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (verifySessionToken(sessionToken)) redirect("/dashboard");
  return <LoginForm />;
}
