/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Button, Tabs, message, Skeleton, Empty, Tooltip, Pagination, Select } from "antd";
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
  getMyTeamStaffAction,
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

  // Phân trang phía server: chỉ tải đúng trang đang xem
  type PageState = { page: number; pageSize: number };
  const [taskPage, setTaskPage] = useState<PageState>({ page: 1, pageSize: PAGE_SIZE });
  const [custPage, setCustPage] = useState<PageState>({ page: 1, pageSize: PAGE_SIZE });
  const [taskTotal, setTaskTotal] = useState(0);
  const [custTotal, setCustTotal] = useState(0);
  const [overdueCount, setOverdueCount] = useState(0);
  const firstPage = (p: PageState) => (p.page === 1 ? p : { ...p, page: 1 });

  const [modal, setModal] = useState<ModalKey>(null);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const close = () => setModal(null);

  // Quản lý: xem khách của nhân viên thu mua trong chi nhánh
  const isManager = ["MANAGER", "ADMIN"].includes(meta.currentUser?.role);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [staffId, setStaffId] = useState<string | undefined>(undefined);
  const changeStaff = (v?: string) => {
    setStaffId(v);
    setTaskPage(firstPage);
    setCustPage(firstPage);
  };
  useEffect(() => {
    if (isManager) getMyTeamStaffAction("PURCHASE").then(setStaffList);
  }, [isManager]);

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
      const res = await getMyTasksAction({
        ...taskFilters,
        urgencyLevel: urgency,
        module: "PURCHASE",
        staffId,
        page: taskPage.page,
        pageSize: taskPage.pageSize,
      });
      setTasks(res.items);
      setTaskTotal(res.total);
      setOverdueCount(res.counts.OVERDUE);
    } catch {
      messageApi.error("Không thể tải danh sách lịch hẹn");
    } finally {
      setLoading(false);
    }
  }, [taskFilters, urgency, messageApi, staffId, taskPage]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyCustomersAction({
        ...custFilters,
        module: "PURCHASE",
        staffId,
        page: custPage.page,
        pageSize: custPage.pageSize,
      });
      setCustomers(res.items);
      setCustTotal(res.total);
    } catch {
      messageApi.error("Không thể tải danh sách khách hàng");
    } finally {
      setLoading(false);
    }
  }, [custFilters, messageApi, staffId, custPage]);

  useEffect(() => {
    if (activeView === "TASKS") loadTasks();
  }, [activeView, loadTasks]);
  useEffect(() => {
    if (activeView === "CUSTOMERS") loadCustomers();
  }, [activeView, loadCustomers]);

  const refreshData = () => (activeView === "TASKS" ? loadTasks() : loadCustomers());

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
  const renderList = (
    items: any[],
    isTask: boolean,
    emptyText: string,
    pager: { state: PageState; total: number; onChange: (v: PageState) => void },
  ) => {
    if (loading && items.length === 0)
      return <Skeleton active paragraph={{ rows: 4 }} className="p-4" />;
    if (items.length === 0)
      return (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white py-14">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
        </div>
      );
    const { state, total, onChange } = pager;
    return (
      <div className={`space-y-2.5 ${loading ? "opacity-60" : ""}`}>
        {items.map((it) => (
          <TaskCard
            key={it.id}
            item={it}
            isTask={isTask}
            now={now}
            currentUserId={meta.currentUser?.id}
            showOwner={isManager}
            onAction={handleAction}
          />
        ))}
        {total > PAGE_SIZE && (
          <div className="flex justify-center md:justify-end pt-2">
            <Pagination
              current={state.page}
              pageSize={state.pageSize}
              total={total}
              onChange={(page, pageSize) =>
                onChange({ page: pageSize !== state.pageSize ? 1 : page, pageSize })
              }
              showSizeChanger
              pageSizeOptions={[15, 30, 50]}
              showTotal={(t, [from, to]) => `${from}–${to} / ${t}`}
              responsive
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
            <b className="text-gray-800">{taskTotal}</b> lịch hẹn cần xử lý
            {overdueCount > 0 && <span className="text-red-600"> · {overdueCount} quá hạn</span>}
          </>
        }
        actions={
          <>
            {isManager && (
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Tất cả nhân viên"
                value={staffId}
                onChange={changeStaff}
                options={staffList.map((u) => ({ value: u.id, label: u.fullName || u.username }))}
                className="w-48!"
              />
            )}
            <Tooltip title="Làm mới">
              <Button icon={<ReloadOutlined spin={loading} />} onClick={refreshData} />
            </Tooltip>
            {!isManager && (
              <Button type="primary" icon={<UserAddOutlined />} onClick={() => setModal("add")}>
                <span className="hidden sm:inline">Thêm khách</span>
              </Button>
            )}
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
                  {taskTotal}
                </span>
              </span>
            ),
            children: (
              <div className="space-y-3">
                <FilterBar
                  filters={taskFilters}
                  onApply={(f) => {
                    setTaskFilters(f);
                    setTaskPage(firstPage);
                  }}
                  loading={loading}
                />
                <FilterChips
                  value={urgency}
                  onChange={(v) => {
                    setUrgency(v);
                    setTaskPage(firstPage);
                  }}
                  options={[
                    { value: "ALL", label: "Tất cả mức độ" },
                    { value: "HOT", label: "HOT", tone: "danger" },
                    { value: "WARM", label: "WARM", tone: "warning" },
                    { value: "COOL", label: "COOL", tone: "info" },
                  ]}
                />
                {renderList(tasks, true, "Không có lịch hẹn nào cần xử lý", {
                  state: taskPage,
                  total: taskTotal,
                  onChange: setTaskPage,
                })}
              </div>
            ),
          },
          {
            key: "CUSTOMERS",
            label: (
              <span>
                <TeamOutlined /> {isManager ? "Khách hàng nhân viên" : "Khách hàng của tôi"}
              </span>
            ),
            children: (
              <div className="space-y-3">
                <FilterBar
                  filters={custFilters}
                  onApply={(f) => {
                    setCustFilters(f);
                    setCustPage(firstPage);
                  }}
                  loading={loading}
                />
                {renderList(customers, false, "Không tìm thấy khách hàng phù hợp", {
                  state: custPage,
                  total: custTotal,
                  onChange: setCustPage,
                })}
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
