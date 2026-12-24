/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import {
  Table,
  Tag,
  Select,
  Card,
  message,
  Input,
  Button,
  Tooltip,
  Typography,
  Modal,
  Descriptions,
  Empty,
  Timeline,
  Badge,
  Tabs,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  UserOutlined,
  CarOutlined,
  PhoneOutlined,
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  HistoryOutlined,
  ArrowRightOutlined,
  EnvironmentOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import {
  getCustomersAction,
  assignCustomerAction,
} from "@/actions/customer-actions";
import { getEligibleStaffAction } from "@/actions/user-actions";
import dayjs from "@/lib/dayjs";
import type { TransferTicketData } from "@/lib/branch-transfer";
import TransferTicket from "@/components/transfer/TransferTicket";
import ModalAssignTransferred from "@/components/transfer/ModalAssignTransferred";

const { Text } = Typography;

// ================== Kiểu dữ liệu ==================
interface UserData {
  id: string;
  fullName: string | null;
  role: string;
  branchId: string | null;
}

interface CustomerData {
  id: string;
  fullName: string;
  phone: string;
  type: string;
  status: string;
  source?: string;
  createdAt: any;
  assignedAt?: any;
  province?: string | null;
  licensePlate?: string | null;
  carModel?: { name: string } | null;
  tradeInModel?: { name: string } | null;
  carYear?: string | null;
  note?: string | null;
  budget?: string | null;
  expectedPrice?: string | null;
  assignedToId: string | null;
  transferIn?: (TransferTicketData & { toBranchId: string }) | null;
  transferOut?: TransferTicketData | null;
  referrer: {
    fullName: string | null;
    username: string;
    branch?: { name: string } | null;
  };
  branch?: { name: string } | null;
  assignedTo: { id: string; fullName: string | null } | null;
  activities?: {
    id: string;
    status: string;
    note: string | null;
    createdAt: any;
    user: { fullName: string | null } | null;
    reason?: { content: string } | null;
  }[];
}

/** Khách nhận từ chi nhánh khác, chưa phân công: người giới thiệu chỉ là giá trị tạm */
const isPendingIncoming = (c: CustomerData) =>
  c.transferIn?.kind === "TRANSFER" &&
  !c.assignedToId &&
  c.status !== "TRANSFERRED";

// ================== Cấu hình hiển thị ==================
const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  SELL: { label: "Bán xe", color: "orange" },
  SELL_TRADE_NEW: { label: "Bán cũ đổi mới", color: "red" },
  SELL_TRADE_USED: { label: "Bán cũ đổi cũ", color: "volcano" },
  BUY: { label: "Mua xe", color: "green" },
  VALUATION: { label: "Định giá", color: "blue" },
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  NEW: { label: "Mới", color: "magenta" },
  ASSIGNED: { label: "Đã giao", color: "blue" },
  FOLLOW_UP: { label: "Đang theo dõi", color: "cyan" },
  CONTACTED: { label: "Đã liên hệ", color: "geekblue" },
  INSPECTING: { label: "Đang giám định", color: "purple" },
  PENDING_VIEW: { label: "Chờ xem xe", color: "gold" },
  PENDING_DEAL_APPROVAL: { label: "Chờ duyệt giao dịch", color: "orange" },
  PENDING_LOSE_APPROVAL: { label: "Chờ duyệt thất bại", color: "orange" },
  REJECTED_APPROVAL: { label: "Bị từ chối duyệt", color: "volcano" },
  DEAL_DONE: { label: "Thành công", color: "success" },
  LOSE: { label: "Thất bại", color: "error" },
  CANCELLED: { label: "Đã hủy", color: "default" },
  FROZEN: { label: "Đóng băng", color: "default" },
  TRANSFERRED: { label: "Đã chuyển giao", color: "purple" },
};

// Thứ tự các bộ lọc nhanh theo trạng thái
const QUICK_FILTERS = [
  "ALL",
  "UNASSIGNED",
  "NEW",
  "ASSIGNED",
  "FOLLOW_UP",
  "CONTACTED",
  "INSPECTING",
  "PENDING_VIEW",
  "PENDING_DEAL_APPROVAL",
  "PENDING_LOSE_APPROVAL",
  "DEAL_DONE",
  "LOSE",
  "FROZEN",
  "TRANSFERRED",
  "CANCELLED",
];

const quickFilterLabel = (key: string) =>
  key === "ALL"
    ? "Tất cả"
    : key === "UNASSIGNED"
      ? "Chưa phân bổ"
      : STATUS_CONFIG[key]?.label || key;

// Giá lưu dạng chuỗi: nếu là số thì định dạng tiền tệ
function formatMoney(value?: string | null) {
  if (!value) return null;
  const raw = String(value).trim();
  // Giá nhập dạng chữ ("1 tỷ", "350tr"...) hoặc số quá nhỏ: giữ nguyên
  if (/[^\d.,\s]/.test(raw)) return raw;
  const n = Number(raw.replace(/[^\d]/g, ""));
  if (!n || Number.isNaN(n) || n < 1000) return raw;
  if (n >= 1_000_000_000)
    return `${(n / 1_000_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ`;
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 0 })} triệu`;
  return `${n.toLocaleString("vi-VN")} đ`;
}

// ================== Nhu cầu khách hàng ==================
function DemandCell({ c }: { c: CustomerData }) {
  const type = TYPE_CONFIG[c.type] || { label: c.type, color: "default" };
  const isTrade = c.type === "SELL_TRADE_NEW" || c.type === "SELL_TRADE_USED";
  const isBuy = c.type === "BUY";
  const price = formatMoney(isBuy ? c.budget : c.expectedPrice);

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <Tag color={type.color} className="m-0! w-fit font-semibold">
        {type.label}
      </Tag>

      <div className="text-[13px] text-gray-800 leading-snug">
        <CarOutlined className="text-gray-400 mr-1" />
        <span className="font-medium">
          {c.carModel?.name || (
            <span className="text-gray-400 italic">Chưa chọn mẫu xe</span>
          )}
        </span>
        {c.carYear && <span className="text-gray-500"> · {c.carYear}</span>}
        {c.licensePlate && (
          <span className="ml-1.5 inline-block rounded border border-gray-300 bg-gray-50 px-1.5 text-[11px] font-mono font-semibold text-gray-700">
            {c.licensePlate}
          </span>
        )}
      </div>

      {isTrade && c.tradeInModel?.name && (
        <div className="text-xs text-gray-600">
          <ArrowRightOutlined className="text-red-400 mr-1" />
          Muốn đổi sang{" "}
          <span className="font-medium text-gray-800">
            {c.tradeInModel.name}
          </span>
        </div>
      )}

      {price && (
        <div className="text-xs text-gray-600">
          {isBuy ? "Ngân sách" : "Giá mong muốn"}:{" "}
          <span className="font-semibold text-emerald-700">{price}</span>
        </div>
      )}

      {c.note && (
        <Tooltip title={c.note}>
          <div className="text-xs text-gray-500 italic line-clamp-1 max-w-[260px]">
            “{c.note}”
          </div>
        </Tooltip>
      )}
    </div>
  );
}

// ================== Trang ==================
export default function CustomerManagementPage() {
  const [msg, msgCtx] = message.useMessage();
  const [modal, modalCtx] = Modal.useModal();

  const [data, setData] = useState<CustomerData[]>([]);
  const [staffs, setStaffs] = useState<UserData[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const [params, setParams] = useState({
    page: 1,
    pageSize: 10,
    searchText: "",
    carModelName: "",
    type: "",
    status: "ALL",
  });

  const [selectedCustomer, setSelectedCustomer] = useState<CustomerData | null>(
    null,
  );

  // Khách nhận từ chi nhánh khác đang chờ phân công lần đầu
  const [incoming, setIncoming] = useState<{
    customer: CustomerData;
    staffId: string;
  } | null>(null);

  const loadData = useCallback(async (p: typeof params) => {
    setLoading(true);
    try {
      const res = await getCustomersAction({
        ...p,
        status: p.status === "ALL" ? undefined : p.status,
        type: p.type || undefined,
      });
      setData(res.data as any);
      setTotal(res.pagination.total);
      setStatusCounts((res as any).statusCounts || {});
    } catch {
      msg.error("Lỗi tải dữ liệu");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Danh sách nhân viên chỉ cần tải một lần
  useEffect(() => {
    getEligibleStaffAction()
      .then((users) => setStaffs((users as any) || []))
      .catch(() => msg.error("Không tải được danh sách nhân viên"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadData(params);
    // Chỉ tự tải lại khi đổi trang / bộ lọc chọn nhanh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.page, params.pageSize, params.status, params.type]);

  const runSearch = () => {
    const next = { ...params, page: 1 };
    setParams(next);
    loadData(next);
  };

  const doAssign = async (record: CustomerData, staffId: string) => {
    setAssigningId(record.id);
    try {
      const res: any = await assignCustomerAction(record.id, staffId);
      if (res?.success === false) {
        msg.error(res.error || "Lỗi phân bổ");
        return;
      }
      const staff = staffs.find((s) => s.id === staffId);
      msg.success(`Đã giao ${record.fullName} cho ${staff?.fullName || "nhân viên"}`);
      await loadData(params);
    } catch {
      msg.error("Lỗi phân bổ");
    } finally {
      setAssigningId(null);
    }
  };

  const onAssign = (record: CustomerData, staffId: string) => {
    if (staffId === record.assignedToId) return;
    if (isPendingIncoming(record)) {
      setIncoming({ customer: record, staffId });
      return;
    }
    // Đổi người phụ trách sẽ hủy task đang chờ của người cũ -> cần xác nhận
    if (record.assignedToId) {
      const newStaff = staffs.find((s) => s.id === staffId);
      modal.confirm({
        title: "Chuyển nhân viên phụ trách?",
        content: (
          <div className="text-sm">
            Khách <b>{record.fullName}</b> đang do{" "}
            <b>{record.assignedTo?.fullName || "nhân viên khác"}</b> phụ trách.
            Chuyển sang <b>{newStaff?.fullName}</b> sẽ hủy các công việc đang
            chờ của người cũ.
          </div>
        ),
        okText: "Chuyển giao",
        cancelText: "Hủy",
        onOk: () => doAssign(record, staffId),
      });
      return;
    }
    doAssign(record, staffId);
  };

  const staffOptions = useMemo(
    () =>
      staffs.map((s) => ({
        value: s.id,
        label: s.fullName || "(Chưa có tên)",
        role: s.role,
        branchId: s.branchId,
      })),
    [staffs],
  );

  const columns: ColumnsType<CustomerData> = [
    {
      title: "Tiếp nhận",
      dataIndex: "createdAt",
      width: 110,
      render: (date: any) => (
        <Tooltip title={dayjs(date).format("HH:mm - DD/MM/YYYY")}>
          <div className="text-xs leading-5">
            <div className="font-medium text-gray-700">
              {dayjs(date).format("DD/MM/YYYY")}
            </div>
            <div className="text-gray-400">{dayjs(date).fromNow()}</div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: "Khách hàng",
      key: "customer",
      width: 210,
      render: (_, r) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold text-gray-900">{r.fullName}</span>
          {r.transferIn && (
            <Tooltip
              title={`Từ ${r.transferIn.fromBranchName} lúc ${dayjs(r.transferIn.transferredAt).format("HH:mm DD/MM/YYYY")}`}
            >
              <Tag color="purple" className="m-0! w-fit">
                {r.transferIn.kind === "RE_REFERRAL"
                  ? "Khách giới thiệu lại"
                  : "Khách chuyển giao"}
              </Tag>
            </Tooltip>
          )}
          <a
            href={`tel:${r.phone}`}
            onClick={(e) => e.stopPropagation()}
            className="text-xs text-blue-700! hover:underline w-fit"
          >
            <PhoneOutlined className="mr-1" />
            {r.phone}
          </a>
          {r.province && (
            <span className="text-xs text-gray-400">
              <EnvironmentOutlined className="mr-1" />
              {r.province}
            </span>
          )}
        </div>
      ),
    },
    {
      title: "Nhu cầu khách hàng",
      key: "demand",
      width: 300,
      render: (_, r) => <DemandCell c={r} />,
    },
    {
      title: "Người giới thiệu",
      key: "referrer",
      width: 170,
      render: (_, r) =>
        isPendingIncoming(r) ? (
          <span className="text-xs italic text-amber-600">Chờ chọn lại</span>
        ) : (
          <div className="text-xs leading-5">
            <div className="font-medium text-gray-700">
              {r.referrer?.fullName || r.referrer?.username || "—"}
            </div>
            <div className="text-gray-400">
              {r.referrer?.branch?.name || r.branch?.name || "Hệ thống"}
            </div>
          </div>
        ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      width: 140,
      render: (status: string) => {
        const cfg = STATUS_CONFIG[status] || { label: status, color: "default" };
        return (
          <Tag color={cfg.color} className="m-0! font-medium">
            {cfg.label}
          </Tag>
        );
      },
    },
    {
      title: "Nhân viên phụ trách",
      key: "assignee",
      width: 230,
      render: (_, r) => {
        // Nếu người đang phụ trách không còn trong danh sách được giao
        // (khác chi nhánh, đã nghỉ...) vẫn hiển thị tên thay vì ô trống / ID.
        const opts = isPendingIncoming(r)
          ? staffOptions.filter((o) => o.branchId === r.transferIn!.toBranchId)
          : r.assignedTo && !staffOptions.some((o) => o.value === r.assignedTo!.id)
            ? [
                {
                  value: r.assignedTo.id,
                  label: `${r.assignedTo.fullName || "Không rõ"} (ngoài danh sách)`,
                  role: "",
                  branchId: null,
                },
                ...staffOptions,
              ]
            : staffOptions;
        return (
          <div onClick={(e) => e.stopPropagation()}>
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn nhân viên..."
              className="w-full"
              status={r.assignedToId ? undefined : "warning"}
              value={r.assignedToId ?? undefined}
              loading={assigningId === r.id}
              disabled={assigningId === r.id || r.status === "TRANSFERRED"}
              options={opts}
              onChange={(val) => onAssign(r, val)}
              optionRender={(o) => (
                <div className="flex items-center justify-between gap-2">
                  <span>{o.label}</span>
                  {o.data.role && (
                    <span className="text-[11px] text-gray-400">
                      {o.data.role === "SALES_STAFF"
                        ? "Bán hàng"
                        : o.data.role === "PURCHASE_STAFF"
                          ? "Thu mua"
                          : o.data.role === "MANAGER"
                            ? "Quản lý"
                            : ""}
                    </span>
                  )}
                </div>
              )}
            />
            {r.assignedAt && (
              <div className="text-[11px] text-gray-400 mt-1 pl-1">
                Giao lúc {dayjs(r.assignedAt).format("HH:mm DD/MM")}
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const sel = selectedCustomer;

  return (
    <div className="p-4 md:p-6 space-y-4">
      {msgCtx}
      {modalCtx}

      {/* Tiêu đề */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900 m-0 flex items-center gap-2">
            <TeamOutlined className="text-blue-700" /> Phân bổ khách hàng
          </h1>
          <p className="text-sm text-gray-500 mt-1 mb-0">
            Tiếp nhận khách giới thiệu và giao cho nhân viên xử lý.
          </p>
        </div>
        <Button
          icon={<ReloadOutlined spin={loading} />}
          onClick={() => loadData(params)}
        >
          Làm mới
        </Button>
      </div>

      {/* Bộ lọc nhanh theo trạng thái (đếm trên toàn bộ dữ liệu) */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {QUICK_FILTERS.filter(
          (k) =>
            k === "ALL" ||
            k === "UNASSIGNED" ||
            (statusCounts[k] ?? 0) > 0 ||
            params.status === k,
        ).map((k) => {
          const active = params.status === k;
          const warn = k === "UNASSIGNED" && (statusCounts[k] ?? 0) > 0;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setParams({ ...params, status: k, page: 1 })}
              className={`shrink-0 inline-flex items-center gap-2 rounded-full border px-3.5 h-9 text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-700 border-blue-700 text-white"
                  : "bg-white border-gray-200 text-gray-700 hover:border-blue-300"
              }`}
            >
              {quickFilterLabel(k)}
              <span
                className={`min-w-6 rounded-full px-1.5 text-xs leading-5 ${
                  active
                    ? "bg-white/20 text-white"
                    : warn
                      ? "bg-amber-100 text-amber-800"
                      : "bg-gray-100 text-gray-600"
                }`}
              >
                {statusCounts[k] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <Card className="shadow-sm rounded-xl" styles={{ body: { padding: 0 } }}>
        {/* Thanh tìm kiếm */}
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-gray-100">
          <Input
            placeholder="Tên, SĐT, biển số..."
            prefix={<SearchOutlined className="text-gray-400" />}
            value={params.searchText}
            onChange={(e) => setParams({ ...params, searchText: e.target.value })}
            onPressEnter={runSearch}
            allowClear
            className="w-full! sm:w-64!"
          />
          <Input
            placeholder="Dòng xe (Vios...)"
            prefix={<CarOutlined className="text-gray-400" />}
            value={params.carModelName}
            onChange={(e) =>
              setParams({ ...params, carModelName: e.target.value })
            }
            onPressEnter={runSearch}
            allowClear
            className="w-full! sm:w-48!"
          />
          <Select
            placeholder="Nhu cầu"
            allowClear
            value={params.type || undefined}
            onChange={(v) => setParams({ ...params, type: v || "", page: 1 })}
            options={Object.entries(TYPE_CONFIG).map(([value, c]) => ({
              value,
              label: c.label,
            }))}
            className="w-full! sm:w-44!"
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={runSearch}>
            Tìm
          </Button>
          <span className="ml-auto text-sm text-gray-500">
            {total.toLocaleString("vi-VN")} khách hàng
          </span>
        </div>

        <Table
          dataSource={data}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1160 }}
          size="middle"
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Không có khách hàng phù hợp"
              />
            ),
          }}
          pagination={{
            current: params.page,
            pageSize: params.pageSize,
            total,
            showSizeChanger: true,
            showTotal: (t, range) => `${range[0]}–${range[1]} / ${t}`,
            onChange: (page, pageSize) =>
              setParams({ ...params, page, pageSize }),
            className: "px-4!",
          }}
          rowClassName={(r) =>
            `cursor-pointer ${r.assignedToId || r.status === "TRANSFERRED" ? "" : "bg-amber-50/40"}`
          }
          onRow={(record) => ({ onClick: () => setSelectedCustomer(record) })}
        />
      </Card>

      <ModalAssignTransferred
        customer={incoming?.customer ?? null}
        initialStaffId={incoming?.staffId}
        staffOptions={staffOptions.filter(
          (o) => o.branchId === incoming?.customer.transferIn?.toBranchId,
        )}
        onClose={() => setIncoming(null)}
        onDone={() => {
          setIncoming(null);
          loadData(params);
        }}
      />

      {/* MODAL CHI TIẾT */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <EyeOutlined className="text-blue-700" />
            <span>Chi tiết khách hàng</span>
          </div>
        }
        open={!!sel}
        onCancel={() => setSelectedCustomer(null)}
        footer={
          <Button onClick={() => setSelectedCustomer(null)}>Đóng</Button>
        }
        width={760}
        centered
        destroyOnHidden
      >
        {sel && (
          <Tabs
            defaultActiveKey="1"
            items={[
              {
                key: "1",
                label: (
                  <span>
                    <UserOutlined /> Thông tin chung
                  </span>
                ),
                children: (
                  <div className="space-y-4 py-1">
                    <TransferTicket
                      transferIn={sel.transferIn}
                      transferOut={sel.transferOut}
                    />
                    <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                      <Descriptions.Item label="Họ tên" span={2}>
                        <Text strong>{sel.fullName}</Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="Số điện thoại">
                        <Text copyable>{sel.phone}</Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="Thời gian gửi">
                        {dayjs(sel.createdAt).format("HH:mm - DD/MM/YYYY")}
                      </Descriptions.Item>
                      <Descriptions.Item label="Trạng thái">
                        <Tag color={STATUS_CONFIG[sel.status]?.color}>
                          {STATUS_CONFIG[sel.status]?.label || sel.status}
                        </Tag>
                      </Descriptions.Item>
                      <Descriptions.Item label="Khu vực">
                        {sel.province || "—"}
                      </Descriptions.Item>
                    </Descriptions>

                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                        Nhu cầu
                      </div>
                      <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                        <DemandCell c={{ ...sel, note: null }} />
                        {sel.note && (
                          <div className="mt-2 text-sm text-gray-700 whitespace-pre-wrap">
                            <span className="text-gray-500">Ghi chú: </span>
                            {sel.note}
                          </div>
                        )}
                      </div>
                    </div>

                    <Descriptions bordered column={1} size="small">
                      <Descriptions.Item label="Người giới thiệu">
                        {isPendingIncoming(sel) ? (
                          <Text type="warning" italic>
                            Chờ chọn lại khi phân công
                          </Text>
                        ) : (
                          <>
                            {sel.referrer?.fullName} ({sel.referrer?.username}) –{" "}
                            {sel.referrer?.branch?.name || "Hệ thống"}
                          </>
                        )}
                      </Descriptions.Item>
                      <Descriptions.Item label="Nhân viên xử lý">
                        {sel.assignedTo ? (
                          <span>
                            <UserOutlined className="text-blue-600 mr-1" />
                            <Text strong>{sel.assignedTo.fullName}</Text>
                            {sel.assignedAt && (
                              <span className="text-gray-400 text-xs ml-2">
                                (giao {dayjs(sel.assignedAt).format("HH:mm DD/MM/YYYY")})
                              </span>
                            )}
                          </span>
                        ) : (
                          <Text type="warning" italic>
                            Chưa giao nhân viên
                          </Text>
                        )}
                      </Descriptions.Item>
                    </Descriptions>
                  </div>
                ),
              },
              {
                key: "2",
                label: (
                  <span>
                    <HistoryOutlined /> Lịch sử chăm sóc
                    <Badge
                      count={sel.activities?.length || 0}
                      showZero
                      color="#52c41a"
                      size="small"
                      className="ml-2"
                    />
                  </span>
                ),
                children: (
                  <div className="py-3 max-h-[450px] overflow-y-auto px-2">
                    {sel.activities && sel.activities.length > 0 ? (
                      <Timeline
                        mode="start"
                        items={sel.activities.map((act) => ({
                          key: act.id,
                          label: (
                            <div className="text-[11px] text-gray-400">
                              {dayjs(act.createdAt).format("HH:mm")}
                              <br />
                              {dayjs(act.createdAt).format("DD/MM/YYYY")}
                            </div>
                          ),
                          children: (
                            <div className="mb-2">
                              <div className="flex items-center gap-2">
                                <Text strong className="text-blue-700">
                                  {act.user?.fullName || "Hệ thống"}
                                </Text>
                                <Tag
                                  color={STATUS_CONFIG[act.status]?.color || "blue"}
                                  className="text-[10px] m-0! px-1 leading-4"
                                >
                                  {STATUS_CONFIG[act.status]?.label || act.status}
                                </Tag>
                              </div>
                              <div className="bg-gray-50 p-2 rounded border border-gray-100 mt-1">
                                <div className="text-gray-700 text-sm whitespace-pre-wrap">
                                  {act.note || "Ghi chú trống"}
                                </div>
                                {act.reason && (
                                  <div className="mt-1 text-[11px] text-gray-400 italic">
                                    Lý do: {act.reason.content}
                                  </div>
                                )}
                              </div>
                            </div>
                          ),
                        }))}
                      />
                    ) : (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="Chưa có nhật ký chăm sóc"
                      />
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}
      </Modal>
    </div>
  );
}
