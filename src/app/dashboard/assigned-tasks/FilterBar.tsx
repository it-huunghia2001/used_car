"use client";

import React, { useEffect, useState } from "react";
import { Input, Select, DatePicker, Button } from "antd";
import { SearchOutlined, CarOutlined, FilterOutlined } from "@ant-design/icons";
import dayjs from "@/lib/dayjs";

export interface WorkFilters {
  searchText: string;
  licensePlate: string;
  inspectStatus: string;
  dateRange: [string, string] | null; // ISO "YYYY-MM-DD" (gửi được qua server action)
}

export const EMPTY_FILTERS: WorkFilters = {
  searchText: "",
  licensePlate: "",
  inspectStatus: "ALL",
  dateRange: null,
};

interface FilterBarProps {
  filters: WorkFilters;
  onApply: (f: WorkFilters) => void;
  loading: boolean;
}

/**
 * Ô chữ (tên/SĐT, biển số) chỉ áp dụng khi bấm Tìm hoặc Enter
 * (trước đây mỗi lần gõ phím đều gọi server).
 * Chọn trạng thái / khoảng ngày áp dụng ngay.
 */
export const FilterBar: React.FC<FilterBarProps> = ({ filters, onApply, loading }) => {
  const [draft, setDraft] = useState<WorkFilters>(filters);
  // Mobile: chỉ hiện ô tìm kiếm, các bộ lọc khác nằm trong phần mở rộng
  const [expanded, setExpanded] = useState(false);
  const extraCount =
    (filters.licensePlate ? 1 : 0) +
    (filters.inspectStatus !== "ALL" ? 1 : 0) +
    (filters.dateRange ? 1 : 0);
  useEffect(() => setDraft(filters), [filters]);

  const apply = (patch: Partial<WorkFilters> = {}) => onApply({ ...draft, ...patch });
  const hasFilter =
    !!filters.searchText ||
    !!filters.licensePlate ||
    filters.inspectStatus !== "ALL" ||
    !!filters.dateRange;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        allowClear
        placeholder="Tên hoặc SĐT khách..."
        prefix={<SearchOutlined className="text-gray-400" />}
        value={draft.searchText}
        onChange={(e) => {
          setDraft({ ...draft, searchText: e.target.value });
          if (!e.target.value && filters.searchText) apply({ searchText: "" });
        }}
        onPressEnter={() => apply()}
        className="flex-1 min-w-0 md:flex-none md:w-56!"
      />
      <Button
        className="md:hidden!"
        icon={<FilterOutlined />}
        type={expanded || extraCount ? "primary" : "default"}
        ghost={!expanded && !!extraCount}
        onClick={() => setExpanded((v) => !v)}
      >
        Lọc{extraCount ? ` (${extraCount})` : ""}
      </Button>
      <div className={`${expanded ? "flex" : "hidden"} md:contents w-full flex-col gap-2`}>
      <Input
        allowClear
        placeholder="Biển số"
        prefix={<CarOutlined className="text-gray-400" />}
        value={draft.licensePlate}
        onChange={(e) => {
          setDraft({ ...draft, licensePlate: e.target.value.toUpperCase() });
          if (!e.target.value && filters.licensePlate) apply({ licensePlate: "" });
        }}
        onPressEnter={() => apply()}
        className="w-full! md:w-36!"
      />
      <Select
        value={draft.inspectStatus}
        onChange={(v) => apply({ inspectStatus: v })}
        className="w-full! md:w-44!"
        options={[
          { label: "Mọi trạng thái xem xe", value: "ALL" },
          { label: "Đã xem xe", value: "INSPECTED" },
          { label: "Hẹn xem xe", value: "APPOINTED" },
          { label: "Chưa xem xe", value: "NOT_INSPECTED" },
        ]}
      />
      <DatePicker.RangePicker
        format="DD/MM/YYYY"
        placeholder={["Nhận từ ngày", "Đến ngày"]}
        value={
          draft.dateRange ? [dayjs(draft.dateRange[0]), dayjs(draft.dateRange[1])] : null
        }
        onChange={(v) =>
          apply({
            dateRange:
              v?.[0] && v?.[1]
                ? [v[0].format("YYYY-MM-DD"), v[1].format("YYYY-MM-DD")]
                : null,
          })
        }
        className="w-full! md:w-60!"
      />
      </div>
      <Button
        type="primary"
        icon={<SearchOutlined />}
        loading={loading}
        onClick={() => apply()}
        className="hidden! md:inline-flex!"
      >
        Tìm
      </Button>
      {hasFilter && (
        <Button type="link" className="px-1!" onClick={() => onApply(EMPTY_FILTERS)}>
          Xóa bộ lọc
        </Button>
      )}
    </div>
  );
};
