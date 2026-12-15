/**
 * Copyright 2026 The Knautsch Authors.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * A minimal ZIP writer. Entries are stored without compression, since the
 * images are already compressed. No ZIP64, so the archive is limited to 4 GiB
 * and 65535 entries.
 */

export interface ZipEntry {
  /** Path inside the archive, using forward slashes. */
  name: string;
  data: Blob;
  lastModified?: Date;
}

const MAX_UINT32 = 0xffffffff;
const MAX_ENTRIES = 0xffff;

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
  // The DOS epoch starts in 1980.
  const year = Math.max(1980, date.getFullYear());
  return {
    time:
      (date.getHours() << 11) |
      (date.getMinutes() << 5) |
      (date.getSeconds() >> 1),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/** Makes names safe to extract: no absolute paths, no parent references. */
export function sanitizeEntryName(name: string): string {
  const parts = name
    .replace(/\\/g, '/')
    .split('/')
    .filter((part) => part !== '' && part !== '.' && part !== '..');
  return parts.join('/') || 'file';
}

/** Appends " (2)", " (3)"… before the extension until the name is unused. */
export function uniqueName(name: string, used: Set<string>): string {
  let candidate = name;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    const dot = name.lastIndexOf('.');
    const slash = name.lastIndexOf('/');
    candidate =
      dot > slash + 1
        ? `${name.slice(0, dot)} (${counter})${name.slice(dot)}`
        : `${name} (${counter})`;
    counter++;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

export async function createZip(entries: ZipEntry[]): Promise<Blob> {
  if (entries.length > MAX_ENTRIES) {
    throw Error(`A ZIP archive can hold at most ${MAX_ENTRIES} files`);
  }

  const encoder = new TextEncoder();
  const parts: BlobPart[] = [];
  const centralParts: Uint8Array<ArrayBuffer>[] = [];
  const usedNames = new Set<string>();
  let offset = 0;

  for (const entry of entries) {
    const name = encoder.encode(
      uniqueName(sanitizeEntryName(entry.name), usedNames),
    );
    const data = new Uint8Array(await entry.data.arrayBuffer());
    const crc = crc32(data);
    const { time, date } = dosDateTime(entry.lastModified || new Date());

    if (offset + data.length + name.length + 30 > MAX_UINT32) {
      throw Error('The ZIP archive would be larger than 4 GB');
    }

    const local = new Uint8Array(30 + name.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true); // Version needed to extract
    localView.setUint16(6, 0x0800, true); // Flags: UTF-8 names
    localView.setUint16(8, 0, true); // Method: stored
    localView.setUint16(10, time, true);
    localView.setUint16(12, date, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, name.length, true);
    localView.setUint16(28, 0, true); // Extra field length
    local.set(name, 30);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true); // Version made by
    centralView.setUint16(6, 20, true); // Version needed to extract
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, time, true);
    centralView.setUint16(14, date, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, name.length, true);
    // Extra length, comment length, disk number, internal and external
    // attributes stay zero.
    centralView.setUint32(42, offset, true);
    central.set(name, 46);

    parts.push(local, data);
    centralParts.push(central);
    offset += local.length + data.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  if (offset + centralSize > MAX_UINT32) {
    throw Error('The ZIP archive would be larger than 4 GB');
  }

  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);

  return new Blob([...parts, ...centralParts, end], {
    type: 'application/zip',
  });
}
