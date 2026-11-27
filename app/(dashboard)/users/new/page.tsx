import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AddUserForm from "@/components/forms/add-user-form";
import { getSessionEmail, SESSION_COOKIE_NAME } from "@/lib/auth/auth";
import { findUserByEmail } from "@/lib/server/users";

export default async function Page() {
  const sessionEmail = getSessionEmail((await cookies()).get(SESSION_COOKIE_NAME)?.value);
  if (!sessionEmail) redirect("/");

  const user = await findUserByEmail(sessionEmail);
  if (user?.role !== "Super Admin") redirect("/dashboard");

  return <AddUserForm />;
}
