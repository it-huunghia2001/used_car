/* eslint-disable @next/next/no-img-element */
"use client";

import { Layout, Menu, Drawer, Tooltip } from "antd";
import type { MenuProps } from "antd";
import {
  DashboardOutlined,
  HomeOutlined,
  UserAddOutlined,
  SolutionOutlined,
  TeamOutlined,
  CarOutlined,
  CheckCircleOutlined,
  ScheduleOutlined,
  SettingOutlined,
  LogoutOutlined,
  AccountBookOutlined,
  BarChartOutlined,
  FileTextOutlined,
  SnippetsOutlined,
  ClockCircleOutlined,
  UserOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/auth";
import { useEffect, useMemo, useState } from "react";

const { Sider } = Layout;

type Role =
  | "ADMIN"
  | "MANAGER"
  | "PURCHASE_STAFF"
  | "SALES_STAFF"
  | "REFERRER"
  | "GSM"
  | "MARKETING"
  | "APPRAISER"
  | "SALE_MANAGER"
  | "ADMIN_MANAGER";

interface SidebarProps {
  role: Role;
  isGobal: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

type MenuItem = Required<MenuProps>["items"][number];

const ROLE_LABELS: Record<string, { label: string; color: string }> = {
  ADMIN: { label: "Quản trị hệ thống", color: "#f5222d" },
  MANAGER: { label: "Quản lý chi nhánh", color: "#1890ff" },
  PURCHASE_STAFF: { label: "NV Thu mua", color: "#faad14" },
  SALES_STAFF: { label: "NV Bán hàng", color: "#52c41a" },
  REFERRER: { label: "Người giới thiệu", color: "#8c8c8c" },
  APPRAISER: { label: "Định giá viên", color: "#722ed1" },
  SALE_MANAGER: { label: "Quản lý bán hàng", color: "#13c2c2" },
  MARKETING: { label: "Marketing", color: "#eb2f96" },
  ADMIN_MANAGER: { label: "Quản lý Admin", color: "#eb2f96" },
  GSM: { label: "Trưởng phòng", color: "#eb2f96" },
};

const COLLAPSE_KEY = "sidebar-collapsed";

/**
 * Xây menu theo role.
 * - Mỗi mục có key duy nhất (trước đây một số key trùng nhau hoặc khác href
 *   nên mục đang mở không được tô sáng).
 * - `hrefByKey` dùng để xác định mục đang chọn theo URL hiện tại.
 */
function buildMenu(role: Role, isGobal: boolean, collapsed: boolean) {
  const hrefByKey: Record<string, string> = {};
  const parentByKey: Record<string, string> = {};
  const has = (roles: Role[]) => roles.includes(role);
  const isManager = role === "MANAGER";
  // Quản lý & Admin xem khách đã xử lý theo từng nghiệp vụ
  const byModule = isManager || role === "ADMIN";

  const link = (
    key: string,
    href: string,
    label: string,
    icon?: React.ReactNode,
  ): MenuItem => {
    // Bỏ query (?module=...) khi so khớp mục đang chọn theo URL
    hrefByKey[key] = href.split("?")[0];
    return { key, icon, label: <Link href={href}>{label}</Link> };
  };

  const sub = (
    key: string,
    label: string,
    icon: React.ReactNode,
    children: (MenuItem | false)[],
  ): MenuItem => {
    const items = children.filter(Boolean) as MenuItem[];
    items.forEach((c) => {
      if (c && "key" in c && c.key) parentByKey[String(c.key)] = key;
    });
    return { key, label, icon, children: items };
  };

  const group = (
    key: string,
    label: string,
    children: (MenuItem | false)[],
  ): MenuItem => ({
    key,
    type: "group",
    label: collapsed ? null : label,
    children: children.filter(Boolean) as MenuItem[],
  });

  const items: (MenuItem | false)[] = [
    has(["SALES_STAFF", "PURCHASE_STAFF"]) &&
      link(
        "staff-dashboard",
        "/dashboard/staff-dashboard",
        "Bảng hiệu suất",
        <DashboardOutlined />,
      ),
    has(["ADMIN", "MANAGER", "APPRAISER"]) &&
      link("home", "/", "Bảng hiệu suất", <DashboardOutlined />),
    link("showroom", "/dashboard/showroom", "Showroom", <HomeOutlined />),

    group("g-core", "Nghiệp vụ chính", [
      sub("referral-menu", "Giới thiệu khách", <UserAddOutlined />, [
        link("ref-new", "/dashboard/referrals/new", "Tạo giới thiệu"),
        link("ref-mine", "/dashboard/my-referrals", "Lịch sử của tôi"),
      ]),
      // MANAGER: xem & xử lý khách hàng của nhân viên chi nhánh mình
      has(["ADMIN", "SALES_STAFF", "MANAGER"]) &&
        sub("sales-ops", "Nghiệp vụ Sale", <SolutionOutlined />, [
          link(
            "sale-inventory",
            "/dashboard/sales-inventory",
            "Xử lý khách hàng",
          ),
          link(
            "sale-actioned",
            byModule
              ? "/dashboard/customer-actioned?module=SALES"
              : "/dashboard/customer-actioned",
            "Khách hàng đã xử lý",
          ),
          !isManager &&
            link("sale-contract", "/dashboard/contract", "Hợp đồng bán"),
          link("sale-history", "/dashboard/sales/history", "Lịch sử giao dịch"),
        ]),
      has(["ADMIN", "PURCHASE_STAFF", "APPRAISER", "MANAGER"]) &&
        sub("purchase-ops", "Nghiệp vụ Thu mua", <AccountBookOutlined />, [
          link(
            "pur-tasks",
            "/dashboard/assigned-tasks",
            "Định giá & Thu mua",
          ),
          link(
            "pur-actioned",
            byModule
              ? "/dashboard/customer-actioned?module=PURCHASE"
              : "/dashboard/customer-actioned",
            "Khách hàng đã xử lý",
          ),
          has(["ADMIN", "PURCHASE_STAFF"]) &&
            link("pur-contract", "/dashboard/contract", "Hợp đồng mua"),
          link(
            "pur-history",
            "/dashboard/purchase/history",
            "Lịch sử thu mua",
          ),
        ]),
    ]),

    has(["ADMIN", "MANAGER"]) &&
      group("g-admin", "Quản trị vận hành", [
        sub("manage-leads", "Quản lý khách hàng", <TeamOutlined />, [
          link("customers", "/dashboard/customers", "Phân bổ khách"),
          link("leads", "/dashboard/lead", "Danh sách tổng"),
          link(
            "frozen",
            "/dashboard/frozen-leads",
            "Khách đóng băng",
          ),
          link(
            "admin-contract",
            "/dashboard/contract",
            "Hợp đồng",
            <SnippetsOutlined />,
          ),
          link(
            "late-kpi",
            "/dashboard/late-kpi-report",
            "Báo cáo trễ KPI",
            <BarChartOutlined />,
          ),
        ]),
        sub("manage-cars", "Quản lý kho xe", <CarOutlined />, [
          link("cars", "/dashboard/cars", "Kho xe"),
          link(
            "approval",
            "/dashboard/admin/approval-customer",
            "Duyệt yêu cầu",
            <CheckCircleOutlined />,
          ),
          link(
            "inventory-report",
            "/dashboard/inventory-report",
            "Báo cáo xuất kho",
            <FileTextOutlined />,
          ),
        ]),
      ]),

    group("g-schedule", "Lịch trực", [
      link("schedules", "/dashboard/schedules", "Lịch trực", <ScheduleOutlined />),
    ]),

    has(["ADMIN", "PURCHASE_STAFF", "SALES_STAFF"]) &&
      group("g-today", "Hoạt động hôm nay", [
        link(
          "staff-activities",
          "/dashboard/staff-activities",
          "Hoạt động nhân viên",
          <ClockCircleOutlined />,
        ),
      ]),

    (has(["ADMIN", "MANAGER"]) || isGobal) &&
      group("g-newcar", "IM Xe mới", [
        link(
          "new-car-inbound",
          "/dashboard/new-car-inbound",
          "IM Xe mới",
          <CarOutlined />,
        ),
      ]),

    has(["ADMIN", "MANAGER"]) &&
      group("g-system", "Hệ thống", [
        link("users", "/dashboard/users", "Nhân sự", <TeamOutlined />),
        (role === "ADMIN" || isGobal) &&
          sub("settings", "Cấu hình", <SettingOutlined />, [
            link("set-car", "/dashboard/settings/car-setup", "Mẫu xe"),
            link("set-branch", "/dashboard/settings/branches", "Chi nhánh"),
            link(
              "set-dept",
              "/dashboard/settings/departments",
              "Phòng ban",
            ),
            link(
              "set-lead",
              "/dashboard/settings/lead",
              "Trạng thái khách hàng",
            ),
            link(
              "set-reasons",
              "/dashboard/settings/admin-reasons",
              "Setup lý do",
            ),
          ]),
      ]),

    has(["SALE_MANAGER"]) &&
      link(
        "sm-customers",
        "/sale-manager/customer-list",
        "Danh sách khách hàng",
        <UnorderedListOutlined />,
      ),
    has(["GSM"]) &&
      link(
        "gsm-leads",
        "/dashboard/gsm/leads",
        "Danh sách khách hàng",
        <UnorderedListOutlined />,
      ),
    has(["MARKETING"]) &&
      link(
        "mkt-customers",
        "/dashboard/marketing/listcustomer",
        "Danh sách khách hàng",
        <UnorderedListOutlined />,
      ),

    group("g-account", "Tài khoản", [
      link("profile", "/dashboard/profile", "Hồ sơ của tôi", <UserOutlined />),
    ]),
  ];

  return {
    items: items.filter(Boolean) as MenuItem[],
    hrefByKey,
    parentByKey,
  };
}

/** Tìm mục khớp URL dài nhất (vd: /dashboard/cars/123 -> "Kho xe"). */
function findSelected(pathname: string, hrefByKey: Record<string, string>) {
  let best: string | null = null;
  let bestLen = -1;
  for (const [key, href] of Object.entries(hrefByKey)) {
    const match =
      href === "/"
        ? pathname === "/"
        : pathname === href || pathname.startsWith(href + "/");
    if (match && href.length > bestLen) {
      best = key;
      bestLen = href.length;
    }
  }
  if (!best) return [];
  // Cùng một trang xuất hiện ở nhiều nhóm (vd: Hợp đồng) -> tô sáng tất cả
  const href = hrefByKey[best];
  return Object.keys(hrefByKey).filter((k) => hrefByKey[k] === href);
}

export default function Sidebar({
  role,
  isGobal,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  // Ghi nhớ trạng thái thu gọn giữa các lần tải trang
  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);
  const toggleCollapsed = (value: boolean) => {
    setCollapsed(value);
    localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  };

  const { items, hrefByKey, parentByKey } = useMemo(
    () => buildMenu(role, isGobal, collapsed),
    [role, isGobal, collapsed],
  );

  const selectedKeys = useMemo(
    () => findSelected(pathname, hrefByKey),
    [pathname, hrefByKey],
  );

  // Chỉ mở nhóm chứa trang hiện tại thay vì bung toàn bộ menu
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  useEffect(() => {
    const parents = selectedKeys
      .map((k) => parentByKey[k])
      .filter(Boolean) as string[];
    if (parents.length) {
      setOpenKeys((prev) => Array.from(new Set([...prev, ...parents])));
    }
  }, [selectedKeys, parentByKey]);

  const handleLogout = async () => {
    try {
      await logout();
      localStorage.clear();
      router.replace("/login");
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  const roleInfo = ROLE_LABELS[role];

  const renderContent = (isMobile: boolean) => {
    const compact = collapsed && !isMobile;
    return (
      <div className="flex flex-col h-full bg-[#0B1220]">
        {/* Thương hiệu */}
        <div
          className={`flex items-center gap-3 border-b border-white/6 shrink-0 ${
            compact ? "justify-center px-2 py-5" : "px-5 py-5"
          }`}
        >
          <div className="w-11 h-11 bg-white rounded-xl p-1 shadow-lg shrink-0">
            <img
              src="/storage/images/logo.jpg"
              alt="Toyota Bình Dương"
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
          {!compact && (
            <div className="min-w-0">
              <div className="text-white font-extrabold text-[13px] leading-tight uppercase tracking-wide">
                Toyota Bình Dương
              </div>
              <div className="text-white/45 text-[11px] mt-0.5">
                Hệ thống xe đã qua sử dụng
              </div>
            </div>
          )}
        </div>

        {/* Menu */}
        <Menu
          theme="dark"
          mode="inline"
          inlineCollapsed={compact}
          selectedKeys={selectedKeys}
          openKeys={compact ? undefined : openKeys}
          onOpenChange={(keys) => setOpenKeys(keys as string[])}
          items={items}
          onClick={() => isMobile && onMobileClose()}
          className="sidebar-menu flex-1 min-h-0 overflow-y-auto overflow-x-hidden py-2 border-none!"
          style={{ background: "transparent" }}
        />

        {/* Người dùng & đăng xuất */}
        <div
          className={`shrink-0 border-t border-white/6 ${
            compact ? "px-2 py-3" : "px-4 py-3"
          }`}
        >
          {!compact && roleInfo && (
            <div className="flex items-center gap-2 mb-2 px-1">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ background: roleInfo.color }}
              />
              <span className="text-white/70 text-xs font-medium truncate">
                {roleInfo.label}
              </span>
            </div>
          )}
          <Tooltip title={compact ? "Đăng xuất" : ""} placement="right">
            <button
              type="button"
              onClick={handleLogout}
              className={`w-full flex items-center gap-3 rounded-lg h-10 text-sm font-medium text-red-300 hover:text-white hover:bg-red-500/80 transition-colors ${
                compact ? "justify-center" : "px-3"
              }`}
            >
              <LogoutOutlined />
              {!compact && <span>Đăng xuất</span>}
            </button>
          </Tooltip>
        </div>
      </div>
    );
  };

  return (
    <>
      <Drawer
        placement="left"
        onClose={onMobileClose}
        open={mobileOpen}
        styles={{ body: { padding: 0 } }}
        size={280}
        closable={false}
      >
        {renderContent(true)}
      </Drawer>

      <Sider
        width={264}
        collapsible
        collapsed={collapsed}
        onCollapse={toggleCollapsed}
        collapsedWidth={80}
        theme="dark"
        className="hidden! lg:block! h-dvh shadow-xl z-40"
      >
        {renderContent(false)}
      </Sider>

      <style jsx global>{`
        .sidebar-menu {
          scrollbar-color: rgba(255, 255, 255, 0.15) transparent;
        }
        .sidebar-menu .ant-menu-item-group-title {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          padding-top: 18px !important;
        }
        .sidebar-menu .ant-menu-item-selected {
          box-shadow: inset 3px 0 0 #eb0a1e;
        }
        .sidebar-menu .ant-menu-item-selected .anticon {
          color: #ff4d5e;
        }
      `}</style>
    </>
  );
}
