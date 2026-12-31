import Link from "next/link";
import { getKitConfig } from "@/lib/backup-kit-access";
import BackupKitDownload from "./BackupKitDownload";
import { BACKUP_KIT_PATH, BACKUP_KIT_PRICE, BACKUP_KIT_TITLE, type BackupKitSampleSource } from "@/lib/backup-kit";

export default function BackupKitFeature({ source }: { source: Exclude<BackupKitSampleSource, "kit_page"> }) {
  const live=getKitConfig()?.mode==="prod";
  const id = "airport-rail-backup-kit-" + source;
  return <section aria-labelledby={id} className="overflow-hidden rounded-2xl border border-[#bfd3c7] bg-[#edf5ef] p-5 sm:p-6">
    <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto]">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.13em] text-[#2c5950]">Featured offline travel tool · 3-page free sample</p>
        <h2 id={id} className="mt-2 font-serif text-2xl font-bold leading-tight text-[#12352e]">{BACKUP_KIT_TITLE}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#334e46]">A train is delayed, your airport transfer changes, or your phone is offline. Keep the key station checks, backup decisions and Chinese phrases in one printable PDF.</p>
        <p className="mt-2 text-sm text-[#405b4b]"><strong>Free sample now.</strong> {live?<>Complete 17-page kit · {BACKUP_KIT_PRICE} one-time; download after payment.</>:<>17-page full kit planned at {BACKUP_KIT_PRICE} one-time; checkout not yet open.</>}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <BackupKitDownload source={source}/>
          <Link href={BACKUP_KIT_PATH} className="inline-flex min-h-11 items-center rounded px-1 text-sm font-semibold text-[#155548] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]">Explore the backup kit</Link>
        </div>
      </div>
      <div aria-hidden="true" className="hidden w-40 rotate-2 rounded-lg border border-[#b3c6b6] bg-white p-3 shadow-md sm:block">
        <p className="border-b border-[#bdd2c1] pb-2 text-[10px] font-bold tracking-widest text-[#155548]">GOEAST · OFFLINE</p>
        <p className="mt-3 font-serif text-lg font-bold leading-tight text-[#12352e]">Airport &amp; rail<br/>backup kit</p>
        <div className="mt-3 space-y-2">
          {["Confirm station", "Check ticket", "Plan a fallback"].map(item => (
            <div key={item} className="flex items-center gap-1.5 text-[10px] text-[#405b4b]">
              <span className="size-3 rounded-sm border border-[#5e8a7e]"/>{item}
            </div>))}
        </div>
        <p className="mt-3 border-t border-[#bdd2c1] pt-2 text-[10px] font-semibold text-[#155548]">PDF · SAMPLE</p>
      </div>
    </div>
  </section>;
}
