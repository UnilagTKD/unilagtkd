import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ResourcesContent } from "@/components/resources-content";
import { TerminologyContent } from "@/components/terminology-content";
import { PoomsaeVideoCards } from "@/components/poomsae-video-cards";
import { SafetyProtocols } from "@/components/safety-protocols";
import { KUKKIWON_CHANNEL_URL, KUKKIWON_POOMSAE_PLAYLIST_ID, SAFETY_RED_FLAGS } from "@/lib/constants";

export default async function DashboardResourcesPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold text-brand-black">Resources</h1>
      <p className="text-sm text-zinc-500">
        History, philosophy, dojang etiquette, safety protocols, and conduct
        expectations every member should know.
      </p>

      <ResourcesContent />

      <section id="terminology" className="mt-12 scroll-mt-6">
        <h2 className="text-xl font-bold text-brand-black">Terminology</h2>
        <p className="mt-1 text-sm text-zinc-500">Common Korean terms used in the dojang.</p>
        <TerminologyContent />
      </section>

      <section id="poomsae" className="mt-12 scroll-mt-6">
        <h2 className="text-xl font-bold text-brand-black">Poomsae</h2>
        <p className="mt-1 text-sm text-zinc-500">Recognized forms from Taegeuk Il Jang through black-belt Yudanja patterns.</p>
        <div className="mt-6"><PoomsaeVideoCards /></div>
        <p className="mt-6 text-sm text-zinc-500">
          For official demonstrations, visit Kukkiwon&apos;s{" "}
          <a href={`https://www.youtube.com/playlist?list=${KUKKIWON_POOMSAE_PLAYLIST_ID}`} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-blue hover:underline">Poomsae playlist</a>{" "}
          on their <a href={KUKKIWON_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-blue hover:underline">official YouTube channel</a>.
        </p>
      </section>

      <section id="injury-safety" className="mt-12 scroll-mt-6">
        <h2 className="text-xl font-bold text-brand-black">Injury &amp; Safety</h2>
        <p className="mt-1 text-sm text-zinc-500">What to do when someone gets hurt in the dojang.</p>
        <div className="mt-6 rounded-xl border border-black/10 bg-white p-5 text-sm leading-relaxed text-zinc-600">
          <p><span className="font-semibold text-brand-black">P.E.A.C.E.</span> covers the first few days after a soft-tissue injury, then <span className="font-semibold text-brand-black">L.O.V.E.</span> guides rehabilitation. R.I.C.E.R. is included as older vocabulary; where it conflicts with current guidance, follow P.E.A.C.E.</p>
        </div>
        <div className="mt-6"><SafetyProtocols /></div>
        <div className="mt-8 rounded-xl border border-brand-red/30 bg-brand-red/5 p-5">
          <h3 className="font-bold text-brand-red">Stop and escalate immediately</h3>
          <ul className="mt-3 space-y-2 text-sm text-zinc-700">{SAFETY_RED_FLAGS.map((flag, index) => <li key={index} className="flex gap-2"><span className="font-bold text-brand-red">!</span><span>{flag}</span></li>)}</ul>
        </div>
      </section>
    </div>
  );
}
