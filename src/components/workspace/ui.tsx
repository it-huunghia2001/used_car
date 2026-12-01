/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

// Các thành phần giao diện dùng chung cho trang làm việc của nhân viên
// (Xử lý khách hàng / Định giá & Thu mua) và các modal liên quan.

import React, { useEffect, useState } from "react";
import { Tag, Tooltip } from "antd";
import {
  CarOutlined,
  ClockCircleOutlined,
  PhoneOutlined,
} from "@ant-design/icons";
import dayjs from "@/lib/dayjs";
import { UrgencyBadge } from "@/lib/urgencyBadge";

// ---------- Tiêu đề trang ----------
export function PageHeader({
  icon,
  title,
  subtitle,
  actions,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-lg md:text-2xl font-bold text-gray-900 m-0 flex items-center gap-2">
          <span className="text-blue-700">{icon}</span>
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13px] md:text-sm text-gray-500 mt-0.5 md:mt-1 mb-0">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

// ---------- Bộ lọc dạng chip ----------
export interface ChipOption {
  value: string;
  label: React.ReactNode;
  count?: number;
  tone?: "default" | "danger" | "warning" | "info";
}

const TONE_BADGE: Record<string, string> = {
  default: "bg-gray-100 text-gray-600",
  danger: "bg-red-100 text-red-700",
  warning: "bg-amber-100 text-amber-800",
  info: "bg-blue-100 text-blue-700",
};

export function FilterChips({
  options,
  value,
  onChange,
}: {
  options: ChipOption[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`shrink-0 inline-flex items-center gap-2 rounded-full border px-3.5 h-9 text-sm font-medium transition-colors ${
              active
                ? "bg-blue-700 border-blue-700 text-white"
                : "bg-white border-gray-200 text-gray-700 hover:border-blue-300"
            }`}
          >
            {o.label}
            {o.count !== undefined && (
              <span
                className={`min-w-6 rounded-full px-1.5 text-xs leading-5 ${
                  active ? "bg-white/20 text-white" : TONE_BADGE[o.tone || "default"]
                }`}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Đồng hồ dùng chung ----------
// Một bộ đếm cho cả trang thay vì mỗi dòng một setInterval
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => dayjs());
  useEffect(() => {
    const t = setInterval(() => setNow(dayjs()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function formatDuration(minutes: number) {
  const m = Math.abs(Math.round(minutes));
  if (m < 60) return `${m} phút`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ ${m % 60 ? `${m % 60}p` : ""}`.trim();
  const d = Math.floor(h / 24);
  return `${d} ngày ${h % 24 ? `${h % 24} giờ` : ""}`.trim();
}

/**
 * Hạn xử lý KPI.
 * - Khách tự khai thác: không tính hạn, chỉ hiện giờ hẹn
 * - Còn hạn: "Còn 2 giờ" (xanh), dưới 15 phút chuyển đỏ
 * - Quá hạn: "Trễ 45 phút" (đỏ)
 */
export function DeadlineInfo({
  deadline,
  scheduledAt,
  isSelfCreated,
  now,
  align = "left",
}: {
  deadline?: string | Date | null;
  scheduledAt?: string | Date | null;
  isSelfCreated?: boolean;
  now: dayjs.Dayjs;
  align?: "left" | "right";
}) {
  const alignCls = align === "right" ? "items-end text-right" : "items-start";
  const appointment = scheduledAt || deadline;

  if (isSelfCreated) {
    return (
      <div className={`flex flex-col gap-0.5 ${alignCls}`}>
        <Tag color="blue" className="m-0! text-[11px]">
          Tự khai thác
        </Tag>
        {appointment && (
          <span className="text-xs text-gray-500">
            Hẹn {dayjs(appointment).format("HH:mm DD/MM")}
          </span>
        )}
      </div>
    );
  }
  if (!deadline) return <span className="text-xs text-gray-400">—</span>;

  const minutesLeft = dayjs(deadline).diff(now, "minute");
  const overdue = minutesLeft < 0;
  const urgent = !overdue && minutesLeft < 15;

  return (
    <Tooltip title={`Hạn xử lý: ${dayjs(deadline).format("HH:mm DD/MM/YYYY")}`}>
      <div className={`flex flex-col gap-0.5 ${alignCls}`}>
        <span
          className={`inline-flex items-center gap-1 text-[13px] font-semibold ${
            overdue || urgent ? "text-red-600" : "text-emerald-700"
          }`}
        >
          <ClockCircleOutlined />
          {overdue
            ? `Trễ ${formatDuration(-minutesLeft)}`
            : `Còn ${formatDuration(minutesLeft)}`}
        </span>
        <span className="text-xs text-gray-400">
          Hạn {dayjs(deadline).format("HH:mm DD/MM")}
        </span>
      </div>
    </Tooltip>
  );
}

// ---------- Trạng thái xem xe (giám định) ----------
const INSPECT: Record<string, { label: string; color: string }> = {
  INSPECTED: { label: "Đã xem xe", color: "success" },
  APPOINTED: { label: "Hẹn xem xe", color: "warning" },
  NOT_INSPECTED: { label: "Chưa xem xe", color: "error" },
};

export function InspectTag({ status }: { status?: string | null }) {
  if (!status || !INSPECT[status]) return null;
  return (
    <Tag color={INSPECT[status].color} className="m-0! text-[11px]">
      {INSPECT[status].label}
    </Tag>
  );
}

// ---------- Ô khách hàng / ô xe ----------
export function CustomerCell({
  customer,
  onCall,
}: {
  customer: any;
  onCall?: () => void;
}) {
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-semibold text-gray-900 truncate">
          {customer?.fullName || "Khách chưa định danh"}
        </span>
        <UrgencyBadge type={customer?.urgencyLevel ?? null} />
      </div>
      {customer?.phone && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCall?.();
          }}
          className="text-xs text-blue-700 hover:underline w-fit text-left"
        >
          <PhoneOutlined className="mr-1" />
          {customer.phone}
        </button>
      )}
    </div>
  );
}

export function CarCell({ customer }: { customer: any }) {
  const lc = customer?.leadCar;
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <div className="text-[13px] text-gray-800 truncate">
        <CarOutlined className="text-gray-400 mr-1" />
        <span className="font-medium">
          {customer?.carModel?.name || lc?.modelName || (
            <span className="text-gray-400 italic">Chưa chọn xe</span>
          )}
        </span>
        {customer?.carYear && (
          <span className="text-gray-500"> · {customer.carYear}</span>
        )}
      </div>
      {(customer?.licensePlate || lc?.licensePlate) && (
        <span className="w-fit rounded border border-gray-300 bg-gray-50 px-1.5 text-[11px] font-mono font-semibold text-gray-700">
          {customer?.licensePlate || lc?.licensePlate}
        </span>
      )}
    </div>
  );
}

// ---------- Tiêu đề modal thống nhất ----------
export function ModalTitle({
  icon,
  title,
  subtitle,
  tone = "blue",
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  tone?: "blue" | "green" | "red" | "amber";
}) {
  const toneCls: Record<string, string> = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-700",
  };
  return (
    <div className="flex items-center gap-3 pr-6">
      <span
        className={`h-9 w-9 shrink-0 rounded-lg inline-flex items-center justify-center text-base ${toneCls[tone]}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-base font-semibold text-gray-900 leading-tight">
          {title}
        </div>
        {subtitle && (
          <div className="text-xs font-normal text-gray-500 mt-0.5 truncate">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}

/** Thông báo lỗi từ kết quả server action (luôn có nội dung) */
export function errorText(res: any, fallback = "Không thể xử lý, vui lòng thử lại") {
  return (res && (res.error || res.message)) || fallback;
}
