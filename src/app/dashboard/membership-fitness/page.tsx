import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { memberProfiles, membershipFitness, users } from "@/db/schema";
import { canValidateMembershipFitness } from "@/lib/exco";
import { getExcoContext } from "@/lib/session";
import { FitnessForm } from "./fitness-form";
import { Select } from "@/components/portal/select";

export default async function MembershipFitnessPage({ searchParams }: { searchParams: Promise<{ member?: string }> }) {
  const { user, position } = await getExcoContext();
  if (!canValidateMembershipFitness(user.role, position)) redirect("/dashboard");

  const { member } = await searchParams;
  const members = await db.select({ id: users.id, name: memberProfiles.fullName, email: users.email })
    .from(memberProfiles).innerJoin(users, eq(users.id, memberProfiles.userId)).orderBy(asc(memberProfiles.fullName));
  const selected = members.find(({ id }) => id === member);
  const [result] = selected ? await db.select().from(membershipFitness)
    .where(eq(membershipFitness.userId, selected.id)).limit(1) : [];

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="ui-title">Membership fitness</h1>
      <form action="/dashboard/membership-fitness" className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 text-sm">
          Member
          <Select name="member" required defaultValue={selected?.id ?? ""} className="mt-1 block w-full rounded-lg border p-2">
            <option value="" disabled>Select a member</option>
            {members.map(({ id, name, email }) => <option key={id} value={id}>{name} ({email})</option>)}
          </Select>
        </label>
        <button type="submit" className="ui-btn bg-brand-blue text-white px-4 py-2 text-sm">Open scores</button>
      </form>
      {selected && <FitnessForm key={selected.id} userId={selected.id} name={selected.name} result={result} />}
    </div>
  );
}
