export interface ExtractedPhotoPayload {
  id: string;
  name: string;
  base64: string;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
  exifCoords?: { lat: number; lng: number };
}

function readUint16(view: DataView, offset: number, littleEndian: boolean) {
  return view.getUint16(offset, littleEndian);
}

function readUint32(view: DataView, offset: number, littleEndian: boolean) {
  return view.getUint32(offset, littleEndian);
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number {
  const num = readUint32(view, offset, littleEndian);
  const den = readUint32(view, offset + 4, littleEndian);
  return den === 0 ? 0 : num / den;
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

/**
 * Extracts GPS coordinates from a raw JPEG ArrayBuffer's EXIF APP1 block.
 * Returns undefined if the photo has no EXIF GPS tags (e.g., stripped screenshots or messaging app exports).
 */
export function extractExifGpsFromBuffer(
  buffer: ArrayBuffer
): { lat: number; lng: number } | undefined {
  try {
    const view = new DataView(buffer);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return undefined;
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffe1) {
        // APP1 segment
        const length = view.getUint16(offset, false);
        const exifHeader = readAscii(view, offset + 2, 4);
        if (exifHeader === "Exif") {
          const tiffStart = offset + 8;
          if (tiffStart + 8 >= view.byteLength) return undefined;
          const endianTag = view.getUint16(tiffStart, false);
          const littleEndian = endianTag === 0x4949; // "II"
          if (!littleEndian && endianTag !== 0x4d4d) return undefined;

          const firstIfdOffset = readUint32(view, tiffStart + 4, littleEndian);
          const ifd0 = tiffStart + firstIfdOffset;
          if (ifd0 + 2 >= view.byteLength) return undefined;

          const entries = readUint16(view, ifd0, littleEndian);
          let gpsIfdOffset: number | null = null;
          for (let i = 0; i < entries; i++) {
            const entry = ifd0 + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = readUint16(view, entry, littleEndian);
            if (tag === 0x8825) {
              // GPSInfoIFDPointer
              gpsIfdOffset = readUint32(view, entry + 8, littleEndian);
              break;
            }
          }

          if (gpsIfdOffset === null) return undefined;
          const gpsIfd = tiffStart + gpsIfdOffset;
          if (gpsIfd + 2 >= view.byteLength) return undefined;

          const gpsEntries = readUint16(view, gpsIfd, littleEndian);
          let latRef = "N";
          let lngRef = "E";
          let latVals: number[] | null = null;
          let lngVals: number[] | null = null;

          for (let i = 0; i < gpsEntries; i++) {
            const entry = gpsIfd + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = readUint16(view, entry, littleEndian);
            const count = readUint32(view, entry + 4, littleEndian);

            if (tag === 1) {
              latRef = String.fromCharCode(view.getUint8(entry + 8)) || "N";
            } else if (tag === 3) {
              lngRef = String.fromCharCode(view.getUint8(entry + 8)) || "E";
            } else if ((tag === 2 || tag === 4) && count >= 3) {
              const valOffset = tiffStart + readUint32(view, entry + 8, littleEndian);
              if (valOffset + 24 <= view.byteLength) {
                const d = readRational(view, valOffset, littleEndian);
                const m = readRational(view, valOffset + 8, littleEndian);
                const s = readRational(view, valOffset + 16, littleEndian);
                const decimal = d + m / 60 + s / 3600;
                if (Number.isFinite(decimal)) {
                  if (tag === 2) latVals = [decimal];
                  if (tag === 4) lngVals = [decimal];
                }
              }
            }
          }

          if (latVals && lngVals) {
            const lat = (latRef === "S" ? -1 : 1) * latVals[0];
            const lng = (lngRef === "W" ? -1 : 1) * lngVals[0];
            if (
              Math.abs(lat) > 0.001 &&
              Math.abs(lng) > 0.001 &&
              Math.abs(lat) <= 90 &&
              Math.abs(lng) <= 180
            ) {
              return {
                lat: Math.round(lat * 100000) / 100000,
                lng: Math.round(lng * 100000) / 100000,
              };
            }
          }
        }
        offset += length;
      } else if ((marker & 0xff00) !== 0xff00) {
        break;
      } else {
        if (offset + 2 > view.byteLength) break;
        const size = view.getUint16(offset, false);
        offset += size;
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export async function processSpotPhotoFile(
  file: File
): Promise<ExtractedPhotoPayload> {
  const arrayBuf = await file.arrayBuffer();
  const exifCoords = extractExifGpsFromBuffer(arrayBuf);

  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  // Load into an HTMLImageElement to read exact dimensions and resize large camera images
  const imgMeta = await new Promise<{
    width: number;
    height: number;
    dataUrl: string;
    mimeType: string;
  }>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      let targetW = img.naturalWidth || 800;
      let targetH = img.naturalHeight || 600;
      if (targetW > maxDim || targetH > maxDim) {
        const scale = maxDim / Math.max(targetW, targetH);
        targetW = Math.round(targetW * scale);
        targetH = Math.round(targetH * scale);
      }

      if (file.size <= 750 * 1024 && targetW === img.naturalWidth) {
        resolve({
          width: img.naturalWidth,
          height: img.naturalHeight,
          dataUrl: originalDataUrl,
          mimeType: file.type || "image/jpeg",
        });
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({
          width: img.naturalWidth,
          height: img.naturalHeight,
          dataUrl: originalDataUrl,
          mimeType: file.type || "image/jpeg",
        });
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const compressedUrl = canvas.toDataURL("image/jpeg", 0.82);
      resolve({
        width: targetW,
        height: targetH,
        dataUrl: compressedUrl,
        mimeType: "image/jpeg",
      });
    };
    img.onerror = () => {
      resolve({
        width: 0,
        height: 0,
        dataUrl: originalDataUrl,
        mimeType: file.type || "image/jpeg",
      });
    };
    img.src = originalDataUrl;
  });

  const parts = imgMeta.dataUrl.split(",");
  return {
    id: `ph_${Math.random().toString(36).slice(2, 9)}`,
    name: file.name,
    base64: parts[1] || "",
    mimeType: imgMeta.mimeType,
    dataUrl: imgMeta.dataUrl,
    width: imgMeta.width,
    height: imgMeta.height,
    exifCoords,
  };
}
