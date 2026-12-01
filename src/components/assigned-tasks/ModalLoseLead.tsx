/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect } from "react";
import {
  Modal,
  Form,
  Select,
  Input,
  Typography,
  Space,
  Alert,
} from "antd";
import {
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { ModalTitle } from "@/components/workspace/ui";
import { LeadStatus } from "@prisma/client";

const { Text } = Typography;

interface ModalLoseLeadProps {
  isOpen: boolean;
  onClose: () => void;
  onFinish: (values: any) => void;
  loading: boolean;
  selectedLead: any;
  reasons: any[];
  onStatusChange: (status: LeadStatus) => void;
}

export default function ModalLoseLead({
  isOpen,
  onClose,
  onFinish,
  loading,
  selectedLead,
  reasons,
  onStatusChange,
}: ModalLoseLeadProps) {
  const [form] = Form.useForm();

  useEffect(() => {
    console.log(selectedLead);

    if (isOpen) {
      // 1. Chỉ set giá trị mặc định lên giao diện
      form.setFieldsValue({ status: "LOSE" });

      // 2. Chỉ gọi API lấy lý do 1 lần duy nhất khi mở modal
      onStatusChange("LOSE" as LeadStatus);
    } else {
      form.resetFields();
    }
    // QUAN TRỌNG: Loại bỏ onStatusChange khỏi mảng này
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, form]);

  // Khi đổi trạng thái (Lose/Frozen...), cần xóa lý do cũ đã chọn
  const handleStatusChange = (value: LeadStatus) => {
    form.setFieldsValue({ reasonId: undefined }); // Reset lý do khi đổi mục tiêu
    if (onStatusChange) {
      onStatusChange(value);
    }
  };

  return (
    <Modal
      open={isOpen}
      onOk={() => form.submit()}
      onCancel={onClose}
      confirmLoading={loading}
      okButtonProps={{ danger: true, className: "rounded-lg h-10" }}
      cancelButtonProps={{ className: "rounded-lg h-10" }}
      okText="Gửi yêu cầu duyệt"
      cancelText="Hủy"
      title={
        <ModalTitle
          tone="red"
          icon={<ExclamationCircleOutlined />}
          title="Dừng xử lý hồ sơ"
          subtitle={selectedLead?.customer?.fullName || selectedLead?.fullName}
        />
      }
      centered
      width={520}
    >
      <Alert
        className="mb-4! mt-2!"
        type="warning"
        showIcon
        icon={<InfoCircleOutlined />}
        message="Hồ sơ sẽ chuyển sang Chờ phê duyệt"
        description="Bạn không thể thao tác hồ sơ này cho đến khi quản lý duyệt yêu cầu."
      />

      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        requiredMark={false}
      >
        <Form.Item
          name="status"
          label={
            <Text strong className="text-slate-600">
              Chuyển hồ sơ sang
            </Text>
          }
        >
          <Select
            size="large"
            onChange={handleStatusChange}
            className="w-full"
            options={[
              {
                label: "Thất bại – khách không mua/bán nữa",
                value: "LOSE",
              },
              {
                label: "Đóng băng – tạm dừng chăm sóc",
                value: "FROZEN",
              },
              {
                label: "Chờ xem xe – đang sắp xếp lịch",
                value: "PENDING_VIEW",
              },
            ]}
          />
        </Form.Item>

        <Form.Item
          name="reasonId"
          label={
            <Text strong className="text-slate-600">
              Lý do
            </Text>
          }
          rules={[{ required: true, message: "Vui lòng chọn lý do cụ thể" }]}
        >
          <Select
            size="large"
            placeholder={
              reasons.length > 0
                ? "Chọn lý do từ danh sách..."
                : "Chưa có lý do nào được cấu hình"
            }
            options={reasons.map((r) => ({ label: r.content, value: r.id }))}
            showSearch
            optionFilterProp="label"
            loading={reasons.length === 0}
            notFoundContent={
              reasons.length === 0 ? (
                <Space>
                  <LoadingOutlined /> Đang tải lý do...
                </Space>
              ) : (
                "Không tìm thấy lý do"
              )
            }
          />
        </Form.Item>


        <Form.Item
          name="note"
          label={
            <Text strong className="text-slate-600">
              Giải trình với quản lý
            </Text>
          }
          rules={[
            {
              required: true,
              message: "Vui lòng nhập giải trình chi tiết để Admin dễ duyệt",
            },
          ]}
        >
          <Input.TextArea
            rows={4}
            placeholder="Ví dụ: Khách báo giá cao hơn thị trường 50 triệu, không thương lượng được..."
            className="rounded-lg shadow-sm"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
