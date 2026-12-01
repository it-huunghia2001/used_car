/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Button, Tabs, message, Skeleton, Empty, Tooltip, Pagination } from "antd";
import {
  AuditOutlined,
  ReloadOutlined,
  ScheduleOutlined,
  TeamOutlined,
  UserAddOutlined,
} from "@ant-design/icons";

import {
  getMyTasksAction,
  getAvailableCars,
  getActiveReasonsAction,
  requestPurchaseApproval,
  requestLoseApproval,
  updateCustomerStatusAction,
  getMyCustomersAction,
  getNotSeenReasonsAction,
  getSellReasonsAction,
  getAllStaffAPPRAISERAction,
} from "@/actions/task-actions";
import { getCarModelsAction } from "@/actions/car-actions";
import { getMeAction } from "@/actions/user-actions";
import { getBuyReasons } from "@/actions/sell-reason-actions";
import dayjs from "@/lib/dayjs";

import { EMPTY_FILTERS, FilterBar, type WorkFilters } from "./FilterBar";
import { TaskCard, type TaskAction } from "@/components/workspace/TaskCard";

import ModalApproveTransaction from "@/components/assigned-tasks/ModalApproveTransaction";
import ModalLoseLead from "@/components/assigned-tasks/ModalLoseLead";
import ModalContactAndLeadCar from "@/components/assigned-tasks/ModalContactAndLeadCar";
import ModalDetailCustomer from "@/components/assigned-tasks/modal-detail/ModalDetailCustomer";
import ModalSelfAddCustomer from "@/components/assigned-tasks/ModalSelfAddCustomer";
import { FilterChips, PageHeader, errorText, useNow } from "@/components/workspace/ui";

type ModalKey = "detail" | "contact" | "approve" | "lose" | "add" | null;
const PAGE_SIZE = 15;

export default function AssignedTasksPage() {
  const [messageApi, contextHolder] = message.useMessage();
  const now = useNow();

  const [activeView, setActiveView] = useState<"TASKS" | "CUSTOMERS">("TASKS");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [tasks, setTasks] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [reasons, setReasons] = useState<any[]>([]);
  const [meta, setMeta] = useState({
    inventory: [] as any[],
    carModels: [] as any[],
    currentUser: null as any,
    notSeenReasons: [] as any[],
    sellReasons: [] as any[],
    buyReasons: [] as any[],
    staffs: [] as any[],
  });

  // Bộ lọc riêng cho từng tab
  const [taskFilters, setTaskFilters] = useState<WorkFilters>(EMPTY_FILTERS);
  const [urgency, setUrgency] = useState("ALL");
  const [custFilters, setCustFilters] = useState<WorkFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const [modal, setModal] = useState<ModalKey>(null);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const close = () => setModal(null);

  // ---------- Tải dữ liệu ----------
  useEffect(() => {
    (async () => {
      try {
        const [cars, models, user, ns, s, staffs, buy] = await Promise.all([
          getAvailableCars(),
          getCarModelsAction(),
          getMeAction(),
          getNotSeenReasonsAction(),
          getSellReasonsAction(),
          getAllStaffAPPRAISERAction(),
          getBuyReasons(),
        ]);
        setMeta({
          inventory: cars as any[],
          carModels: models as any[],
          currentUser: (user as any)?.data,
          notSeenReasons: ns as any[],
          sellReasons: s as any[],
          buyReasons: buy as any[],
          staffs: staffs as any[],
        });
      } catch {
        messageApi.error("Lỗi tải dữ liệu hệ thống");
      }
    })();
  }, [messageApi]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getMyTasksAction({ ...taskFilters, urgencyLevel: urgency });
      setTasks(data || []);
    } catch {
      messageApi.error("Không thể tải danh sách lịch hẹn");
    } finally {
      setLoading(false);
    }
  }, [taskFilters, urgency, messageApi]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getMyCustomersAction(custFilters);
      setCustomers(data || []);
    } catch {
      messageApi.error("Không thể tải danh sách khách hàng");
    } finally {
      setLoading(false);
    }
  }, [custFilters, messageApi]);

  useEffect(() => {
    if (activeView === "TASKS") loadTasks();
  }, [activeView, loadTasks]);
  useEffect(() => {
    if (activeView === "CUSTOMERS") loadCustomers();
  }, [activeView, loadCustomers]);
  useEffect(() => setPage(1), [activeView, taskFilters, custFilters, urgency]);

  const refreshData = () => (activeView === "TASKS" ? loadTasks() : loadCustomers());

  // ---------- Thống kê ----------
  const overdueCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.isOverdue &&
          !t.customer?.isSelfCreated &&
          t.customer?.referrerId !== meta.currentUser?.id,
      ).length,
    [tasks, meta.currentUser],
  );

  // ---------- Thao tác ----------
  const handleAction = (type: TaskAction, record: any) => {
    setSelectedLead(record);
    if (type === "DETAIL") setModal("detail");
    if (type === "APPROVE") setModal("approve");
    if (type === "LOSE") {
      getActiveReasonsAction("LOSE").then(setReasons);
      setModal("lose");
    }
    if (type === "CALL") {
      const phone = record.customer?.phone || record.phone;
      const ext = meta.currentUser?.extension || "";
      if (phone) window.location.href = `tel:${ext}${phone}`;
      setModal("contact");
    }
  };

  // Phân biệt bản ghi nhiệm vụ (có customer lồng bên trong) và bản ghi khách hàng
  const customerIdOf = (lead: any) => lead?.customer?.id || lead?.customerId || lead?.id;
  const taskIdOf = (lead: any) => (lead?.customer ? lead.id : undefined);

  const submit = async (fn: () => Promise<any>, successText: string) => {
    setSubmitting(true);
    try {
      const res = await fn();
      if (res?.success) {
        messageApi.success(successText);
        close();
        refreshData();
      } else {
        messageApi.error(errorText(res));
      }
    } catch (e: any) {
      messageApi.error(e?.message || "Lỗi kết nối máy chủ");
    } finally {
      setSubmitting(false);
    }
  };

  // ---------- Danh sách ----------
  const renderList = (items: any[], isTask: boolean, emptyText: string) => {
    if (loading && items.length === 0)
      return <Skeleton active paragraph={{ rows: 4 }} className="p-4" />;
    if (items.length === 0)
      return (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white py-14">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
        </div>
      );
    const pageItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    return (
      <div className={`space-y-2.5 ${loading ? "opacity-60" : ""}`}>
        {pageItems.map((it) => (
          <TaskCard
            key={it.id}
            item={it}
            isTask={isTask}
            now={now}
            currentUserId={meta.currentUser?.id}
            onAction={handleAction}
          />
        ))}
        {items.length > PAGE_SIZE && (
          <div className="flex justify-end pt-2">
            <Pagination
              current={page}
              pageSize={PAGE_SIZE}
              total={items.length}
              onChange={setPage}
              showSizeChanger={false}
              showTotal={(t) => `${t} mục`}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      {contextHolder}

      <PageHeader
        icon={<AuditOutlined />}
        title="Định giá & Thu mua"
        subtitle={
          <>
            <b className="text-gray-800">{tasks.length}</b> lịch hẹn cần xử lý
            {overdueCount > 0 && <span className="text-red-600"> · {overdueCount} quá hạn</span>}
          </>
        }
        actions={
          <>
            <Tooltip title="Làm mới">
              <Button icon={<ReloadOutlined spin={loading} />} onClick={refreshData} />
            </Tooltip>
            <Button type="primary" icon={<UserAddOutlined />} onClick={() => setModal("add")}>
              <span className="hidden sm:inline">Thêm khách</span>
            </Button>
          </>
        }
      />

      <Tabs
        activeKey={activeView}
        onChange={(k) => setActiveView(k as any)}
        items={[
          {
            key: "TASKS",
            label: (
              <span>
                <ScheduleOutlined /> Lịch hẹn
                <span className="ml-1.5 rounded-full bg-gray-100 px-1.5 text-xs text-gray-600">
                  {tasks.length}
                </span>
              </span>
            ),
            children: (
              <div className="space-y-3">
                <FilterBar filters={taskFilters} onApply={setTaskFilters} loading={loading} />
                <FilterChips
                  value={urgency}
                  onChange={setUrgency}
                  options={[
                    { value: "ALL", label: "Tất cả mức độ" },
                    { value: "HOT", label: "HOT", tone: "danger" },
                    { value: "WARM", label: "WARM", tone: "warning" },
                    { value: "COOL", label: "COOL", tone: "info" },
                  ]}
                />
                {renderList(tasks, true, "Không có lịch hẹn nào cần xử lý")}
              </div>
            ),
          },
          {
            key: "CUSTOMERS",
            label: (
              <span>
                <TeamOutlined /> Khách hàng của tôi
              </span>
            ),
            children: (
              <div className="space-y-3">
                <FilterBar filters={custFilters} onApply={setCustFilters} loading={loading} />
                {renderList(customers, false, "Không tìm thấy khách hàng phù hợp")}
              </div>
            ),
          },
        ]}
      />

      {/* --- MODALS --- */}
      <ModalDetailCustomer
        isOpen={modal === "detail"}
        onClose={close}
        selectedLead={selectedLead}
        carModels={meta.carModels}
        notSeenReasons={meta.notSeenReasons}
        sellReasons={meta.sellReasons}
        buyReasons={meta.buyReasons}
        users={meta.staffs}
        onUpdateSuccess={refreshData}
        onContactClick={() => setModal("contact")}
      />

      <ModalContactAndLeadCar
        isOpen={modal === "contact"}
        onClose={close}
        selectedLead={selectedLead}
        loading={submitting}
        onFinish={(values) =>
          submit(
            () =>
              updateCustomerStatusAction(
                customerIdOf(selectedLead),
                "CONTACTED",
                values.note,
                taskIdOf(selectedLead),
                values.nextContactAt ? dayjs(values.nextContactAt).toISOString() : null,
                { nextNote: values.nextContactNote },
                values.urgencyLevel,
              ),
            "Đã ghi nhận tương tác",
          )
        }
      />

      <ModalApproveTransaction
        isOpen={modal === "approve"}
        onClose={close}
        inventory={meta.inventory}
        carModels={meta.carModels}
        selectedLead={selectedLead}
        loading={submitting}
        onFinish={(v) =>
          submit(
            () => requestPurchaseApproval(customerIdOf(selectedLead), v),
            "Đã gửi yêu cầu phê duyệt thu mua",
          )
        }
      />

      <ModalLoseLead
        isOpen={modal === "lose"}
        onClose={close}
        reasons={reasons}
        selectedLead={selectedLead}
        loading={submitting}
        onStatusChange={(val) => getActiveReasonsAction(val).then(setReasons)}
        onFinish={(v) =>
          submit(
            () => requestLoseApproval(customerIdOf(selectedLead), v.reasonId, v.note, v.status),
            "Đã gửi yêu cầu phê duyệt dừng hồ sơ",
          )
        }
      />

      <ModalSelfAddCustomer
        isOpen={modal === "add"}
        onClose={close}
        carModels={meta.carModels}
        onSuccess={() => {
          close();
          loadCustomers();
          loadTasks();
        }}
      />
    </div>
  );
}
