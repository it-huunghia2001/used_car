/* eslint-disable @typescript-eslint/no-unused-vars */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { getJwtSecret } from "@/lib/jwt-secret";

const APP_NAME = "used-car";

// API không cần đăng nhập
const PUBLIC_API = ["/api/auth/login", "/api/auth/logout", "/api/auth/me"];

// API chỉ dành cho một số role
const API_ROLE_PERMISSIONS: Record<string, string[]> = {
  "/api/push/send-single": ["ADMIN"],
  "/api/test-email": ["ADMIN"],
};

async function verifyToken(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.appName !== APP_NAME) return null;
    return payload;
  } catch {
    return null;
  }
}

// 🔐 Bảo vệ toàn bộ /api/* (trước đây /api được coi là public)
async function guardApi(req: NextRequest, pathname: string) {
  if (PUBLIC_API.some((p) => pathname === p)) return NextResponse.next();

  const payload = await verifyToken(req.cookies.get("used-car")?.value);
  if (!payload) {
    return NextResponse.json(
      { success: false, error: "Chưa đăng nhập" },
      { status: 401 },
    );
  }

  const role = (payload.role as string) || "";
  for (const [route, roles] of Object.entries(API_ROLE_PERMISSIONS)) {
    if (pathname.startsWith(route) && !roles.includes(role)) {
      return NextResponse.json(
        { success: false, error: "Không có quyền" },
        { status: 403 },
      );
    }
  }
  return NextResponse.next();
}

// 🔐 ĐỊNH NGHĨA QUYỀN TRUY CẬP DỰA TRÊN SIDEBAR
const ROLE_PERMISSIONS: Record<string, string[]> = {
  // --- NHÂN SỰ & HỆ THỐNG ---
  "/dashboard/staff-dashboard": ["SALES_STAFF", "PURCHASE_STAFF"],

  "/dashboard/users": ["ADMIN", "MANAGER", "ADMIN_MANAGER"],
  "/dashboard/settings": ["ADMIN"], // isGlobal check thêm ở UI

  // --- QUẢN TRỊ VẬN HÀNH (ADMIN/MANAGER),"ADMIN_MANAGER" ---
  "/dashboard/customers": ["ADMIN", "MANAGER", "ADMIN_MANAGER"],
  "/dashboard/lead": ["ADMIN", "MANAGER", "ADMIN_MANAGER"],
  "/dashboard/late-kpi-report": ["ADMIN", "MANAGER", "ADMIN_MANAGER"],
  "/dashboard/cars": ["ADMIN", "MANAGER", "ADMIN_MANAGER"],
  "/dashboard/admin/approval-customer": ["ADMIN", "MANAGER", "ADMIN_MANAGER"],
  "/dashboard/inventory-report": ["ADMIN", "MANAGER", "ADMIN_MANAGER"],

  // --- NGHIỆP VỤ SALE ---
  "/dashboard/sales-inventory": ["ADMIN", "SALES_STAFF", "MANAGER"],
  "/dashboard/contract-sales": ["ADMIN", "SALES_STAFF"],
  "/dashboard/sales/history": ["ADMIN", "SALES_STAFF", "MANAGER"],

  // --- NGHIỆP VỤ THU MUA ---
  "/dashboard/assigned-tasks": [
    "ADMIN",
    "PURCHASE_STAFF",
    "APPRAISER",
    "MANAGER",
  ],
  "/dashboard/contract-purchase": ["ADMIN", "PURCHASE_STAFF"],
  "/dashboard/purchase/history": ["ADMIN", "PURCHASE_STAFF", "MANAGER"],
  "/dashboard/new-car-inbound": ["ADMIN", "SALE_MANAGER", "MANAGER"],
  "/dashboard/new-car-report": ["ADMIN"],

  // Nếu bạn có trang chi tiết theo ID (ví dụ dynamic route)
  "/dashboard/new-car-inbound/": ["ADMIN"], // prefix cho [id]

  // --- GIỚI THIỆU KHÁCH & CHUNG ---
  "/dashboard/staff-activities": [
    "ADMIN",
    "MANAGER",
    "GSM",
    "ADMIN_MANAGER",
    "SALES_STAFF",
    "PURCHASE_STAFF",
    "APPRAISER",
    "REFERRER",
    "MARKETING",
    "SALE_MANAGER",
  ],
  "/dashboard/referrals/new": [
    "ADMIN",
    "MANAGER",
    "GSM",
    "ADMIN_MANAGER",
    "SALES_STAFF",
    "PURCHASE_STAFF",
    "APPRAISER",
    "REFERRER",
    "MARKETING",
    "SALE_MANAGER",
  ],

  "/dashboard/marketing/listcustomer": [
    "ADMIN",
    "MANAGER",
    "GSM",
    "ADMIN_MANAGER",
    "SALE_MANAGER",
    "MARKETING",
  ],

  "/dashboard/customer-actioned": [
    "ADMIN",
    "MANAGER",
    "GSM",
    "ADMIN_MANAGER",
    "SALES_STAFF",
    "PURCHASE_STAFF",
  ],
  "/dashboard/my-referrals": [
    "ADMIN",
    "MANAGER",
    "GSM",
    "ADMIN_MANAGER",
    "SALES_STAFF",
    "PURCHASE_STAFF",
    "APPRAISER",
    "REFERRER",
    "MARKETING",
    "SALE_MANAGER",
  ],
  "/dashboard/showroom": [
    "ADMIN",
    "MANAGER",
    "GSM",
    "ADMIN_MANAGER",
    "SALES_STAFF",
    "PURCHASE_STAFF",
    "APPRAISER",
    "REFERRER",
    "MARKETING",
    "SALE_MANAGER",
  ],
  "/dashboard/profile": [
    "ADMIN",
    "MANAGER",
    "GSM",
    "ADMIN_MANAGER",
    "SALES_STAFF",
    "PURCHASE_STAFF",
    "APPRAISER",
    "REFERRER",
    "MARKETING",
    "SALE_MANAGER",
  ],
  "/dashboard/schedules": [
    "ADMIN",
    "MANAGER",
    "GSM",
    "ADMIN_MANAGER",
    "SALES_STAFF",
    "PURCHASE_STAFF",
    "APPRAISER",
    "REFERRER",
    "MARKETING",
    "SALE_MANAGER",
  ],

  // --- TRANG CHỦ & HỢP ĐỒNG DÙNG CHUNG ---
  "/dashboard/contract": ["ADMIN", "MANAGER", "SALES_STAFF", "PURCHASE_STAFF"],
  "/": [
    "ADMIN",
    "MANAGER",
    "GSM",
    "ADMIN_MANAGER",
    "SALES_STAFF",
    "PURCHASE_STAFF",
    "APPRAISER",
  ],
};

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api")) return guardApi(req, pathname);

  // 1. Public routes
  const isPublic = [
    "/login",
    "/_next",
    "/favicon",
    "/robots",
    "/manifest",
    "/register",
    "/storage",
    "/403",
  ].some((path) => pathname.startsWith(path));

  if (isPublic) return NextResponse.next();

  // 🛠️ LẤY DOMAIN THỰC TẾ TỪ NGINX (Khắc phục triệt để lỗi quay về localhost:3000)
  const host =
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    "xecu.toyotabinhduong.com.vn";
  const protocol = req.headers.get("x-forwarded-proto") || "https";
  const baseUrl = `${protocol}://${host}`;

  const token = req.cookies.get("used-car")?.value;
  if (!token) return NextResponse.redirect(new URL("/login", baseUrl));

  try {
    const { payload } = await jwtVerify(token, getJwtSecret());

    if (payload.appName !== APP_NAME)
      return NextResponse.redirect(new URL("/login", baseUrl));

    const userRole = (payload.role as string) || "";

    // 🚀 LOGIC ĐIỀU HƯỚNG THEO ROLE KHI TRUY CẬP TRANG CHỦ HOẶC VỪA ĐĂNG NHẬP
    if (pathname === "/" || pathname === "/dashboard") {
      // 1. Nếu là Admin hoặc Quản lý: Cho phép truy cập tiếp (giữ nguyên tại "/")
      const isAdminOrManager = ["ADMIN", "MANAGER", "ADMIN_MANAGER"].includes(
        userRole,
      );
      if (isAdminOrManager) {
        return NextResponse.next();
      }

      // 2. Nếu là Nhân viên nghiệp vụ: Chuyển đến staff-dashboard
      if (userRole === "SALES_STAFF" || userRole === "PURCHASE_STAFF") {
        return NextResponse.redirect(
          new URL("/dashboard/staff-dashboard", baseUrl),
        );
      }

      // 3. Đối với các Role khác (REFERRER, MARKETING...)
      return NextResponse.redirect(
        new URL("/dashboard/referrals/new", baseUrl),
      );
    }

    // 🛡️ 2. KIỂM TRA PHÂN QUYỀN CHẶN URL (RBAC)
    const sortedRoutes = Object.keys(ROLE_PERMISSIONS).sort(
      (a, b) => b.length - a.length,
    );

    for (const route of sortedRoutes) {
      const isMatch =
        route === "/" ? pathname === "/" : pathname.startsWith(route);

      if (isMatch) {
        const allowedRoles = ROLE_PERMISSIONS[route];
        if (!allowedRoles.includes(userRole)) {
          return NextResponse.redirect(new URL("/403", baseUrl));
        }
        break;
      }
    }

    return NextResponse.next();
  } catch (err) {
    return NextResponse.redirect(new URL("/login", baseUrl));
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
