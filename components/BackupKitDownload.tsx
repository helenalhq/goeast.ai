"use client";

import { backupKitSamplePath, type BackupKitSampleSource } from "@/lib/backup-kit";
import { logEvent } from "@/lib/analytics";

export default function BackupKitDownload({ source }: { source: BackupKitSampleSource }) {
  return <a href={backupKitSamplePath(source)} download onClick={() => logEvent("backup_kit_sample_clicked", { source })}
    className="inline-flex min-h-11 w-fit items-center rounded-lg bg-[#155548] px-4 py-2 text-sm font-bold text-white hover:bg-[#103d34] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]">
    Download free sample (PDF)
  </a>;
}
