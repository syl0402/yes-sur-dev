// 웹에서 고른 사진 줄이기 (2026-12-03): 웹 고르기 창은 화질 조절이 안 돼 원본(아이폰 3MB 이상·HEIC)이 그대로 온다
// 긴 쪽 1600px · jpg로 바꾼다 (위치 등 사진 속 정보도 함께 빠진다). 앱에서는 그대로 돌려준다
import { Platform } from "react-native";

const MAX_SIDE = 1600;
const QUALITY = 0.8;

type Picked = { uri: string; mimeType: string };

export async function shrinkWebImage(image: Picked): Promise<Picked> {
  if (Platform.OS !== "web" || typeof document === "undefined") return image;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = document.createElement("img");
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image_load"));
      el.src = image.uri;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return image;
    // 투명한 그림은 흰 바탕으로
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    return blob ? { uri: URL.createObjectURL(blob), mimeType: "image/jpeg" } : image;
  } catch {
    // 못 줄이면 원본으로 (한도를 넘으면 서버가 알려 준다)
    return image;
  }
}
