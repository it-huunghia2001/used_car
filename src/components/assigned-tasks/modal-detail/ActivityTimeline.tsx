/* eslint-disable @typescript-eslint/no-explicit-any */
import React from "react";
import { Timeline, Tag, Empty } from "antd";
import dayjs from "@/lib/dayjs";
import { getLeadStatusHelper } from "@/lib/status-helper";

// Danh sách tương tác (trước đây là một Card lồng trong Card, nền xám đậm)
export const ActivityTimeline = ({ activities }: any) => {
  if (!activities?.length)
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có lịch sử" />;

  return (
    <Timeline
      className="pt-2"
      items={activities.map((act: any) => {
        const st = act.status ? getLeadStatusHelper(act.status) : null;
        return {
          key: act.id,
          color: st?.color === "success" ? "green" : "blue",
          content: (
            <div className="pb-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-xs font-semibold text-gray-800">
                  {act.user?.fullName || "Hệ thống"}
                </span>
                {st && (
                  <Tag color={st.color} className="m-0! text-[10px] leading-4 px-1.5">
                    {st.label}
                  </Tag>
                )}
              </div>
              <div className="text-[11px] text-gray-400">
                {dayjs(act.createdAt).format("HH:mm · DD/MM/YYYY")}
              </div>
              {act.note && (
                <div className="mt-1 rounded-lg bg-gray-50 border border-gray-100 px-2.5 py-1.5 text-[13px] text-gray-700 whitespace-pre-wrap break-words">
                  {act.note}
                </div>
              )}
            </div>
          ),
        };
      })}
    />
  );
};
