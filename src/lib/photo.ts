import { supabase } from "@/integrations/supabase/client";

const MAX_SIDE = 1280;

/** Shrinks a phone photo to a light JPEG before uploading it. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No pudimos leer la foto"))),
      "image/jpeg",
      0.8,
    ),
  );
}

/** Uploads the photo of the bottles to the user's private folder and returns its path. */
export async function uploadPickupPhoto(userId: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("El archivo debe ser una foto");
  const blob = await shrink(file).catch(() => {
    throw new Error("No pudimos leer la foto");
  });
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from("pickup-photos")
    .upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw new Error("No pudimos subir la foto");
  return path;
}
