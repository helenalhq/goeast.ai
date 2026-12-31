// Public sample only. A paid edition must not be claimed as available before checkout is verified.
export const BACKUP_KIT_PATH = "/china-airport-rail-backup-kit";
export const BACKUP_KIT_SAMPLE = "/downloads/china-airport-rail-backup-kit-sample.pdf";
export const BACKUP_KIT_TITLE = "China Airport & Rail Backup Kit";
export const BACKUP_KIT_REVIEWED = "2026-12-31";
export const BACKUP_KIT_PRICE = "US$5.99";

/** Fixed public entry labels only. Never append a referrer, raw query or user identifier. */
export const BACKUP_KIT_SAMPLE_SOURCES = ["home", "travel_guide", "rail_guide", "arrival_hub", "arrival_city", "kit_page"] as const;
export type BackupKitSampleSource = (typeof BACKUP_KIT_SAMPLE_SOURCES)[number];
export function isBackupKitSampleSource(value: string): value is BackupKitSampleSource {
  return BACKUP_KIT_SAMPLE_SOURCES.some(source => source === value);
}
export function backupKitSamplePath(source: BackupKitSampleSource): string {
  return BACKUP_KIT_PATH + "/sample/" + source;
}
