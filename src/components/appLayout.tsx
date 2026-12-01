// components/AppLayout.tsx
"use client";

import Sidebar from "@/components/sidebar";
import { Layout } from "antd";
import { MenuOutlined } from "@ant-design/icons";
import { usePathname } from "next/navigation";
import { useState } from "react";

const { Content } = Layout;
type Role =
  | "ADMIN"
  | "MANAGER"
  | "PURCHASE_STAFF"
  | "SALES_STAFF"
  | "REFERRER"
  | "APPRAISER"
  | "SALE_MANAGER"
  | "ADMIN_MANAGER";
interface AppLayoutProps {
  children: React.ReactNode;
  role: Role;
  isGobal: boolean;
}

const PUBLIC_ROUTES = ["/login", "/register", "/forgot-password"];

export default function AppLayout({ children, role, isGobal }: AppLayoutProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isPublic = PUBLIC_ROUTES.includes(pathname || "/");
  if (isPublic) return <>{children}</>;

  return (
    <Layout hasSider className="h-dvh! overflow-hidden">
      <Sidebar
        role={role}
        isGobal={isGobal}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <Layout className="h-dvh! overflow-hidden">
        {/* Thanh tiêu đề trên mobile: thay cho nút nổi đè lên nội dung trang */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center gap-3 h-14 px-3 bg-[#0B1220] text-white shadow-md shrink-0">
          <button
            type="button"
            aria-label="Mở menu"
            onClick={() => setMobileOpen(true)}
            className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-white/10 active:bg-white/15 transition-colors"
          >
            <MenuOutlined className="text-lg" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/storage/images/logo.jpg"
            alt="Toyota Bình Dương"
            className="h-8 w-8 rounded-lg bg-white object-contain p-0.5"
          />
          <span className="font-bold text-sm tracking-wide uppercase truncate">
            Xe cũ Toyota Bình Dương
          </span>
        </header>
        <Content className="flex-1 overflow-auto bg-[#F5F7FA]">
          {children}
        </Content>
      </Layout>
    </Layout>
  );
}
