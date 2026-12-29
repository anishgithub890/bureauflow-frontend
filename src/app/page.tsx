import { redirect } from "next/navigation";
import { organizationPath } from "@/lib/sections";
import { requireMe } from "@/server/page-access";

/** Sends the user to the place where they can start working. */
export default async function HomePage() {
  const { organizations } = await requireMe();
  const [first] = organizations;
  if (!first) redirect("/onboarding");
  redirect(organizations.length === 1 ? organizationPath(first.slug) : "/organizations");
}
