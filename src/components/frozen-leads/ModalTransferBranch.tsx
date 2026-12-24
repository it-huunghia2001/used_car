"use client";

import React, { useEffect, useState } from "react";
import { Alert, Form, Input, message, Modal, Select } from "antd";
import { SwapOutlined } from "@ant-design/icons";
import {
  getTransferBranchesAction,
  transferCustomerAction,
} from "@/actions/transfer-actions";

type Lead = {
  id: string;
  fullName: string;
  phone: string;
  branchId: string | null;
  branch?: { name: string } | null;
};
type BranchOption = { id: string; name: string; managers: string[] };

export default function ModalTransferBranch({
  lead,
  onClose,
  onDone,
}: {
  lead: Lead | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [form] = Form.useForm<{ toBranchId: string; reason: string }>();
  const [msg, msgCtx] = message.useMessage();
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getTransferBranchesAction()
      .then(setBranches)
      .catch(() => msg.error("Không tải được danh sách chi nhánh"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (values: { toBranchId: string; reason: string }) => {
    if (!lead) return;
    setSaving(true);
    try {
      const res = await transferCustomerAction({
        customerId: lead.id,
        ...values,
      });
      if (!res.success) {
        msg.error(res.error);
        return;
      }
      msg.success(`Đã chuyển ${lead.fullName} sang ${res.toBranchName}`);
      onDone();
    } catch {
      msg.error("Không thể chuyển giao. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {msgCtx}
      <Modal
        title={
          <span>
            <SwapOutlined className="text-purple-600 mr-2" />
            Chuyển khách sang chi nhánh khác
          </span>
        }
        open={!!lead}
        onCancel={onClose}
        onOk={form.submit}
        confirmLoading={saving}
        cancelButtonProps={{ disabled: saving }}
        maskClosable={!saving}
        okText="Chuyển giao"
        cancelText="Hủy"
        destroyOnHidden
      >
        <Alert
          type="warning"
          showIcon
          className="mb-4!"
          title={`${lead?.fullName} (${lead?.phone}), đang thuộc ${lead?.branch?.name?.trim() || "N/A"}`}
          description="Sau khi chuyển, hồ sơ tại chi nhánh hiện tại bị khóa và chỉ còn để tra cứu. Không thể hoàn tác."
        />
        <Form form={form} layout="vertical" onFinish={submit} preserve={false}>
          <Form.Item
            name="toBranchId"
            label="Chi nhánh nhận"
            rules={[{ required: true, message: "Vui lòng chọn chi nhánh nhận" }]}
          >
            <Select
              placeholder="Chọn chi nhánh..."
              options={branches
                .filter((b) => b.id !== lead?.branchId)
                .map((b) => ({
                  value: b.id,
                  disabled: b.managers.length === 0,
                  label: `${b.name} (${b.managers.length ? `Quản lý: ${b.managers.join(", ")}` : "chưa có quản lý"})`,
                }))}
            />
          </Form.Item>
          <Form.Item
            name="reason"
            label="Lý do chuyển giao"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập lý do chuyển giao",
              },
            ]}
          >
            <Input.TextArea
              rows={4}
              maxLength={1000}
              showCount
              placeholder="Ví dụ: Khách ở gần chi nhánh nhận, muốn xem xe tại đó..."
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
