"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button, Empty, Input, message, Modal, Spin, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { EyeOutlined, SearchOutlined } from "@ant-design/icons";
import { getTransferredLeadsAction } from "@/actions/transfer-actions";
import { getCustomerHistoryAction } from "@/actions/lead-actions";
import { ActivityTimeline } from "@/components/assigned-tasks/modal-detail/ActivityTimeline";
import TransferTicket from "@/components/transfer/TransferTicket";
import { useDebounce } from "@/hooks/use-debounce";
import { formatVN } from "@/lib/branch-transfer";
import { getReferralTypeLabel } from "@/lib/utils";

type Row = Awaited<ReturnType<typeof getTransferredLeadsAction>>["data"][number];
type History = Awaited<ReturnType<typeof getCustomerHistoryAction>>["data"];

const PAGE_SIZE = 10;

/** Hồ sơ đã chuyển giao hoặc được giới thiệu lại ở chi nhánh khác: chỉ tra cứu, kèm toàn bộ nhật ký cũ */
export default function TransferredLeadsTab() {
  const [msg, msgCtx] = message.useMessage();
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState("");
  const search = useDebounce(searchText, 400);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Row | null>(null);
  const [history, setHistory] = useState<History | null>(null);

  useEffect(() => {
    let stale = false;
    setLoading(true);
    getTransferredLeadsAction({ search, page, pageSize: PAGE_SIZE })
      .then((res) => {
        if (stale) return;
        setRows(res.data);
        setTotal(res.total);
      })
      .catch(() => !stale && msg.error("Không tải được danh sách đã chuyển giao"))
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, page]);

  useEffect(() => {
    if (!selected) return;
    let stale = false;
    setHistory(null);
    getCustomerHistoryAction(selected.fromCustomer.id)
      .then((res) => {
        if (stale) return;
        if (!res.success) msg.error(res.error);
        setHistory(res.data ?? []);
      })
      .catch(() => {
        if (stale) return;
        msg.error("Không tải được nhật ký chăm sóc");
        setHistory([]);
      });
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const close = useCallback(() => setSelected(null), []);

  const columns: ColumnsType<Row> = [
    {
      title: "Khách hàng / Xe",
      key: "customer",
      width: 220,
      render: (_, r) => (
        <div className="flex flex-col gap-1">
          <span className="font-semibold text-indigo-700">
            {r.fromCustomer.fullName}
          </span>
          <span className="text-xs text-gray-500">{r.fromCustomer.phone}</span>
          {r.fromCustomer.licensePlate && (
            <Tag color="blue" className="m-0! w-fit font-mono">
              {r.fromCustomer.licensePlate}
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Chuyển từ / đến",
      key: "branches",
      width: 240,
      render: (_, r) => (
        <div className="text-xs leading-5">
          <div className="text-gray-500">Từ: {r.fromBranchName}</div>
          <div className="font-medium">Đến: {r.toBranchName}</div>
          <Tag
            color={r.kind === "RE_REFERRAL" ? "orange" : "purple"}
            className="m-0! mt-1!"
          >
            {r.kind === "RE_REFERRAL" ? "Giới thiệu lại" : "Chuyển giao"}
          </Tag>
        </div>
      ),
    },
    {
      title: "Thời điểm / Người thực hiện",
      key: "when",
      width: 180,
      render: (_, r) => (
        <div className="text-xs leading-5">
          <div className="font-medium">{formatVN(r.transferredAt)}</div>
          <div className="text-gray-500">{r.transferredByName}</div>
        </div>
      ),
    },
    {
      title: "Phụ trách cũ",
      key: "assignee",
      width: 150,
      render: (_, r) => r.previousAssigneeName || "Chưa giao",
    },
    { title: "Lý do", dataIndex: "reason", ellipsis: true },
    {
      title: "Thao tác",
      key: "action",
      align: "right",
      width: 110,
      render: (_, r) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => setSelected(r)}>
          Đối chiếu
        </Button>
      ),
    },
  ];

  return (
    <>
      {msgCtx}
      <Input
        allowClear
        prefix={<SearchOutlined className="text-gray-400" />}
        placeholder="Tên, SĐT, Biển số..."
        value={searchText}
        onChange={(e) => {
          setSearchText(e.target.value);
          setPage(1);
        }}
        className="mb-4! w-full! sm:w-64!"
      />
      <Table
        rowKey="id"
        dataSource={rows}
        columns={columns}
        loading={loading}
        scroll={{ x: 1050 }}
        locale={{
          emptyText: <Empty description="Chưa có khách nào sang chi nhánh khác" />,
        }}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: setPage,
        }}
      />
      <Modal
        open={!!selected}
        onCancel={close}
        title={`Hồ sơ đối chiếu: ${selected?.fromCustomer.fullName ?? ""}`}
        footer={<Button onClick={close}>Đóng</Button>}
        width={800}
        centered
      >
        {selected && (
          <div className="max-h-[70vh] overflow-y-auto pr-1">
            <TransferTicket transferOut={selected} />
            <div className="my-4 text-sm text-gray-700">
              <div>
                Nhu cầu: {getReferralTypeLabel(selected.fromCustomer.type)}
                {selected.fromCustomer.carModel &&
                  `, ${selected.fromCustomer.carModel.name}`}
              </div>
              <div className="whitespace-pre-wrap">
                Ghi chú: {selected.fromCustomer.note || "Không có"}
              </div>
            </div>
            <div className="text-sm font-semibold">Nhật ký chăm sóc đầy đủ</div>
            {history ? (
              <ActivityTimeline activities={history} />
            ) : (
              <div className="py-8 text-center">
                <Spin />
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
