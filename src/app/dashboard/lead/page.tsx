/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Table,
  Tag,
  Card,
  Input,
  Select,
  Button,
  message,
  DatePicker,
  Spin,
  Empty,
  Popconfirm,
  Tooltip,
  Badge,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CarOutlined,
  SearchOutlined,
  ReloadOutlined,
  PhoneOutlined,
  AlertOutlined,
  FileExcelOutlined,
  EnvironmentOutlined,
  DeleteOutlined,
  ArrowRightOutlined,
  UserOutlined,
  DatabaseOutlined,
  LockOutlined,
} from "@ant-design/icons";
import {
  deleteCustomerAction,
  getLeadPageContextAction,
  getLeadsAction,
  getOverdueCustomersAction,
} from "@/actions/customer-actions";
import { getBranchesAction } from "@/actions/branch-actions";
import dayjs from "@/lib/dayjs";
import { getLeadStatusHelper } from "@/lib/status-helper";
import { getExportCustomerData } from "@/actions/export-actions";
import { handleExportFullCustomerExcel } from "@/utils/excel-helper";
import LeadDetailModal from "@/components/LeadDetailCustomer";
import { UrgencyBadge } from "@/lib/urgencyBadge";
import LeadsOverdueModal from "@/components/lead/LeadsOverdueComponent";

type PageContext = NonNullable<
  Awaited<ReturnType<typeof getLeadPageContextAction>>
>;

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  SELL: { label: "Khách bán xe", color: "volcano" },
  BUY: { label: "Khách mua xe", color: "green" },
  VALUATION: { label: "Định giá", color: "gold" },
  SELL_TRADE_NEW: { label: "Đổi cũ lấy mới", color: "blue" },
  SELL_TRADE_USED: { label: "Đổi cũ lấy cũ", color: "purple" },
};

const TYPE_FILTERS = [
  { value: "ALL", label: "Tất cả nhu cầu" },
  { value: "SELL", label: "Khách bán xe (thu mua)" },
  { value: "BUY", label: "Khách mua xe" },
  { value: "TRADE", label: "Đổi xe" },
  { value: "VALUATION", label: "Định giá" },
];

// Bộ lọc nhanh theo trạng thái (theo thứ tự quy trình)
const STATUS_CHIPS = [
  "ALL",
  "NEW",
  "ASSIGNED",
  "PENDING_VIEW",
  "FOLLOW_UP",
  "CONTACTED",
  "INSPECTING",
  "PENDING_DEAL_APPROVAL",
  "PENDING_LOSE_APPROVAL",
  "REJECTED_APPROVAL",
  "DEAL_DONE",
  "LOSE",
  "FROZEN",
  "TRANSFERRED",
  "CANCELLED",
];

const typeTag = (type: string) => {
  const c = TYPE_CONFIG[type] || { label: type, color: "default" };
  return (
    <Tag color={c.color} className="m-0! font-semibold">
      {c.label}
    </Tag>
  );
};

const statusTag = (status: string) => {
  const { label, color, icon } = getLeadStatusHelper(status);
  return (
    <Tag icon={icon} color={color} className="m-0! font-medium">
      {label}
    </Tag>
  );
};

export default function LeadsPage() {
  const [msg, msgCtx] = message.useMessage();

  const [ctx, setCtx] = useState<PageContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);

  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [overdueCount, setOverdueCount] = useState(0);
  const [isOverdueModalOpen, setIsOverdueModalOpen] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [tempSearch, setTempSearch] = useState("");

  const [filters, setFilters] = useState({
    page: 1,
    limit: 20,
    search: "",
    status: "ALL",
    type: "ALL",
    branch: "ALL",
    startDate: undefined as string | undefined,
    endDate: undefined as string | undefined,
  });

  const isGlobal = !!ctx?.isGlobal;

  // Có được xóa khách này không (server vẫn kiểm tra lại)
  const canDelete = (lead: any) =>
    !!ctx &&
    !lead.transferIn &&
    !lead.transferOut &&
    (ctx.canDeleteAny ||
      (ctx.canDeleteOwnBranch && !!ctx.branchId && lead.branchId === ctx.branchId));

  // ---- Tải dữ liệu ----
  useEffect(() => {
    getLeadPageContextAction().then((c) => c && setCtx(c));
    getBranchesAction()
      .then((res) => {
        const list = Array.isArray(res) ? res : (res as any)?.data || [];
        setBranches(list);
      })
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, overdue] = await Promise.all([
        getLeadsAction(filters),
        // Số quá hạn theo đúng chi nhánh đang lọc (server tự khóa chi nhánh nếu không phải admin)
        getOverdueCustomersAction({ branchId: filters.branch }),
      ]);
      setData(res.data || []);
      setTotal(res.total || 0);
      setStatusCounts((res as any).statusCounts || {});
      setOverdueCount(overdue?.length || 0);
    } catch {
      msg.error("Lỗi tải dữ liệu");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const setFilter = (patch: Partial<typeof filters>) =>
    setFilters((prev) => ({ ...prev, page: 1, ...patch }));

  // ---- Thao tác ----
  const onExportExcel = async () => {
    setExportLoading(true);
    try {
      const sDate = filters.startDate
        ? dayjs(filters.startDate).startOf("day").toDate()
        : undefined;
      const eDate = filters.endDate
        ? dayjs(filters.endDate).endOf("day").toDate()
        : undefined;
      // Server tự giới hạn theo chi nhánh của người dùng
      const exportData = await getExportCustomerData(sDate, eDate, filters.branch);
      if (!exportData || exportData.length === 0) {
        msg.info("Không có dữ liệu để xuất");
        return;
      }
      await handleExportFullCustomerExcel(exportData, ctx?.role);
      msg.success(`Đã xuất ${exportData.length} khách hàng`);
    } catch (error) {
      console.error(error);
      msg.error("Lỗi xuất file");
    } finally {
      setExportLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await deleteCustomerAction(id);
    if (res.success) {
      msg.success("Đã xóa khách hàng");
      setSelectedLead(null);
      loadData();
    } else {
      msg.error(res.error || "Không thể xóa");
    }
  };

  const resetFilters = () => {
    setTempSearch("");
    setFilters((p) => ({
      ...p,
      page: 1,
      search: "",
      status: "ALL",
      type: "ALL",
      branch: "ALL",
      startDate: undefined,
      endDate: undefined,
    }));
  };

  const hasFilter =
    !!filters.search ||
    filters.status !== "ALL" ||
    filters.type !== "ALL" ||
    filters.branch !== "ALL" ||
    !!filters.startDate;

  // ---- Bảng ----
  const columns: ColumnsType<any> = [
    {
      title: "Khách hàng",
      key: "customer",
      width: 230,
      fixed: "left",
      render: (_, r) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-gray-900">{r.fullName}</span>
            <UrgencyBadge type={r.urgencyLevel} />
          </div>
          <a
            href={`tel:${r.phone}`}
            onClick={(e) => e.stopPropagation()}
            className="text-xs text-blue-700! hover:underline w-fit"
          >
            <PhoneOutlined className="mr-1" />
            {r.phone}
          </a>
        </div>
      ),
    },
    {
      title: "Nhu cầu & xe",
      key: "demand",
      width: 280,
      render: (_, r) => (
        <div className="flex flex-col gap-1">
          {typeTag(r.type)}
          <div className="text-[13px] text-gray-800">
            <CarOutlined className="text-gray-400 mr-1" />
            {r.carModel?.name || (
              <span className="text-gray-400 italic">Chưa chọn mẫu xe</span>
            )}
            {r.carYear && <span className="text-gray-500"> · {r.carYear}</span>}
            {r.licensePlate && (
              <span className="ml-1.5 inline-block rounded border border-gray-300 bg-gray-50 px-1.5 text-[11px] font-mono font-semibold text-gray-700">
                {r.licensePlate}
              </span>
            )}
          </div>
          {r.tradeInModel?.name && (
            <div className="text-xs text-gray-600">
              <ArrowRightOutlined className="text-red-400 mr-1" />
              Đổi sang <b className="font-medium">{r.tradeInModel.name}</b>
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      width: 160,
      render: (s: string) => statusTag(s),
    },
    {
      title: "Phụ trách",
      key: "assignee",
      width: 180,
      render: (_, r) =>
        r.assignedTo ? (
          <div className="text-[13px]">
            <UserOutlined className="text-gray-400 mr-1" />
            <span className="font-medium text-gray-700">
              {r.assignedTo.fullName}
            </span>
          </div>
        ) : (
          <span className="text-xs italic text-amber-600">Chưa phân bổ</span>
        ),
    },
    ...(isGlobal
      ? [
          {
            title: "Chi nhánh",
            key: "branch",
            width: 170,
            render: (_: any, r: any) => (
              <span className="text-xs text-gray-600">
                <EnvironmentOutlined className="text-red-400 mr-1" />
                {r.branch?.name || "Chưa gán"}
              </span>
            ),
          },
        ]
      : []),
    {
      title: "Ngày tạo",
      dataIndex: "createdAt",
      width: 110,
      render: (d: any) => (
        <Tooltip title={dayjs(d).format("HH:mm - DD/MM/YYYY")}>
          <div className="text-xs leading-5">
            <div className="text-gray-700">{dayjs(d).format("DD/MM/YYYY")}</div>
            <div className="text-gray-400">{dayjs(d).fromNow()}</div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: "",
      key: "action",
      width: 56,
      fixed: "right",
      render: (_, r) =>
        canDelete(r) ? (
          <Popconfirm
            title="Xóa khách hàng này?"
            description={
              <div className="max-w-60">
                <b>{r.fullName}</b> cùng công việc và lịch sử chăm sóc sẽ bị xóa
                vĩnh viễn.
              </div>
            }
            onConfirm={(e) => {
              e?.stopPropagation();
              return handleDelete(r.id);
            }}
            onPopupClick={(e) => e.stopPropagation()}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Xóa">
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                onClick={(e) => e.stopPropagation()}
              />
            </Tooltip>
          </Popconfirm>
        ) : null,
    },
  ];

  // ---- Danh sách mobile ----
  const renderMobileList = () => {
    if (loading && data.length === 0)
      return (
        <div className="p-10 text-center">
          <Spin />
        </div>
      );
    if (data.length === 0)
      return (
        <Card className="rounded-xl">
          <Empty description="Không tìm thấy khách hàng" />
        </Card>
      );

    return (
      <div className="space-y-2.5">
        {data.map((r) => (
          <div
            key={r.id}
            onClick={() => setSelectedLead(r)}
            className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm active:bg-gray-50"
          >
            <div className="flex justify-between items-start gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-gray-900 truncate">
                  {r.fullName}
                </div>
                <div className="text-sm text-blue-700 font-medium">{r.phone}</div>
              </div>
              {statusTag(r.status)}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-600">
              {typeTag(r.type)}
              <span>
                <CarOutlined className="mr-1" />
                {r.carModel?.name || "Chưa chọn mẫu"}
              </span>
            </div>
            <div className="flex justify-between mt-3 pt-3 border-t border-dashed border-gray-200 text-[11px] text-gray-400">
              <span>
                {r.assignedTo?.fullName ? (
                  <>
                    <UserOutlined className="mr-1" />
                    {r.assignedTo.fullName}
                  </>
                ) : (
                  <span className="text-amber-600">Chưa phân bổ</span>
                )}
              </span>
              <span>{dayjs(r.createdAt).format("DD/MM/YYYY")}</span>
            </div>
          </div>
        ))}
        {total > filters.page * filters.limit && (
          <div className="flex justify-center gap-2 pt-2">
            <Button
              disabled={filters.page === 1}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            >
              Trang trước
            </Button>
            <Button
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            >
              Trang sau
            </Button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      {msgCtx}

      {/* Tiêu đề */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900 m-0 flex items-center gap-2">
            <DatabaseOutlined className="text-blue-700" /> Danh sách khách hàng
          </h1>
          <p className="text-sm text-gray-500 mt-1 mb-0 flex items-center gap-1.5">
            {ctx ? (
              isGlobal ? (
                <>Toàn hệ thống · {total.toLocaleString("vi-VN")} khách hàng</>
              ) : (
                <>
                  <LockOutlined className="text-gray-400" />
                  Chi nhánh <b className="text-gray-700">{ctx.branchName || "của bạn"}</b>
                  · {total.toLocaleString("vi-VN")} khách hàng
                </>
              )
            ) : (
              "Đang tải..."
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Badge count={overdueCount} overflowCount={999}>
            <Button
              danger
              icon={<AlertOutlined />}
              onClick={() => setIsOverdueModalOpen(true)}
            >
              Quá hạn
            </Button>
          </Badge>
          <Button
            icon={<FileExcelOutlined />}
            loading={exportLoading}
            onClick={onExportExcel}
            className="text-emerald-700! border-emerald-300!"
          >
            Xuất Excel
          </Button>
          <Tooltip title="Làm mới">
            <Button icon={<ReloadOutlined spin={loading} />} onClick={loadData} />
          </Tooltip>
        </div>
      </div>

      {/* Lọc nhanh theo trạng thái */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {STATUS_CHIPS.filter(
          (k) => k === "ALL" || (statusCounts[k] ?? 0) > 0 || filters.status === k,
        ).map((k) => {
          const active = filters.status === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setFilter({ status: k })}
              className={`shrink-0 inline-flex items-center gap-2 rounded-full border px-3.5 h-9 text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-700 border-blue-700 text-white"
                  : "bg-white border-gray-200 text-gray-700 hover:border-blue-300"
              }`}
            >
              {k === "ALL" ? "Tất cả" : getLeadStatusHelper(k).label}
              <span
                className={`min-w-6 rounded-full px-1.5 text-xs leading-5 ${
                  active ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                }`}
              >
                {(statusCounts[k] ?? 0).toLocaleString("vi-VN")}
              </span>
            </button>
          );
        })}
      </div>

      <Card className="shadow-sm rounded-xl" styles={{ body: { padding: 0 } }}>
        {/* Bộ lọc */}
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-gray-100">
          <Input.Search
            placeholder="Tên, SĐT, biển số, dòng xe..."
            allowClear
            value={tempSearch}
            onChange={(e) => {
              setTempSearch(e.target.value);
              if (!e.target.value && filters.search) setFilter({ search: "" });
            }}
            onSearch={(v) => setFilter({ search: v.trim() })}
            enterButton={<SearchOutlined />}
            className="w-full! md:w-72!"
          />
          {isGlobal ? (
            <Select
              value={filters.branch}
              onChange={(v) => setFilter({ branch: v })}
              options={[
                { value: "ALL", label: "Tất cả chi nhánh" },
                ...branches.map((b) => ({ value: b.id, label: b.name })),
              ]}
              className="w-full! sm:w-56!"
              showSearch
              optionFilterProp="label"
            />
          ) : null}
          <Select
            value={filters.type}
            onChange={(v) => setFilter({ type: v })}
            options={TYPE_FILTERS}
            className="w-full! sm:w-52!"
          />
          <DatePicker.RangePicker
            format="DD/MM/YYYY"
            placeholder={["Từ ngày", "Đến ngày"]}
            value={
              filters.startDate && filters.endDate
                ? [dayjs(filters.startDate), dayjs(filters.endDate)]
                : null
            }
            onChange={(dates) =>
              setFilter({
                startDate: dates?.[0]?.format("YYYY-MM-DD"),
                endDate: dates?.[1]?.format("YYYY-MM-DD"),
              })
            }
            className="w-full! sm:w-64!"
          />
          {hasFilter && (
            <Button type="link" onClick={resetFilters} className="px-1!">
              Xóa bộ lọc
            </Button>
          )}
        </div>

        {/* Bảng (desktop) */}
        <div className="hidden md:block">
          <Table
            columns={columns}
            dataSource={data}
            rowKey="id"
            loading={loading}
            size="middle"
            scroll={{ x: isGlobal ? 1190 : 1020 }}
            rowClassName="cursor-pointer"
            onRow={(record) => ({ onClick: () => setSelectedLead(record) })}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Không có khách hàng phù hợp"
                />
              ),
            }}
            pagination={{
              total,
              current: filters.page,
              pageSize: filters.limit,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              showTotal: (t, range) => `${range[0]}–${range[1]} / ${t}`,
              onChange: (page, limit) => setFilters({ ...filters, page, limit }),
              className: "px-4!",
            }}
          />
        </div>

        {/* Danh sách (mobile) */}
        <div className="md:hidden p-3 bg-[#F5F7FA]">{renderMobileList()}</div>
      </Card>

      <LeadDetailModal
        open={!!selectedLead}
        lead={selectedLead}
        onCancel={() => setSelectedLead(null)}
        onDelete={
          selectedLead && canDelete(selectedLead) ? handleDelete : undefined
        }
      />

      <LeadsOverdueModal
        open={isOverdueModalOpen}
        onClose={() => setIsOverdueModalOpen(false)}
        onViewDetail={(lead: any) => setSelectedLead(lead)}
        isGlobal={isGlobal}
        branches={branches}
        branchName={ctx?.branchName}
        defaultBranch={filters.branch}
      />
    </div>
  );
}
