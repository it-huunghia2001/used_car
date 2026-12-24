"use client";

import React from "react";
import { Descriptions } from "antd";
import { SwapOutlined } from "@ant-design/icons";
import { formatVN, type TransferTicketData } from "@/lib/branch-transfer";
import { getLeadStatusHelper } from "@/lib/status-helper";

/** Phiếu chuyển giao (chỉ đọc), hiển thị ở cả hồ sơ bên giao và bên nhận */
export default function TransferTicket({
  transferIn,
  transferOut,
  className = "",
}: {
  transferIn?: TransferTicketData | null;
  transferOut?: TransferTicketData | null;
  className?: string;
}) {
  const t = transferOut || transferIn;
  if (!t) return null;
  const again = t.kind === "RE_REFERRAL";

  return (
    <div
      className={`rounded-lg border border-purple-200 bg-purple-50 p-3 ${className}`}
    >
      <div className="mb-2 text-sm font-semibold text-purple-800">
        <SwapOutlined className="mr-2" />
        {again
          ? transferOut
            ? `Đã được giới thiệu lại tại ${t.toBranchName}`
            : `Khách giới thiệu lại, từng đóng băng tại ${t.fromBranchName}`
          : transferOut
            ? `Đã chuyển giao sang ${t.toBranchName}`
            : `Khách chuyển giao từ ${t.fromBranchName}`}
      </div>
      <Descriptions
        bordered
        size="small"
        column={{ xs: 1, sm: 2, md: 2, lg: 2, xl: 2, xxl: 2 }}
        className="bg-white"
        items={[
          { key: "at", label: "Thời điểm", children: formatVN(t.transferredAt) },
          {
            key: "by",
            label: again ? "Người giới thiệu mới" : "Người chuyển",
            children: t.transferredByName,
          },
          {
            key: "status",
            label: "Trạng thái trước",
            children: getLeadStatusHelper(t.previousStatus).label,
          },
          { key: "frozen", label: "Đóng băng lúc", children: formatVN(t.frozenAt) },
          {
            key: "frozenReason",
            label: "Lý do đóng băng",
            span: "filled",
            children: t.frozenReason || "Không rõ",
          },
          {
            key: "assignee",
            label: "Phụ trách cũ",
            children: t.previousAssigneeName || "Chưa giao",
          },
          {
            key: "referrer",
            label: "Giới thiệu cũ",
            children: t.previousReferrerName || "Không rõ",
          },
          { key: "count", label: "Đã chăm sóc", children: `${t.careCount} lần` },
          { key: "last", label: "Gần nhất", children: formatVN(t.lastCareAt) },
          ...(again
            ? []
            : [
                {
                  key: "reason",
                  label: "Lý do chuyển",
                  span: "filled" as const,
                  children: (
                    <span className="whitespace-pre-wrap">{t.reason}</span>
                  ),
                },
              ]),
        ]}
      />
    </div>
  );
}
