/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React from "react";
import { Tag, Tooltip, Button } from "antd";
import {
  PhoneOutlined,
  CloseCircleOutlined,
  CheckOutlined,
  CalendarOutlined,
  UserOutlined,
} from "@ant-design/icons";
import dayjs from "@/lib/dayjs";
import { getLeadStatusHelper } from "@/lib/status-helper";
import {
  CarCell,
  CustomerCell,
  DeadlineInfo,
  InspectTag,
  formatDuration,
} from "@/components/workspace/ui";
import { UrgencyBadge } from "@/lib/urgencyBadge";

// Màu chữ cho loại nhu cầu (dùng trên mobile, gọn hơn Tag)
const TYPE_TEXT: Record<string, string> = {
  volcano: "text-orange-600",
  green: "text-emerald-600",
  gold: "text-amber-600",
  blue: "text-blue-600",
  purple: "text-purple-600",
};

/** Nhãn thời gian ngắn gọn cho mobile: 1 viên thuốc màu ở góc phải */
function TimePill({
  isTask,
  isSelf,
  item,
  customer,
  now,
}: {
  isTask?: boolean;
  isSelf: boolean;
  item: any;
  customer: any;
  now: dayjs.Dayjs;
}) {
  const base = "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none whitespace-nowrap";
  if (!isTask)
    return (
      <span className={`${base} bg-gray-100 text-gray-600`}>
        {dayjs(customer?.createdAt).format("DD/MM/YY")}
      </span>
    );
  const appt = item.scheduledAt || item.deadlineAt;
  if (isSelf)
    return (
      <span className={`${base} bg-blue-50 text-blue-700`}>
        Hẹn {appt ? dayjs(appt).format("HH:mm DD/MM") : "—"}
      </span>
    );
  if (!item.deadlineAt) return null;
  const left = dayjs(item.deadlineAt).diff(now, "minute");
  if (left < 0)
    return <span className={`${base} bg-red-50 text-red-600`}>Trễ {formatDuration(-left)}</span>;
  return (
    <span className={`${base} ${left < 15 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-700"}`}>
      Còn {formatDuration(left)}
    </span>
  );
}

export type TaskAction = "DETAIL" | "CALL" | "APPROVE" | "LOSE";

const TYPE_LABEL: Record<string, { label: string; color: string }> = {
  SELL: { label: "Khách bán xe", color: "volcano" },
  BUY: { label: "Khách mua xe", color: "green" },
  VALUATION: { label: "Định giá", color: "gold" },
  SELL_TRADE_NEW: { label: "Đổi cũ lấy mới", color: "blue" },
  SELL_TRADE_USED: { label: "Đổi cũ lấy cũ", color: "purple" },
};

function formatPrice(v: any) {
  if (v === null || v === undefined || v === "") return null;
  const raw = String(v).trim();
  // Giá nhập dạng chữ ("1 tỷ", "350tr"...) hoặc số quá nhỏ: giữ nguyên như nhân viên nhập
  if (/[^\d.,\s]/.test(raw)) return raw;
  const n = Number(raw.replace(/[^\d]/g, ""));
  if (!n || n < 1000) return raw;
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 0 })} triệu`;
  return `${n.toLocaleString("vi-VN")} đ`;
}

interface TaskCardProps {
  item: any;
  isTask?: boolean;
  now: dayjs.Dayjs;
  currentUserId?: string;
  /** Quản lý xem: hiện tên nhân viên phụ trách */
  showOwner?: boolean;
  onAction: (type: TaskAction, record: any) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  item,
  isTask,
  now,
  currentUserId,
  showOwner,
  onAction,
}) => {
  const customer = isTask ? item.customer : item;
  // Tự giới thiệu = người giới thiệu cũng là nhân viên phụ trách
  const ownerId = customer?.assignedToId || currentUserId;
  const isSelf =
    !!customer?.isSelfCreated ||
    (!!ownerId && customer?.referrerId === ownerId);
  const ownerName = showOwner
    ? (isTask ? item.assignee?.fullName : customer?.assignedTo?.fullName) || "—"
    : null;
  // Dùng trạng thái trễ do server tính theo cấu hình (không tự cộng cứng 30 phút)
  const overdue = isTask && !isSelf && !!item.isOverdue;
  const type = TYPE_LABEL[customer?.type];
  const status = !isTask ? getLeadStatusHelper(customer?.status) : null;
  const price = formatPrice(customer?.expectedPrice ?? customer?.leadCar?.expectedPrice);

  return (
    <div
      onClick={() => onAction("DETAIL", item)}
      className={`group relative cursor-pointer rounded-xl border bg-white p-4 shadow-sm transition-colors hover:border-blue-300 ${
        overdue ? "border-red-200" : "border-gray-100"
      }`}
    >
      {overdue && <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r bg-red-500" />}

      {/* ===== MOBILE: bố cục gọn, thông tin chính trên 3 dòng ===== */}
      <div className="md:hidden">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="truncate text-[15px] font-semibold text-gray-900">
                {customer?.fullName || "Khách chưa định danh"}
              </span>
              <span className="shrink-0 scale-90 origin-left">
                <UrgencyBadge type={customer?.urgencyLevel ?? null} />
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
              {type && (
                <span className={`font-medium ${TYPE_TEXT[type.color] || ""}`}>{type.label}</span>
              )}
              {status && (
                <>
                  <span className="text-gray-300">•</span>
                  <span>{status.label}</span>
                </>
              )}
              {ownerName && (
                <>
                  <span className="text-gray-300">•</span>
                  <span className="truncate">
                    <UserOutlined className="mr-0.5" />
                    {ownerName}
                  </span>
                </>
              )}
            </div>
          </div>
          <TimePill isTask={isTask} isSelf={isSelf} item={item} customer={customer} now={now} />
        </div>

        <div className="mt-3 rounded-lg bg-gray-50 px-3 py-2">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="truncate font-medium text-gray-800">
              {customer?.carModel?.name || customer?.leadCar?.modelName || (
                <span className="italic text-gray-400">Chưa chọn xe</span>
              )}
              {customer?.carYear && <span className="font-normal text-gray-500"> · {customer.carYear}</span>}
            </span>
            {customer?.licensePlate && (
              <span className="shrink-0 rounded border border-gray-300 bg-white px-1.5 text-[11px] font-mono font-semibold text-gray-700">
                {customer.licensePlate}
              </span>
            )}
          </div>
          {(customer?.inspectStatus || price) && (
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <InspectTag status={customer?.inspectStatus} />
              {price && (
                <span className="text-xs text-gray-500">
                  Giá KH <b className="text-emerald-700">{price}</b>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <Button
            icon={<PhoneOutlined />}
            onClick={() => onAction("CALL", item)}
            className="h-10!"
          >
            Gọi
          </Button>
          <Button
            type="primary"
            icon={<CheckOutlined />}
            onClick={() => onAction("APPROVE", item)}
            className="h-10! flex-1"
          >
            Chốt
          </Button>
          <Button
            danger
            aria-label="Dừng hồ sơ"
            icon={<CloseCircleOutlined />}
            onClick={() => onAction("LOSE", item)}
            className="h-10! w-10!"
          />
        </div>
      </div>

      {/* ===== DESKTOP ===== */}
      <div className="hidden md:grid md:grid-cols-12 md:items-center gap-3">
        {/* Khách hàng */}
        <div className="md:col-span-4 flex flex-col gap-1.5 min-w-0">
          <CustomerCell customer={customer} onCall={() => onAction("CALL", item)} />
          <div className="flex flex-wrap gap-1">
            {type && (
              <Tag color={type.color} className="m-0! text-[11px]">
                {type.label}
              </Tag>
            )}
            {status && (
              <Tag color={status.color} className="m-0! text-[11px]">
                {status.label}
              </Tag>
            )}
            {ownerName && (
              <Tag icon={<UserOutlined />} className="m-0! text-[11px]">
                {ownerName}
              </Tag>
            )}
          </div>
        </div>

        {/* Xe */}
        <div className="md:col-span-3 flex flex-col gap-1.5 min-w-0">
          <CarCell customer={customer} />
          <div className="flex flex-wrap items-center gap-1.5">
            <InspectTag status={customer?.inspectStatus} />
            {price && (
              <span className="text-xs text-gray-600">
                Giá KH: <b className="text-emerald-700">{price}</b>
              </span>
            )}
          </div>
        </div>

        {/* Thời gian */}
        <div className="md:col-span-2">
          {isTask ? (
            <DeadlineInfo
              deadline={item.deadlineAt}
              scheduledAt={item.scheduledAt}
              isSelfCreated={isSelf}
              now={now}
            />
          ) : (
            <div className="flex flex-col gap-0.5 text-xs text-gray-500">
              <span>
                <CalendarOutlined className="mr-1" />
                Nhận {dayjs(customer?.createdAt).format("DD/MM/YYYY")}
              </span>
              {customer?.referrer?.fullName && (
                <span className="truncate">
                  <UserOutlined className="mr-1" />
                  GT: {customer.referrer.fullName}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Thao tác */}
        <div
          className="md:col-span-3 flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Tooltip title="Gọi & ghi nhận tương tác">
            <Button icon={<PhoneOutlined />} onClick={() => onAction("CALL", item)} />
          </Tooltip>
          <Button type="primary" icon={<CheckOutlined />} onClick={() => onAction("APPROVE", item)}>
            Chốt
          </Button>
          <Tooltip title="Dừng hồ sơ">
            <Button
              danger
              type="text"
              icon={<CloseCircleOutlined />}
              onClick={() => onAction("LOSE", item)}
            />
          </Tooltip>
        </div>
      </div>
    </div>
  );
};
