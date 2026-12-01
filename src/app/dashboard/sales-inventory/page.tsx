/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Table,
  Button,
  Tag,
  Card,
  message,
  Input,
  Tabs,
  Tooltip,
  Empty,
  Spin,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  UserAddOutlined,
  SearchOutlined,
  PhoneOutlined,
  CloseCircleOutlined,
  CheckOutlined,
  ShopOutlined,
  ScheduleOutlined,
  TeamOutlined,
  ToolOutlined,
  ReloadOutlined,
} from "@ant-design/icons";

import {
  getMyTasksAction,
  getAvailableCars,
  requestSaleApproval,
  getActiveReasonsAction,
  updateCustomerStatusAction,
  requestLoseApproval,
  completeMaintenanceTaskAction,
  getMaintenanceTasksAction,
  getMyCustomersAction,
  selfCreateCustomerAction,
  getCustomerUrgencyStatsAction,
} from "@/actions/task-actions";
import { getCarModelsAction } from "@/actions/car-actions";
import { getMeAction } from "@/actions/user-actions";
import { getBuyReasons } from "@/actions/sell-reason-actions";
import { getLeadStatusHelper } from "@/lib/status-helper";
import dayjs from "@/lib/dayjs";

import ModalLoseLead from "@/components/assigned-tasks/ModalLoseLead";
import ModalContactAndLeadCar from "@/components/assigned-tasks/ModalContactAndLeadCar";
import ModalDetailCustomer from "@/components/assigned-tasks/modal-detail/ModalDetailCustomer";
import ModalApproveSales from "@/components/assigned-tasks/ModalApproveSales";
import ModalAddSelfLead from "@/components/assigned-tasks/ModalAddSelfLead";
import { UrgencyBadge } from "@/lib/urgencyBadge";
import { TaskCard } from "@/components/workspace/TaskCard";
import {
  CarCell,
  CustomerCell,
  DeadlineInfo,
  FilterChips,
  PageHeader,
  errorText,
  useNow,
} from "@/components/workspace/ui";

type ModalKey = "sale" | "lose" | "contact" | "detail" | "add" | null;

/**
 * Chuẩn hóa đối tượng truyền vào modal:
 * - Nhiệm vụ (task): giữ nguyên (có id = taskId, customerId, customer)
 * - Khách hàng: { customerId, customer } (không có taskId)
 * Trước đây khách hàng bị truyền id khách vào vị trí taskId.
 */
const fromCustomer = (c: any) => ({ customerId: c.id, customer: c });

export default function SalesTasksPage() {
  const [messageApi, contextHolder] = message.useMessage();
  const now = useNow();

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [customersLoading, setCustomersLoading] = useState(false);

  const [tasks, setTasks] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [maintenanceTasks, setMaintenanceTasks] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [carModels, setCarModels] = useState<any[]>([]);
  const [reasons, setReasons] = useState<any[]>([]);
  const [buyReasons, setBuyReasons] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [stats, setStats] = useState({ HOT: 0, WARM: 0, COOL: 0, UNASSIGNED: 0 });

  // Bộ lọc tách riêng cho từng tab (trước đây dùng chung 1 ô tìm kiếm)
  const [taskFilter, setTaskFilter] = useState("ALL");
  const [taskSearch, setTaskSearch] = useState("");
  const [custUrgency, setCustUrgency] = useState("ALL");
  const [custSearch, setCustSearch] = useState("");

  const [modal, setModal] = useState<ModalKey>(null);
  const [selectedLead, setSelectedLead] = useState<any>(null);

  const open = (key: ModalKey, lead: any) => {
    setSelectedLead(lead);
    setModal(key);
    if (key === "lose") getActiveReasonsAction("LOSE").then(setReasons);
  };
  const close = () => setModal(null);

  // ---------- Tải dữ liệu ----------
  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [leads, cars, models, maintenance, userData, bReasons, urgency]: any =
        await Promise.all([
          getMyTasksAction(),
          getAvailableCars(),
          getCarModelsAction(),
          getMaintenanceTasksAction(),
          getMeAction(),
          getBuyReasons(),
          getCustomerUrgencyStatsAction(),
        ]);
      setTasks(leads || []);
      setInventory(cars || []);
      setCarModels(models || []);
      setBuyReasons(bReasons || []);
      setMaintenanceTasks(maintenance || []);
      setCurrentUser(userData?.data);
      if (urgency) setStats(urgency);
    } catch {
      messageApi.error("Lỗi tải dữ liệu hệ thống");
    } finally {
      setLoading(false);
    }
  }, [messageApi]);

  const loadCustomers = useCallback(async () => {
    setCustomersLoading(true);
    try {
      const data = await getMyCustomersAction({
        searchText: custSearch,
        urgencyLevel: custUrgency === "ALL" ? undefined : custUrgency,
      });
      setCustomers(data || []);
    } catch {
      messageApi.error("Không tải được danh sách khách hàng");
    } finally {
      setCustomersLoading(false);
    }
  }, [custSearch, custUrgency, messageApi]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    const t = setTimeout(loadCustomers, 400);
    return () => clearTimeout(t);
  }, [loadCustomers]);

  const refreshAll = () => {
    loadInitialData();
    loadCustomers();
  };

  // ---------- Lọc nhiệm vụ ----------
  const isSelf = useCallback(
    (customer: any) =>
      !!customer?.isSelfCreated ||
      (!!currentUser?.id && customer?.referrerId === currentUser.id),
    [currentUser],
  );

  const taskCounts = useMemo(() => {
    const today = dayjs().tz("Asia/Ho_Chi_Minh");
    let todayCount = 0;
    let overdue = 0;
    tasks.forEach((t) => {
      const d = t.scheduledAt || t.deadlineAt;
      if (d && dayjs(d).tz("Asia/Ho_Chi_Minh").isSame(today, "day")) todayCount++;
      if (t.isOverdue && !isSelf(t.customer)) overdue++;
    });
    return { ALL: tasks.length, TODAY: todayCount, OVERDUE: overdue };
  }, [tasks, isSelf]);

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    const today = dayjs().tz("Asia/Ho_Chi_Minh");
    return tasks.filter((t) => {
      if (
        q &&
        !t.customer?.fullName?.toLowerCase().includes(q) &&
        !t.customer?.phone?.includes(q)
      )
        return false;
      if (taskFilter === "OVERDUE") return t.isOverdue && !isSelf(t.customer);
      if (taskFilter === "TODAY") {
        const d = t.scheduledAt || t.deadlineAt;
        return !!d && dayjs(d).tz("Asia/Ho_Chi_Minh").isSame(today, "day");
      }
      return true;
    });
  }, [tasks, taskSearch, taskFilter, isSelf]);

  // ---------- Thao tác ----------
  const makeCall = (phone?: string) => {
    if (!phone) return;
    const ext = currentUser?.extension || "";
    window.location.href = `tel:${ext}${phone}`;
  };

  const callAndLog = (lead: any) => {
    makeCall(lead.customer?.phone);
    open("contact", lead);
  };

  /** Chạy thao tác gửi lên server và luôn báo kết quả rõ ràng */
  const submit = async (
    fn: () => Promise<any>,
    successText: string,
    after?: () => void,
  ) => {
    setSubmitting(true);
    try {
      const res = await fn();
      if (res?.success) {
        messageApi.success(successText);
        close();
        after?.();
        refreshAll();
      } else {
        messageApi.error(errorText(res));
      }
    } catch (e: any) {
      messageApi.error(e?.message || "Lỗi kết nối máy chủ");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteMaintenance = (taskId: string) =>
    submit(() => completeMaintenanceTaskAction(taskId), "Đã hoàn thành nhắc bảo dưỡng");

  // ---------- Cột bảng ----------
  const actionButtons = (lead: any) => (
    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      <Tooltip title="Gọi & ghi nhận tương tác">
        <Button icon={<PhoneOutlined />} onClick={() => callAndLog(lead)} />
      </Tooltip>
      <Button type="primary" icon={<CheckOutlined />} onClick={() => open("sale", lead)}>
        Chốt
      </Button>
      <Tooltip title="Dừng hồ sơ">
        <Button danger type="text" icon={<CloseCircleOutlined />} onClick={() => open("lose", lead)} />
      </Tooltip>
    </div>
  );

  const taskColumns: ColumnsType<any> = [
    {
      title: "Khách hàng",
      key: "customer",
      width: 220,
      render: (_, t) => <CustomerCell customer={t.customer} onCall={() => callAndLog(t)} />,
    },
    {
      title: "Xe quan tâm",
      key: "car",
      width: 220,
      render: (_, t) => <CarCell customer={t.customer} />,
    },
    {
      title: "Hạn xử lý",
      key: "deadline",
      width: 150,
      render: (_, t) => (
        <DeadlineInfo
          deadline={t.deadlineAt}
          scheduledAt={t.scheduledAt}
          isSelfCreated={isSelf(t.customer)}
          now={now}
        />
      ),
    },
    {
      title: "Ghi chú",
      key: "note",
      render: (_, t) =>
        t.customer?.note ? (
          <Tooltip title={t.customer.note}>
            <span className="text-xs text-gray-500 line-clamp-2">{t.customer.note}</span>
          </Tooltip>
        ) : (
          <span className="text-xs text-gray-300">—</span>
        ),
    },
    { title: "", key: "actions", width: 200, render: (_, t) => actionButtons(t) },
  ];

  const customerColumns: ColumnsType<any> = [
    {
      title: "Khách hàng",
      key: "customer",
      width: 240,
      render: (_, c) => <CustomerCell customer={c} onCall={() => callAndLog(fromCustomer(c))} />,
    },
    { title: "Xe quan tâm", key: "car", width: 240, render: (_, c) => <CarCell customer={c} /> },
    {
      title: "Trạng thái",
      key: "status",
      width: 170,
      render: (_, c) => {
        const { label, color, icon } = getLeadStatusHelper(c.status);
        return (
          <Tag icon={icon} color={color} className="m-0! font-medium">
            {label}
          </Tag>
        );
      },
    },
    {
      title: "Liên hệ gần nhất",
      key: "last",
      width: 150,
      render: (_, c) =>
        c.lastContactAt ? (
          <Tooltip title={dayjs(c.lastContactAt).format("HH:mm DD/MM/YYYY")}>
            <span className="text-xs text-gray-600">{dayjs(c.lastContactAt).fromNow()}</span>
          </Tooltip>
        ) : (
          <span className="text-xs text-amber-600">Chưa liên hệ</span>
        ),
    },
    { title: "", key: "actions", width: 200, render: (_, c) => actionButtons(fromCustomer(c)) },
  ];

  // ---------- Danh sách mobile ----------
  // Mobile: dùng chung thẻ với trang Định giá & Thu mua
  const MobileList = ({ items, isTask }: { items: any[]; isTask: boolean }) =>
    items.length === 0 ? (
      <Card className="rounded-xl">
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có dữ liệu" />
      </Card>
    ) : (
      <div className="space-y-2.5">
        {items.map((it) => {
          const lead = isTask ? it : fromCustomer(it);
          return (
            <TaskCard
              key={it.id}
              item={it}
              isTask={isTask}
              now={now}
              currentUserId={currentUser?.id}
              onAction={(type) => {
                if (type === "DETAIL") open("detail", lead);
                if (type === "CALL") callAndLog(lead);
                if (type === "APPROVE") open("sale", lead);
                if (type === "LOSE") open("lose", lead);
              }}
            />
          );
        })}
      </div>
    );

  const tableProps = {
    rowKey: "id",
    size: "middle" as const,
    scroll: { x: 960 },
    rowClassName: "cursor-pointer",
    locale: {
      emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có dữ liệu" />,
    },
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      {contextHolder}

      <PageHeader
        icon={<ShopOutlined />}
        title="Xử lý khách hàng"
        subtitle={
          <>
            <b className="text-gray-800">{tasks.length}</b> nhiệm vụ cần xử lý
            {taskCounts.OVERDUE > 0 && (
              <span className="text-red-600"> · {taskCounts.OVERDUE} quá hạn</span>
            )}
          </>
        }
        actions={
          <>
            <Tooltip title="Làm mới">
              <Button icon={<ReloadOutlined spin={loading} />} onClick={refreshAll} />
            </Tooltip>
            <Button type="primary" icon={<UserAddOutlined />} onClick={() => setModal("add")}>
              <span className="hidden sm:inline">Thêm khách</span>
            </Button>
          </>
        }
      />

      <Tabs
        defaultActiveKey="tasks"
        items={[
          {
            key: "tasks",
            label: (
              <span>
                <ScheduleOutlined /> Nhiệm vụ KPI
              </span>
            ),
            children: (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <FilterChips
                    value={taskFilter}
                    onChange={setTaskFilter}
                    options={[
                      { value: "ALL", label: "Tất cả", count: taskCounts.ALL },
                      { value: "TODAY", label: "Hôm nay", count: taskCounts.TODAY, tone: "info" },
                      { value: "OVERDUE", label: "Quá hạn", count: taskCounts.OVERDUE, tone: "danger" },
                    ]}
                  />
                  <Input
                    allowClear
                    placeholder="Tìm tên, SĐT..."
                    prefix={<SearchOutlined className="text-gray-400" />}
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                    className="w-full! sm:w-64! sm:ml-auto"
                  />
                </div>

                <Card className="hidden md:block shadow-sm rounded-xl" styles={{ body: { padding: 0 } }}>
                  <Table
                    {...tableProps}
                    dataSource={filteredTasks}
                    columns={taskColumns}
                    loading={loading}
                    pagination={filteredTasks.length > 10 ? { pageSize: 10, className: "px-4!" } : false}
                    onRow={(r) => ({ onClick: () => open("detail", r) })}
                    rowClassName={(r) =>
                      `cursor-pointer ${r.isOverdue && !isSelf(r.customer) ? "bg-red-50/40" : ""}`
                    }
                  />
                </Card>
                <div className="md:hidden">
                  {loading ? <Spin className="block! py-10" /> : <MobileList items={filteredTasks} isTask />}
                </div>

                {/* Nhắc bảo dưỡng */}
                <Card
                  className="shadow-sm rounded-xl"
                  styles={{ body: { padding: 0 } }}
                  title={
                    <span className="text-sm font-semibold text-gray-800">
                      <ToolOutlined className="text-blue-700 mr-2" />
                      Lịch nhắc bảo dưỡng
                      <span className="ml-2 text-xs font-normal text-gray-500">
                        {maintenanceTasks.length} khách
                      </span>
                    </span>
                  }
                >
                  <Table
                    rowKey="id"
                    size="small"
                    dataSource={maintenanceTasks}
                    pagination={maintenanceTasks.length > 5 ? { pageSize: 5, className: "px-4!" } : false}
                    scroll={{ x: 600 }}
                    locale={{
                      emptyText: (
                        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có lịch nhắc" />
                      ),
                    }}
                    columns={[
                      {
                        title: "Khách hàng",
                        render: (t: any) => (
                          <CustomerCell customer={t.customer} onCall={() => makeCall(t.customer?.phone)} />
                        ),
                      },
                      {
                        title: "Hạn nhắc",
                        width: 160,
                        render: (t: any) => (
                          <span
                            className={`text-xs ${
                              now.isAfter(dayjs(t.deadlineAt)) ? "text-red-600 font-semibold" : "text-gray-600"
                            }`}
                          >
                            {dayjs(t.deadlineAt).format("HH:mm DD/MM/YYYY")}
                          </span>
                        ),
                      },
                      {
                        title: "",
                        width: 170,
                        align: "right" as const,
                        render: (t: any) => (
                          <div className="flex justify-end gap-1.5">
                            <Button size="small" icon={<PhoneOutlined />} onClick={() => makeCall(t.customer?.phone)}>
                              Gọi
                            </Button>
                            <Button
                              size="small"
                              type="primary"
                              ghost
                              icon={<CheckOutlined />}
                              loading={submitting}
                              onClick={() => handleCompleteMaintenance(t.id)}
                            >
                              Xong
                            </Button>
                          </div>
                        ),
                      },
                    ]}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: "customers",
            label: (
              <span>
                <TeamOutlined /> Khách hàng của tôi
              </span>
            ),
            children: (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <FilterChips
                    value={custUrgency}
                    onChange={setCustUrgency}
                    options={[
                      { value: "ALL", label: "Tất cả" },
                      { value: "HOT", label: "HOT", count: stats.HOT, tone: "danger" },
                      { value: "WARM", label: "WARM", count: stats.WARM, tone: "warning" },
                      { value: "COOL", label: "COOL", count: stats.COOL, tone: "info" },
                      { value: "UNDERFINE", label: "Chưa phân loại", count: stats.UNASSIGNED },
                    ]}
                  />
                  <Input
                    allowClear
                    placeholder="Tìm tên, SĐT, dòng xe..."
                    prefix={<SearchOutlined className="text-gray-400" />}
                    value={custSearch}
                    onChange={(e) => setCustSearch(e.target.value)}
                    className="w-full! sm:w-64! sm:ml-auto"
                  />
                </div>

                <Card className="hidden md:block shadow-sm rounded-xl" styles={{ body: { padding: 0 } }}>
                  <Table
                    {...tableProps}
                    dataSource={customers}
                    columns={customerColumns}
                    loading={customersLoading}
                    pagination={customers.length > 10 ? { pageSize: 10, className: "px-4!" } : false}
                    onRow={(r) => ({ onClick: () => open("detail", fromCustomer(r)) })}
                  />
                </Card>
                <div className="md:hidden">
                  {customersLoading ? (
                    <Spin className="block! py-10" />
                  ) : (
                    <MobileList items={customers} isTask={false} />
                  )}
                </div>
              </div>
            ),
          },
        ]}
      />

      {/* --- MODALS --- */}
      <ModalApproveSales
        isOpen={modal === "sale"}
        onClose={close}
        selectedLead={selectedLead}
        inventory={inventory}
        loading={submitting}
        onFinish={(v: any) =>
          submit(
            () =>
              requestSaleApproval(
                selectedLead.customerId || selectedLead.customer?.id,
                v,
                selectedLead.customer && selectedLead.id ? selectedLead.id : undefined,
              ),
            "Đã gửi yêu cầu phê duyệt bán xe",
          )
        }
      />
      <ModalContactAndLeadCar
        isOpen={modal === "contact"}
        onClose={close}
        selectedLead={selectedLead}
        loading={submitting}
        onFinish={(values: any) =>
          submit(
            () =>
              updateCustomerStatusAction(
                selectedLead.customerId || selectedLead.customer?.id,
                "CONTACTED",
                values.note,
                selectedLead.customer && selectedLead.id ? selectedLead.id : undefined,
                values.nextContactAt ? dayjs(values.nextContactAt).toISOString() : null,
                { nextNote: values.nextContactNote },
                values.urgencyLevel,
              ),
            "Đã ghi nhận tương tác",
          )
        }
      />
      <ModalDetailCustomer
        isOpen={modal === "detail"}
        onClose={close}
        selectedLead={selectedLead}
        onUpdateSuccess={refreshAll}
        carModels={carModels}
        buyReasons={buyReasons}
        UrgencyBadge={UrgencyBadge}
        onContactClick={() => setModal("contact")}
      />
      <ModalLoseLead
        isOpen={modal === "lose"}
        onClose={close}
        selectedLead={selectedLead}
        loading={submitting}
        reasons={reasons}
        onStatusChange={(val) => getActiveReasonsAction(val).then(setReasons)}
        onFinish={(values: any) =>
          submit(
            () =>
              requestLoseApproval(
                selectedLead.customerId || selectedLead.customer?.id,
                values.reasonId,
                values.note,
                values.status,
              ),
            "Đã gửi yêu cầu phê duyệt dừng hồ sơ",
          )
        }
      />
      <ModalAddSelfLead
        isOpen={modal === "add"}
        onClose={close}
        carModels={carModels}
        currentUser={currentUser}
        loading={submitting}
        onFinish={(values: any) =>
          submit(() => selfCreateCustomerAction(values), "Đã thêm khách hàng mới")
        }
      />
    </div>
  );
}
