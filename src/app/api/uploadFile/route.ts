/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// 1️⃣ Khởi tạo cấu hình S3 Client kết nối Cloudflare R2
const s3Client = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
];

// ✅ Sanitize filename - dọn dẹp tên file, xóa dấu tiếng Việt an toàn
// Đuôi file lấy theo MIME đã kiểm tra, không tin đuôi do client gửi lên
// (tránh upload "anh.html" với Content-Type image/jpeg).
const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
};

function sanitizeFileName(fileName: string, fileType: string): string {
  const ext = EXT_BY_MIME[fileType] || ".bin";
  const lastDotIndex = (fileName || "").lastIndexOf(".");
  let name =
    lastDotIndex > 0 ? fileName.substring(0, lastDotIndex) : fileName || "file";

  name = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9\-_]/g, "-")
    .toLowerCase()
    .substring(0, 50);

  return `${Date.now()}-${name || "file"}${ext}`;
}

// 2️⃣ ✅ API POST: Cấp Presigned URL (Vé thông hành để Client tự upload lên R2)
export async function POST(req: NextRequest) {
  try {
    const { fileName, fileType, fileSize } = await req.json();

    // Kiểm tra dữ liệu đầu vào cơ bản
    if (!fileName || !fileType || !fileSize) {
      return NextResponse.json(
        {
          success: false,
          error: "Thiếu thông tin file (fileName, fileType, fileSize)",
        },
        { status: 400 },
      );
    }

    // Rào kiểm tra kích thước file
    if (typeof fileSize !== "number" || fileSize <= 0 || fileSize > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          error: `File quá lớn. Tối đa ${MAX_FILE_SIZE / 1024 / 1024}MB`,
        },
        { status: 400 },
      );
    }

    // Rào kiểm tra định dạng file
    if (!ALLOWED_MIME_TYPES.includes(fileType)) {
      return NextResponse.json(
        { success: false, error: "Chỉ hỗ trợ JPG, PNG, WebP, GIF, PDF" },
        { status: 400 },
      );
    }

    const safeFileName = sanitizeFileName(fileName, fileType);

    // Cấu hình lệnh chuẩn bị đẩy object lên Cloudflare
    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: safeFileName,
      ContentType: fileType,
    });

    // Tạo link upload mã hóa có hiệu lực trong 5 phút (300 giây)
    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

    // Đường dẫn public cuối cùng phục vụ việc hiển thị và lưu vào DB của bạn
    const finalFileUrl = `${process.env.R2_PUBLIC_DOMAIN}/${safeFileName}`;

    return NextResponse.json(
      {
        success: true,
        uploadUrl, // Trình duyệt sẽ dùng link này thực hiện method PUT để đẩy file lên R2
        url: finalFileUrl, // URL này bạn lưu xuống DB của dự án (ví dụ MySQL/PostgreSQL)
        fileName: safeFileName,
      },
      { status: 200 },
    );
  } catch (error: any) {
    console.error("❌ R2 Presigned URL Generation Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Lỗi máy chủ khi khởi tạo tiến trình upload",
      },
      { status: 500 },
    );
  }
}

// 3️⃣ ✅ API DELETE: Xóa file trực tiếp khỏi hệ thống lưu trữ Cloudflare R2
export async function DELETE(req: NextRequest) {
  try {
    const { fileName } = await req.json();

    if (!fileName) {
      return NextResponse.json(
        { success: false, error: "Cần cung cấp tên hoặc URL của file để xóa" },
        { status: 400 },
      );
    }

    // Trường hợp Client truyền vào nguyên cái URL dài dạng "https://pub-xxx.r2.dev/172000-image.jpg"
    // Hàm này sẽ tự động cắt ra để chỉ lấy đúng cái tên file gốc "172000-image.jpg"
    const key = fileName.includes("/") ? fileName.split("/").pop() : fileName;

    if (!key || !/^[a-zA-Z0-9._-]+$/.test(key)) {
      return NextResponse.json(
        { success: false, error: "Tên file không hợp lệ" },
        { status: 400 },
      );
    }

    // Cấu hình lệnh xóa object trên bucket
    const command = new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
    });

    // Thực thi lệnh xóa lên Cloudflare
    await s3Client.send(command);

    console.log(`✅ File permanently deleted from R2: ${key}`);

    return NextResponse.json({
      success: true,
      message: "File đã được xóa hoàn toàn trên Cloudflare R2",
    });
  } catch (error: any) {
    console.error("❌ R2 Object Deletion Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Lỗi hệ thống khi thực hiện lệnh xóa file",
      },
      { status: 500 },
    );
  }
}
