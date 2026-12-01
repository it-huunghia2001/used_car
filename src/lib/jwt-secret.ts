// Khóa ký JWT dùng chung cho login, middleware và kiểm tra session.
// Không có giá trị dự phòng: thiếu JWT_SECRET thì báo lỗi rõ ràng thay vì
// âm thầm dùng một chuỗi ai cũng đoán được.
// Gọi lười (lazy) để file có thể import ở client mà không bị lỗi khi build.

let cached: Uint8Array | null = null;

export function getJwtSecretString(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET chưa được cấu hình (hoặc quá ngắn, cần >= 16 ký tự).",
    );
  }
  return secret;
}

export function getJwtSecret(): Uint8Array {
  if (!cached) cached = new TextEncoder().encode(getJwtSecretString());
  return cached;
}
