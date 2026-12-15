import exifr from 'exifr';
import type { ExifMetadataSummary } from '../../shared/types';

export interface LocalExifInspectionResult {
  summary: ExifMetadataSummary;
  /** Kept strictly in browser memory — never sent to backend or exported */
  localGps?: { latitude: number; longitude: number };
  rawTags: Record<string, string | number>;
}

export interface StripExifResult {
  cleanBlob: Blob;
  afterSummary: ExifMetadataSummary;
  verifiedRemoved: boolean;
  warning?: string;
}

const SUPPORTED_REENCODE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

/**
 * Inspects EXIF, TIFF, and GPS metadata locally in the browser.
 * No image bytes are uploaded to the server, and no facial recognition is performed.
 */
export async function inspectPhotoExifLocally(
  file: File | Blob,
  fileNameOverride?: string
): Promise<LocalExifInspectionResult> {
  const fileName =
    fileNameOverride || (file instanceof File ? file.name : 'cleaned-image.jpg');
  const summary: ExifMetadataSummary = {
    fileName,
    fileSizeBytes: file.size,
    mimeType: file.type || 'unknown',
    hasExif: false,
    hasTiff: false,
    hasGpsCoordinates: false,
  };

  const rawTags: Record<string, string | number> = {};
  let localGps: { latitude: number; longitude: number } | undefined;

  try {
    const parsed = await exifr.parse(file, {
      gps: true,
      exif: true,
      tiff: true,
    });

    if (!parsed || Object.keys(parsed).length === 0) {
      return { summary, rawTags };
    }

    summary.hasExif = true;
    if (typeof parsed.Make === 'string') {
      const make = parsed.Make.trim();
      summary.cameraMake = make;
      rawTags['Camera Make'] = make;
    }
    if (typeof parsed.Model === 'string') {
      const model = parsed.Model.trim();
      summary.cameraModel = model;
      rawTags['Camera Model'] = model;
    }
    if (typeof parsed.Software === 'string') {
      const sw = parsed.Software.trim();
      summary.software = sw;
      rawTags['Software'] = sw;
    }
    if (typeof parsed.Orientation === 'number') {
      summary.orientation = parsed.Orientation;
      rawTags['Orientation'] = parsed.Orientation;
    }
    if (typeof parsed.ExifImageWidth === 'number') {
      summary.width = parsed.ExifImageWidth;
      rawTags['EXIF Width'] = parsed.ExifImageWidth;
    }
    if (typeof parsed.ExifImageHeight === 'number') {
      summary.height = parsed.ExifImageHeight;
      rawTags['EXIF Height'] = parsed.ExifImageHeight;
    }
    if (parsed.Make || parsed.Model || parsed.Orientation || parsed.Software) {
      summary.hasTiff = true;
    }
    if (parsed.DateTimeOriginal instanceof Date) {
      const dt = parsed.DateTimeOriginal.toISOString();
      summary.dateTimeOriginal = dt;
      rawTags['Date Taken'] = dt;
    } else if (typeof parsed.DateTimeOriginal === 'string') {
      const dt = parsed.DateTimeOriginal;
      summary.dateTimeOriginal = dt;
      rawTags['Date Taken'] = dt;
    }

    if (typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
      summary.hasGpsCoordinates = true;
      summary.gpsApproximateRegion = `${parsed.latitude.toFixed(1)}°, ${parsed.longitude.toFixed(1)}° (coarse)`;
      localGps = {
        latitude: parsed.latitude,
        longitude: parsed.longitude,
      };
    }

    return { summary, localGps, rawTags };
  } catch {
    return { summary, rawTags };
  }
}

/**
 * Re-encodes a supported image locally via HTML5 Canvas (preserving orientation & transparency)
 * to strip EXIF, TIFF, and GPS metadata, then re-parses the exported Blob with exifr
 * to VERIFY that targeted metadata was actually removed.
 */
export async function stripExifLocally(file: File): Promise<StripExifResult> {
  if (file.type === 'image/gif') {
    throw new Error(
      'Animated/GIF images cannot be safely re-encoded via canvas without losing animation frames.'
    );
  }
  if (file.type && !SUPPORTED_REENCODE_TYPES.has(file.type.toLowerCase())) {
    throw new Error(
      `Format "${file.type}" is not supported for browser re-encoding. Use JPEG, PNG, or static WebP.`
    );
  }

  // createImageBitmap respects EXIF Orientation by default in modern browsers
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Unable to initialize browser 2D canvas context.');
  }

  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const outputType =
    file.type === 'image/png'
      ? 'image/png'
      : file.type === 'image/webp'
        ? 'image/webp'
        : 'image/jpeg';

  const cleanBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Failed to export clean image blob.'));
        else resolve(blob);
      },
      outputType,
      0.92
    );
  });

  // Verify exported file via exifr to confirm targeted metadata is gone
  const verification = await inspectPhotoExifLocally(
    cleanBlob,
    file.name.replace(/\.[^.]+$/, '') +
      `-clean.${outputType === 'image/png' ? 'png' : outputType === 'image/webp' ? 'webp' : 'jpg'}`
  );
  verification.summary.width = canvas.width;
  verification.summary.height = canvas.height;

  const verifiedRemoved =
    !verification.summary.hasExif && !verification.summary.hasGpsCoordinates;
  verification.summary.strippedVerified = verifiedRemoved;

  return {
    cleanBlob,
    afterSummary: verification.summary,
    verifiedRemoved,
    warning: verifiedRemoved
      ? undefined
      : 'Verification detected residual metadata tags in the exported file.',
  };
}
