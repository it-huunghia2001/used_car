/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Table, Tag, Button, Card, Tooltip, Empty, message, Input } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  FileSearchOutlined,
  StopOutlined,
  CarOutlined,
  ClockCircleOutlined,
  ShoppingCartOutlined,
  ReloadOutlined,
  RightOutlined,
  PhoneOutlined,
  EnvironmentOutlined,
  SearchOutlined,
  WarningOutlined,
} from "@ant-design/icons";

import {
  getPendingApprovalsAction,
  approveCarPurchase,
  approveLoseRequestAction,
  approveDealAction,
} from "@/actions/task-actions";
import { getCarModelsAction } from "@/actions/car-actions";
import { getCustomerHistoryAction } from "@/actions/lead-actions";

import ModalApprovalDetail from "@/components/approval-customer/ApprovalDetailModal";
import ModalApproveLose from "@/components/assigned-tasks/ModalApproveLose";
import ModalApprovalSalesDetail from "@/components/approval-customer/ModalApprovalSalesDetail";
import dayjs from "@/lib/dayjs";

type Kind = "PURCHASE" | "SALE" | "LOSE";

const KIND_CONFIG: Record<
  Kind,
  { label: string; color: string; icon: React.ReactNode; hint: string }
> = {
  PURCHASE: {
    label: "Duyệt thu mua",
    color: "green",
    icon: <CarOutlined />,
    hint: "Nhập kho xe mua từ khách",
  },
  SALE: {
    label: "Duyệt bán xe",
    color: "cyan",
    icon: <ShoppingCartOutlined />,
    hint: "Chốt bán xe trong kho",
  },
  LOSE: {
    label: "Dừng hồ sơ",
    color: "volcano",
    icon: <StopOutlined />,
    hint: "Đóng hồ sơ / thất bại",
  },
};

const kindOf = (r: any): Kind =>
  r.status === "PENDING_LOSE_APPROVAL"
    ? "LOSE"
    : r.customer?.type === "BUY"
      ? "SALE"
      : "PURCHASE";

// Bóc thông tin từ ghi chú yêu cầu: "[...] HĐ: X. Xe: Y. Giá: Z đ."
function parseRequestNote(note: string = "") {
  const contractNo = note.match(/HĐ:\s*(.+?)\.\s*Xe:/)?.[1]?.trim();
  const car = note.match(/Xe:\s*([^.]+)\./)?.[1]?.trim();
  const price = note.match(/Giá:\s*([\d.,]+)\s*đ/)?.[1];
  const loseTarget = note.match(/ĐÍCH:\s*([A-Z_]+)/)?.[1];
  const loseReason = note.replace(/^\[[^\]]*\]:?\s*/, "");
  return { contractNo, car, price, loseTarget, loseReason };
}

const LOSE_TARGET_LABEL: Record<string, string> = {
  LOSE: "Thất bại",
  FROZEN: "Đóng băng",
  CANCELLED: "Hủy",
};

function waitingInfo(createdAt: any) {
  const hours = dayjs().diff(dayjs(createdAt), "hour");
  return {
    text: dayjs(createdAt).fromNow(),
    level: hours >= 24 ? "late" : hours >= 4 ? "warn" : "ok",
  } as const;
}

export default function ApprovalsPage() {
  const [messageApi, contextHolder] = message.useMessage();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState<any[]>([]);
  const [carModels, setCarModels] = useState<any[]>([]);
  const [kindFilter, setKindFilter] = useState<Kind | "ALL">("ALL");
  const [search, setSearch] = useState("");

  const [openKind, setOpenKind] = useState<Kind | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<any>(null);
  const [customerHistory, setCustomerHistory] = useState<any>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [resApprovals, resModels] = await Promise.all([
        getPendingApprovalsAction(),
        getCarModelsAction(),
      ]);
      setData((resApprovals as any) || []);
      setCarModels(resModels || []);
    } catch {
      messageApi.error("Lỗi tải dữ liệu phê duyệt");
    } finally {
      setLoading(false);
    }
  }, [messageApi]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const closeModal = () => {
    setOpenKind(null);
    setSelectedActivity(null);
    setCustomerHistory(null);
  };

  const openApproval = async (record: any) => {
    setOpeningId(record.id);
    try {
      const historyRes = await getCustomerHistoryAction(record.customer.id);
      setCustomerHistory(historyRes);
    } catch {
      // Lịch sử chỉ để tham khảo: vẫn cho mở hồ sơ
      setCustomerHistory(null);
      messageApi.warning("Không tải được lịch sử chăm sóc");
    } finally {
      setOpeningId(null);
    }
    setSelectedActivity(record);
    setOpenKind(kindOf(record));
  };

  /**
   * Chạy một thao tác duyệt, luôn trả lời rõ ràng:
   * - thành công: báo, đóng cửa sổ, tải lại
   * - thất bại: báo lỗi cụ thể, GIỮ cửa sổ để sửa (vd. đổi số hợp đồng)
   */
  const runDecision = async (
    action: () => Promise<any>,
    successText: string,
  ) => {
    setSubmitting(true);
    try {
      const res = await action();
      if (res?.success) {
        messageApi.success(successText);
        closeModal();
        loadData();
      } else {
        messageApi.error({
          content: res?.error || "Không thể xử lý yêu cầu",
          duration: 6,
        });
      }
    } catch (error: any) {
      console.error(error);
      messageApi.error({
        content:
          "Mất kết nối hoặc máy chủ không phản hồi. Vui lòng tải lại trang và kiểm tra trạng thái hồ sơ.",
        duration: 8,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveSales = (d: any) =>
    runDecision(
      () =>
        approveDealAction(
          selectedActivity.id,
          d.isReject ? "REJECT" : "APPROVE",
          d.adminNote,
          d.contractNo,
        ),
      d.isReject ? "Đã từ chối yêu cầu bán" : "Đã duyệt bán xe, hợp đồng đã được tạo",
    );

  const handleApprovePurchase = (d: any) =>
    runDecision(
      () =>
        approveCarPurchase(
          selectedActivity.id,
          d.isReject ? "REJECT" : "APPROVE",
          d.adminNote,
          d,
        ),
      d.isReject ? "Đã từ chối yêu cầu thu mua" : "Đã duyệt, xe đã nhập kho",
    );

  const handleLoseDecision = (
    id: string,
    decision: "APPROVE" | "REJECT",
    target?: string,
    note?: string,
  ) =>
    runDecision(
      () => approveLoseRequestAction(id, decision, target, note),
      decision === "APPROVE" ? "Đã duyệt dừng hồ sơ" : "Đã từ chối, hồ sơ tiếp tục xử lý",
    );

  // ---- Lọc ----
  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: data.length, PURCHASE: 0, SALE: 0, LOSE: 0 };
    data.forEach((r) => c[kindOf(r)]++);
    return c;
  }, [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((r) => {
      if (kindFilter !== "ALL" && kindOf(r) !== kindFilter) return false;
      if (!q) return true;
      return [r.customer?.fullName, r.customer?.phone, r.user?.fullName, r.note]
        .filter(Boolean)
        .some((v: string) => v.toLowerCase().includes(q));
    });
  }, [data, kindFilter, search]);

  const lateCount = data.filter((r) => waitingInfo(r.createdAt).level === "late").length;

  // ---- Hiển thị ----
  const kindTag = (r: any) => {
    const k = KIND_CONFIG[kindOf(r)];
    return (
      <Tag color={k.color} icon={k.icon} className="m-0! font-semibold">
        {k.label}
      </Tag>
    );
  };

  const detailCell = (r: any) => {
    const kind = kindOf(r);
    const info = parseRequestNote(r.note);
    const leadCar = r.customer?.leadCar;
    const carName =
      leadCar?.modelName || r.customer?.carModel?.name || info.car || "—";
    const price = leadCar?.finalPrice
      ? Number(leadCar.finalPrice).toLocaleString("vi-VN")
      : info.price;

    if (kind === "LOSE") {
      return (
        <div className="flex flex-col gap-1 text-xs">
          {info.loseTarget && (
            <div>
              Đề xuất chuyển:{" "}
              <b className="text-gray-800">
                {LOSE_TARGET_LABEL[info.loseTarget] || info.loseTarget}
              </b>
            </div>
          )}
          {r.reason?.content && (
            <div className="text-gray-600">Lý do: {r.reason.content}</div>
          )}
          <Tooltip title={r.note}>
            <div className="text-gray-500 italic line-clamp-2 max-w-[340px]">
              {info.loseReason}
            </div>
          </Tooltip>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-1 text-[13px]">
        <div className="text-gray-800">
          <CarOutlined className="text-gray-400 mr-1" />
          <span className="font-medium">{carName}</span>
          {kind === "SALE" && info.car && info.car !== carName && (
            <span className="ml-1.5 text-xs text-gray-500">({info.car})</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {price && (
            <span>
              Giá chốt:{" "}
              <b className="text-emerald-700">{price} đ</b>
            </span>
          )}
          {info.contractNo && (
            <span>
              HĐ tạm:{" "}
              <span className="font-mono font-semibold text-gray-700">
                {info.contractNo}
              </span>
            </span>
          )}
        </div>
      </div>
    );
  };

  const waitingCell = (r: any) => {
    const w = waitingInfo(r.createdAt);
    return (
      <Tooltip title={dayjs(r.createdAt).format("HH:mm - DD/MM/YYYY")}>
        <span
          className={`inline-flex items-center gap-1 text-xs font-medium ${
            w.level === "late"
              ? "text-red-600"
              : w.level === "warn"
                ? "text-amber-600"
                : "text-gray-500"
          }`}
        >
          <ClockCircleOutlined />
          {w.text}
        </span>
      </Tooltip>
    );
  };

  const columns: ColumnsType<any> = [
    {
      title: "Loại yêu cầu",
      key: "kind",
      width: 150,
      render: (_, r) => kindTag(r),
    },
    {
      title: "Khách hàng",
      key: "customer",
      width: 200,
      render: (_, r) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold text-gray-900">
            {r.customer?.fullName}
          </span>
          {r.customer?.phone && (
            <span className="text-xs text-gray-500">
              <PhoneOutlined className="mr-1" />
              {r.customer.phone}
            </span>
          )}
        </div>
      ),
    },
    {
      title: "Nội dung đề xuất",
      key: "detail",
      render: (_, r) => detailCell(r),
    },
    {
      title: "Nhân viên đề xuất",
      key: "staff",
      width: 190,
      render: (_, r) => (
        <div className="text-xs leading-5">
          <div className="font-medium text-gray-800 text-[13px]">
            {r.user?.fullName}
          </div>
          {r.user?.branch?.name && (
            <div className="text-gray-400">
              <EnvironmentOutlined className="mr-1" />
              {r.user.branch.name}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Đã chờ",
      key: "waiting",
      width: 120,
      render: (_, r) => waitingCell(r),
    },
    {
      title: "",
      key: "action",
      width: 110,
      align: "right",
      render: (_, r) => (
        <Button
          type="primary"
          loading={openingId === r.id}
          onClick={(e) => {
            e.stopPropagation();
            openApproval(r);
          }}
        >
          Xử lý
        </Button>
      ),
    },
  ];

  const filterChips: (Kind | "ALL")[] = ["ALL", "PURCHASE", "SALE", "LOSE"];

  return (
    <div className="p-4 md:p-6 space-y-4">
      {contextHolder}

      {/* Tiêu đề */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900 m-0 flex items-center gap-2">
            <FileSearchOutlined className="text-blue-700" /> Duyệt yêu cầu
          </h1>
          <p className="text-sm text-gray-500 mt-1 mb-0">
            {data.length > 0 ? (
              <>
                <b className="text-gray-800">{data.length}</b> yêu cầu đang chờ
                {lateCount > 0 && (
                  <span className="text-red-600">
                    {" "}
                    · <WarningOutlined /> {lateCount} yêu cầu chờ quá 24 giờ
                  </span>
                )}
              </>
            ) : loading ? (
              "Đang tải..."
            ) : (
              "Không có yêu cầu nào đang chờ"
            )}
          </p>
        </div>
        <Button icon={<ReloadOutlined spin={loading} />} onClick={loadData}>
          Làm mới
        </Button>
      </div>

      {/* Bộ lọc loại yêu cầu */}
      <div className="flex flex-wrap items-center gap-2">
        {filterChips.map((k) => {
          const active = kindFilter === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 h-9 text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-700 border-blue-700 text-white"
                  : "bg-white border-gray-200 text-gray-700 hover:border-blue-300"
              }`}
            >
              {k === "ALL" ? "Tất cả" : KIND_CONFIG[k].label}
              <span
                className={`min-w-6 rounded-full px-1.5 text-xs leading-5 ${
                  active ? "bg-white/20" : "bg-gray-100 text-gray-600"
                }`}
              >
                {counts[k]}
              </span>
            </button>
          );
        })}
        <Input
          allowClear
          prefix={<SearchOutlined className="text-gray-400" />}
          placeholder="Tìm khách, SĐT, nhân viên..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full! sm:w-64! sm:ml-auto"
        />
      </div>

      {/* Desktop */}
      <Card
        className="hidden md:block shadow-sm rounded-xl"
        styles={{ body: { padding: 0 } }}
      >
        <Table
          dataSource={filtered}
          rowKey="id"
          loading={loading}
          columns={columns}
          size="middle"
          scroll={{ x: 1100 }}
          rowClassName="cursor-pointer"
          onRow={(r) => ({ onClick: () => openApproval(r) })}
          pagination={
            filtered.length > 20
              ? { pageSize: 20, className: "px-4!" }
              : false
          }
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Tất cả yêu cầu đã được xử lý"
              />
            ),
          }}
        />
      </Card>

      {/* Mobile */}
      <div className="md:hidden space-y-2.5">
        {!loading && filtered.length === 0 && (
          <Card className="rounded-xl">
            <Empty description="Tất cả yêu cầu đã được xử lý" />
          </Card>
        )}
        {filtered.map((r) => (
          <div
            key={r.id}
            onClick={() => openApproval(r)}
            className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm active:bg-gray-50"
          >
            <div className="flex justify-between items-center mb-2">
              {kindTag(r)}
              {waitingCell(r)}
            </div>
            <div className="font-semibold text-gray-900">
              {r.customer?.fullName}
            </div>
            <div className="text-xs text-gray-500 mb-2">
              Đề xuất bởi {r.user?.fullName}
              {r.user?.branch?.name ? ` · ${r.user.branch.name}` : ""}
            </div>
            <div className="rounded-lg bg-gray-50 p-2.5">{detailCell(r)}</div>
            <div className="flex justify-end mt-2 text-xs text-blue-700 font-medium">
              {openingId === r.id ? "Đang mở..." : "Xử lý"}{" "}
              <RightOutlined className="ml-1 text-[10px]" />
            </div>
          </div>
        ))}
      </div>

      {/* --- Cửa sổ phê duyệt --- */}
      {openKind === "PURCHASE" && (
        <ModalApprovalDetail
          isOpen
          onClose={closeModal}
          selectedActivity={selectedActivity}
          carModels={carModels}
          loading={submitting}
          onApprove={handleApprovePurchase}
          onReject={(reason) =>
            handleApprovePurchase({ adminNote: reason, isReject: true })
          }
        />
      )}

      {openKind === "SALE" && (
        <ModalApprovalSalesDetail
          isOpen
          onClose={closeModal}
          selectedActivity={selectedActivity}
          loading={submitting}
          onApprove={handleApproveSales}
          onReject={(reason) =>
            handleApproveSales({ adminNote: reason, isReject: true })
          }
        />
      )}

      {openKind === "LOSE" && (
        <ModalApproveLose
          isOpen
          onClose={closeModal}
          selectedActivity={selectedActivity}
          loading={submitting}
          onConfirm={handleLoseDecision}
          history={customerHistory?.data || []}
        />
      )}
    </div>
  );
}
