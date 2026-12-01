/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Metadata } from "next";
import "./globals.css";
import { Be_Vietnam_Pro } from "next/font/google";
import { Providers } from "./providers";
import AppLayout from "@/components/appLayout";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { getJwtSecretString } from "@/lib/jwt-secret";

import dayjs from "dayjs";
import "dayjs/locale/vi";

// Thiết lập locale cho dayjs toàn cục
dayjs.locale("vi");

type Role =
  | "ADMIN"
  | "MANAGER"
  | "PURCHASE_STAFF"
  | "SALES_STAFF"
  | "REFERRER"
  | "APPRAISER"
  | "SALE_MANAGER"
  | "ADMIN_MANAGER";

// Geist không có subset tiếng Việt -> dấu bị render bằng font dự phòng.
// Be Vietnam Pro hỗ trợ đầy đủ tiếng Việt.
const appFont = Be_Vietnam_Pro({
  variable: "--font-app",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Xe cũ Toyota Bình Dương",
  description: "Hệ thống quản lý thu mua & bán xe cũ - Toyota Bình Dương",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const token = (await cookies()).get("used-car")?.value;
  let role: Role = "REFERRER";
  let isGobal = false;
  if (token) {
    try {
      const payload = (await jwt.verify(token, getJwtSecretString())) as any;
      role = payload.role;
      isGobal = payload.isGlobalManager;
    } catch (err) {
      console.log("JWT invalid", err);
    }
  }

  return (
    <html lang="vi" className={appFont.variable}>
      <body
        className="antialiased"
      >
        <Providers>
          <AppLayout isGobal={isGobal} role={role}>
            {children}
          </AppLayout>
        </Providers>
      </body>
    </html>
  );
}
