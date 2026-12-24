// Covering and cropping. Works in the photo's own pixels, and always makes a new image, so hidden data
// such as the place the photo was taken is never sent.

const LONGEST_SIDE = 2000; // Enough to read a bill, small enough to send on a slow connection.

/** Loads a file or an address into a canvas, turned the right way up and made smaller if needed. */
export async function loadPhoto(source) {
  let image;
  if (typeof source === 'string') {
    image = new Image();
    image.src = source;
    await image.decode();
  } else {
    image = await createImageBitmap(source);
  }
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close?.();
  return canvas;
}

/** A box from two corners, in whole pixels, never outside the photo. */
export function toBox(a, b, { width, height }) {
  const clamp = (value, max) => Math.min(max, Math.max(0, value));
  const x = Math.floor(clamp(Math.min(a.x, b.x), width));
  const y = Math.floor(clamp(Math.min(a.y, b.y), height));
  return { x, y, w: Math.ceil(clamp(Math.max(a.x, b.x), width)) - x, h: Math.ceil(clamp(Math.max(a.y, b.y), height)) - y };
}

export const cropOf = (marks) => marks.findLast((mark) => mark.tool === 'crop')?.box;

/** Draws the photo with its covers, and shades what will be cut off. */
export function drawMarks(canvas, photo, marks) {
  canvas.width = photo.width;
  canvas.height = photo.height;
  const context = canvas.getContext('2d');
  context.drawImage(photo, 0, 0);
  context.fillStyle = '#000';
  for (const { tool, box } of marks) if (tool === 'cover') context.fillRect(box.x, box.y, box.w, box.h);
  const crop = cropOf(marks);
  if (!crop) return;
  context.fillStyle = 'rgba(16, 48, 45, 0.75)';
  context.beginPath();
  context.rect(0, 0, canvas.width, canvas.height);
  context.rect(crop.x, crop.y, crop.w, crop.h);
  context.fill('evenodd');
}

/** The finished JPEG: only the kept part, with the covers painted in. */
export function finishedPhoto(photo, marks) {
  const crop = cropOf(marks) ?? { x: 0, y: 0, w: photo.width, h: photo.height };
  const canvas = document.createElement('canvas');
  canvas.width = crop.w;
  canvas.height = crop.h;
  const context = canvas.getContext('2d');
  context.drawImage(photo, -crop.x, -crop.y);
  context.fillStyle = '#000';
  for (const { tool, box } of marks) if (tool === 'cover') context.fillRect(box.x - crop.x, box.y - crop.y, box.w, box.h);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The photo could not be made'))), 'image/jpeg', 0.9));
}
