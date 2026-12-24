"use client";

import React, { useEffect, useState } from "react";
import { Form, message, Modal, Select } from "antd";
import { assignCustomerAction } from "@/actions/customer-actions";
import { getReferrerCandidatesAction } from "@/actions/user-actions";
import type { TransferTicketData } from "@/lib/branch-transfer";
import TransferTicket from "./TransferTicket";

type Values = { referrerId: string; staffId: string };
type Option = { value: string; label: string };

/** Phân công lần đầu cho khách nhận từ chi nhánh khác: chọn lại cả hai người */
export default function ModalAssignTransferred({
  customer,
  initialStaffId,
  staffOptions,
  onClose,
  onDone,
}: {
  customer: {
    id: string;
    fullName: string;
    transferIn?: TransferTicketData | null;
  } | null;
  initialStaffId?: string;
  staffOptions: Option[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [form] = Form.useForm<Values>();
  const [msg, msgCtx] = message.useMessage();
  const [referrers, setReferrers] = useState<Option[]>([]);
  const [saving, setSaving] = useState(false);
  const open = !!customer;

  useEffect(() => {
    if (!open || referrers.length > 0) return;
    getReferrerCandidatesAction()
      .then((res) => {
        if (!res.success) {
          msg.error("Không tải được danh sách người giới thiệu");
          return;
        }
        setReferrers(
          res.data.map((u) => ({
            value: u.id,
            label: `${u.fullName || u.username} - ${u.branch?.name?.trim() || "N/A"}`,
          })),
        );
      })
      .catch(() => msg.error("Không tải được danh sách người giới thiệu"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = async (v: Values) => {
    if (!customer) return;
    setSaving(true);
    try {
      const res = await assignCustomerAction(
        customer.id,
        v.staffId,
        v.referrerId,
      );
      if (!res.success) {
        msg.error(res.error || "Lỗi phân công");
        return;
      }
      msg.success(`Đã phân công khách ${customer.fullName}`);
      onDone();
    } catch {
      msg.error("Lỗi phân công");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {msgCtx}
      <Modal
        open={open}
        title={`Phân công khách chuyển giao: ${customer?.fullName ?? ""}`}
        onCancel={onClose}
        onOk={form.submit}
        confirmLoading={saving}
        okText="Phân công"
        cancelText="Hủy"
        width={720}
        destroyOnHidden
      >
        <TransferTicket transferIn={customer?.transferIn} className="mb-4" />
        <Form
          form={form}
          layout="vertical"
          onFinish={submit}
          preserve={false}
          initialValues={{ staffId: initialStaffId }}
        >
          <Form.Item
            name="referrerId"
            label="Người giới thiệu"
            rules={[{ required: true, message: "Vui lòng chọn người giới thiệu" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn người giới thiệu..."
              options={referrers}
            />
          </Form.Item>
          <Form.Item
            name="staffId"
            label="Người phụ trách"
            rules={[{ required: true, message: "Vui lòng chọn người phụ trách" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn nhân viên chi nhánh nhận..."
              options={staffOptions}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
