import { promises as fs } from "fs";
import path from "path";

export type DeviceRecord = {
  lastSeenMs: number;
  ipAddress: string;
};

const DATA_DIRECTORY = path.join(process.cwd(), "data");
const DEVICES_FILE_PATH = path.join(DATA_DIRECTORY, "devices.json");

async function ensureDataDirectory(): Promise<void> {
  await fs.mkdir(DATA_DIRECTORY, { recursive: true });
}

async function readDevicesFile(): Promise<Record<string, DeviceRecord>> {
  try {
    await ensureDataDirectory();
    const content = await fs.readFile(DEVICES_FILE_PATH, "utf8");
    return JSON.parse(content) as Record<string, DeviceRecord>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {};
    }
    throw error;
  }
}

async function writeDevicesFile(
  devices: Record<string, DeviceRecord>
): Promise<void> {
  await ensureDataDirectory();
  const json = JSON.stringify(devices, null, 2);
  await fs.writeFile(DEVICES_FILE_PATH, json, "utf8");
}

export async function recordPing(
  deviceKey: string,
  ipAddress: string,
  nowMs: number
): Promise<DeviceRecord> {
  const devices = await readDevicesFile();
  const record: DeviceRecord = {
    lastSeenMs: nowMs,
    ipAddress,
  };
  devices[deviceKey] = record;
  await writeDevicesFile(devices);
  return record;
}

export async function readAllStatus(
  thresholdMs: number,
  nowMs: number
): Promise<
  Array<{
    deviceKey: string;
    ipAddress: string;
    lastSeenMs: number;
    isUp: boolean;
    msSinceLastSeen: number;
  }>
> {
  const devices = await readDevicesFile();
  const entries = Object.entries(devices).map(([deviceKey, value]) => {
    const msSinceLastSeen = Math.max(0, nowMs - value.lastSeenMs);
    const isUp = msSinceLastSeen <= thresholdMs;
    return {
      deviceKey,
      ipAddress: value.ipAddress,
      lastSeenMs: value.lastSeenMs,
      isUp,
      msSinceLastSeen,
    };
  });
  // Sort by deviceKey to keep output stable
  entries.sort((a, b) => a.deviceKey.localeCompare(b.deviceKey));
  return entries;
}


