"use client";
import { Provider } from "react-redux";
import { store } from "@/store";
import { ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";

// Bảng màu dùng chung cho toàn hệ thống (đồng bộ với globals.css)
export const BRAND = {
  primary: "#1D4ED8", // xanh chủ đạo cho hành động
  accent: "#EB0A1E", // đỏ Toyota cho nhận diện / mục đang chọn
  sidebar: "#0B1220",
  text: "#1F2937",
  border: "#E5E7EB",
};

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: BRAND.primary,
          colorTextBase: BRAND.text,
          // Nền trắng cho card / input / bảng để tách biệt với nền trang xám nhạt
          colorBgContainer: "#FFFFFF",
          colorBgLayout: "#F5F7FA",
          colorBorder: BRAND.border,
          colorBorderSecondary: "#F0F2F5",
          borderRadius: 8,
          fontFamily:
            "var(--font-app), -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        },
        components: {
          Layout: { bodyBg: "#F5F7FA", siderBg: BRAND.sidebar },
          Menu: {
            darkItemBg: "transparent",
            darkSubMenuItemBg: "rgba(255,255,255,0.02)",
            darkItemSelectedBg: "rgba(235,10,30,0.14)",
            darkItemSelectedColor: "#FFFFFF",
            darkItemColor: "rgba(255,255,255,0.68)",
            darkItemHoverColor: "#FFFFFF",
            darkGroupTitleColor: "rgba(255,255,255,0.35)",
            itemBorderRadius: 8,
            itemMarginInline: 10,
          },
          Table: { headerBg: "#F8FAFC", headerColor: "#475569" },
        },
      }}
    >
      <Provider store={store}>{children}</Provider>
    </ConfigProvider>
  );
}
