"use client";

import imageCompression from "browser-image-compression";

/**
 * Nén ảnh ngay trên trình duyệt trước khi tải lên R2 để giảm dung lượng lưu trữ.
 * - Chuyển sang WebP, cạnh dài tối đa 1600px, mục tiêu ~500KB/ảnh
 *   (ảnh điện thoại 3–8MB thường còn 200–500KB, vẫn đủ nét để xem xe).
 * - Bỏ qua PDF, GIF (có thể là ảnh động) và ảnh vốn đã nhỏ.
 * - Lỗi nén hoặc kết quả to hơn bản gốc thì dùng lại file gốc, không chặn upload.
 */
const COMPRESSIBLE = ["image/jpeg", "image/png", "image/webp"];
const SKIP_BELOW_BYTES = 300 * 1024;

export async function compressImage(file: File): Promise<File> {
  if (!COMPRESSIBLE.includes(file.type) || file.size <= SKIP_BELOW_BYTES) {
    return file;
  }

  try {
    const blob = await imageCompression(file, {
      maxSizeMB: 0.5,
      maxWidthOrHeight: 1600,
      fileType: "image/webp",
      initialQuality: 0.8,
      useWebWorker: true,
    });

    if (blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch (err) {
    console.warn("Không nén được ảnh, dùng file gốc:", err);
    return file;
  }
}
