/* eslint-disable @typescript-eslint/no-explicit-any */
import React from "react";
import { Tag } from "antd";
import {
  PhoneOutlined,
  CalendarOutlined,
  EnvironmentOutlined,
  SafetyOutlined,
  CarOutlined,
  UserSwitchOutlined,
  InfoCircleOutlined,
  ArrowRightOutlined,
} from "@ant-design/icons";
import { UrgencyBadge } from "@/lib/urgencyBadge";
import { translateSource } from "@/utils/excel-helper";
import { InspectTag } from "@/components/workspace/ui";

// Một dòng thông tin: nhãn nhỏ phía trên, giá trị phía dưới
const Field = ({
  icon,
  label,
  children,
}: {
  icon?: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) => (
  <div className="min-w-0">
    <div className="text-[11px] font-medium uppercase tracking-wide text-gray-400 flex items-center gap-1.5">
      {icon}
      {label}
    </div>
    <div className="mt-0.5 text-[13px] text-gray-800">{children}</div>
  </div>
);

const TYPE_TAG: Record<string, { label: string; color: string }> = {
  SELL: { label: "Khách bán xe", color: "volcano" },
  BUY: { label: "Khách mua xe", color: "green" },
  VALUATION: { label: "Định giá", color: "gold" },
  SELL_TRADE_NEW: { label: "Đổi cũ lấy mới", color: "blue" },
  SELL_TRADE_USED: { label: "Đổi cũ lấy cũ", color: "purple" },
};

const Muted = ({ children }: { children: React.ReactNode }) => (
  <span className="text-gray-400 italic">{children}</span>
);

export const CustomerBanner = ({ customerData, renderTime }: any) => {
  const c = customerData || {};
  const isBuy = c.type === "BUY";
  const notInspected = c.inspectStatus === "NOT_INSPECTED";

  return (
    <div className="mb-4 rounded-xl border border-gray-200 bg-white overflow-hidden">
      {/* Dòng đầu: tên + liên hệ */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 bg-gray-50/70 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xl font-bold text-gray-900">{c.fullName}</span>
            <UrgencyBadge type={c.urgencyLevel ?? null} />
            {TYPE_TAG[c.type] && (
              <Tag color={TYPE_TAG[c.type].color} className="m-0!">
                {TYPE_TAG[c.type].label}
              </Tag>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            {c.phone && (
              <a href={`tel:${c.phone}`} className="font-semibold text-blue-700! hover:underline">
                <PhoneOutlined className="mr-1" />
                {c.phone}
              </a>
            )}
            {(c.province || c.address) && (
              <span className="text-gray-500">
                <EnvironmentOutlined className="mr-1" />
                {[c.address, c.province].filter(Boolean).join(", ")}
              </span>
            )}
          </div>
        </div>

        {/* Hẹn tiếp theo */}
        <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-2.5 min-w-[220px]">
          <div className="text-[11px] font-medium uppercase tracking-wide text-blue-700">
            <CalendarOutlined className="mr-1" /> Hẹn liên hệ tiếp theo
          </div>
          <div className="text-sm font-semibold text-gray-900 mt-0.5">
            {c.nextContactAt ? renderTime(c.nextContactAt) : <Muted>Chưa đặt hẹn</Muted>}
          </div>
          {c.nextContactNote && (
            <div className="text-xs text-gray-600 mt-0.5 line-clamp-2">{c.nextContactNote}</div>
          )}
        </div>
      </div>

      {/* Lưới thông tin */}
      <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field icon={<CarOutlined />} label="Xe">
          <span className="font-medium">{c.carModel?.name || <Muted>Chưa xác định</Muted>}</span>
          {c.licensePlate && (
            <span className="ml-1.5 rounded border border-gray-300 bg-gray-50 px-1.5 text-[11px] font-mono font-semibold">
              {c.licensePlate}
            </span>
          )}
          {c.tradeInModel?.name && (
            <div className="text-xs text-gray-500 mt-0.5">
              <ArrowRightOutlined className="text-red-400 mr-1" />
              Muốn đổi sang <b className="text-gray-700">{c.tradeInModel.name}</b>
            </div>
          )}
        </Field>

        <Field icon={<UserSwitchOutlined />} label={`Nguồn · ${translateSource(c.source)}`}>
          <span className="font-medium">{c.referrer?.fullName || "Hệ thống"}</span>
          {c.referrer?.phone && <span className="text-gray-500"> · {c.referrer.phone}</span>}
        </Field>

        <Field icon={<PhoneOutlined />} label="Liên hệ gần nhất">
          {c.lastContactAt ? renderTime(c.lastContactAt) : <Muted>Chưa liên hệ</Muted>}
        </Field>

        {!isBuy ? (
          <Field icon={<SafetyOutlined />} label="Giám định">
            <div className="flex flex-wrap items-center gap-1.5">
              <InspectTag status={c.inspectStatus} />
              <span>{c.inspectorRef?.fullName || <Muted>Chưa phân công</Muted>}</span>
            </div>
            {c.inspectLocation && (
              <div className="text-xs text-gray-500 mt-0.5">
                <EnvironmentOutlined className="mr-1" />
                {c.inspectLocation}
              </div>
            )}
          </Field>
        ) : (
          <Field icon={<InfoCircleOutlined />} label="Lý do mua xe">
            {c.buyReason?.name || <Muted>Chưa ghi nhận</Muted>}
          </Field>
        )}
      </div>

      {/* Lưu ý khi chưa xem xe */}
      {!isBuy && notInspected && (
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-amber-100 bg-amber-50/60 px-5 py-2.5 text-xs">
          <span>
            <Tag color="warning" className="m-0! mr-1.5!">
              Chưa xem xe
            </Tag>
            Nguyên nhân:{" "}
            <b className="text-gray-800">{c.notSeenReasonRef?.name || "Chưa ghi nhận"}</b>
          </span>
          <span>
            Lý do bán xe: <b className="text-gray-800">{c.sellReason?.name || "Chưa ghi nhận"}</b>
          </span>
        </div>
      )}
    </div>
  );
};
