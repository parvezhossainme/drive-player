export function getDriveApiBase(): string {
  return (process.env.DRIVE_API_BASE_URL?.trim() || "https://www.googleapis.com/drive/v3").replace(/\/+$/, "");
}
