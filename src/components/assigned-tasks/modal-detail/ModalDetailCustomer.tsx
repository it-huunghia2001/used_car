/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState } from "react";
import {
  Modal,
  Button,
  Space,
  Form,
  Row,
  Col,
  Card,
  message,
  Skeleton,
  Divider,
} from "antd";
import {
  IdcardOutlined,
  PhoneOutlined,
  CarOutlined,
  SaveOutlined,
  EditOutlined,
  HistoryOutlined,
} from "@ant-design/icons";
import { ModalTitle } from "@/components/workspace/ui";
import dayjs from "dayjs";
import { getLeadDetail } from "@/actions/profile-actions";
import TransferTicket from "@/components/transfer/TransferTicket";
import { updateFullLeadDetail } from "@/actions/lead-actions";
import { useRouter } from "next/navigation";

// Import các component con
import { CustomerBanner } from "./CustomerBanner";
import { VehicleFormFields } from "./VehicleFormFields";
import { ActivityTimeline } from "./ActivityTimeline";
import { VehicleView } from "./VehicleView";

export default function ModalDetailCustomer({
  isOpen,
  onClose,
  selectedLead,
  onContactClick,
  UrgencyBadge,
  carModels = [],
  buyReasons = [],
  notSeenReasons = [],
  sellReasons = [],
  users = [],
  onUpdateSuccess,
}: any) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [fullDetail, setFullDetail] = useState<any>(null);
  const [hasMounted, setHasMounted] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setHasMounted(true);
  }, []);

  // Dữ liệu hiển thị ưu tiên fullDetail từ API
  let customerData = fullDetail || selectedLead?.customer || selectedLead || {};
  const leadCar = customerData.leadCar || {};

  const mapUrlsToFiles = (urls: any) => {
    if (!urls || !Array.isArray(urls)) return [];
    return urls.map((url, index) => ({
      uid: `${index}`, // ID duy nhất cho mỗi file
      name: `File-${index + 1}`, // Tên hiển thị
      status: "done", // Trạng thái đã hoàn thành
      url: url, // Đường dẫn ảnh
      thumbUrl: url, // Ảnh thu nhỏ
    }));
  };
  const fetchData = async () => {
    if (!selectedLead?.customer?.id && !selectedLead?.id) return;
    const targetId = selectedLead?.customer?.id || selectedLead?.id;
    setLoading(true);

    try {
      const res = await getLeadDetail(targetId);
      setFullDetail(res);

      customerData = res || customerData; // Cập nhật lại customerData với dữ liệu mới
      if (res) {
        // Fill dữ liệu vào Form
        const formValues = {
          ...res,
          ...res.leadCar,
          inspectDoneDate: res.inspectDoneDate
            ? dayjs(res.inspectDoneDate)
            : null,
          dateViewCar: res.dateViewCar ? dayjs(res.dateViewCar) : null,
          inspectDate: res.inspectDate ? dayjs(res.inspectDate) : null,
          registrationDeadline: res.leadCar?.registrationDeadline
            ? dayjs(res.leadCar.registrationDeadline)
            : null,
          insuranceVCDeadline: res.leadCar?.insuranceVCDeadline
            ? dayjs(res.leadCar.insuranceVCDeadline)
            : null,
          insuranceTNDSDeadline: res.leadCar?.insuranceTNDSDeadline
            ? dayjs(res.leadCar.insuranceTNDSDeadline)
            : null,
          insuranceDeadline: res.leadCar?.insuranceDeadline
            ? dayjs(res.leadCar.insuranceDeadline)
            : null,
          carImages: mapUrlsToFiles(customerData.carImages),
          documents: mapUrlsToFiles(customerData.documents),
          carModelId: res.carModel?.id || res.leadCar?.carModelId,
        };
        form.setFieldsValue(formValues);
      }
    } catch (error) {
      message.error("Lỗi tải dữ liệu chi tiết");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchData();
    } else {
      setFullDetail(null);
      setIsEditing(false);
      form.resetFields();
    }
  }, [isOpen, selectedLead]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      // 🚀 CHỈ LẤY URL TỪ RESPONSE CỦA CLOUDINARY
      const carImageUrls =
        values.carImages
          ?.map((file: any) => {
            // Nếu là file mới upload (có response từ Cloudinary)
            if (file.response && file.response.secure_url) {
              return file.response.secure_url;
            }
            // Nếu là file cũ đã có sẵn URL (khi nhấn Sửa)
            return file.url;
          })
          .filter(Boolean) || [];

      const documentUrls =
        values.documents
          ?.map((file: any) => {
            if (file.response && file.response.secure_url) {
              return file.response.secure_url;
            }
            return file.url;
          })
          .filter(Boolean) || [];

      const cleanedValues = {
        ...values,
        province: values.province || "",
        address: values.address || "",
        hasFine: values.hasFine || false,
        fineNote: values.fineNote || "",
        inspectDoneDate: values.inspectDoneDate?.toISOString() || null,
        inspectDate: values.inspectDate?.toISOString() || null,
        registrationDeadline:
          values.registrationDeadline?.toISOString() || null,
        insuranceVCDeadline: values.insuranceVCDeadline?.toISOString() || null,
        insuranceTNDSDeadline:
          values.insuranceTNDSDeadline?.toISOString() || null,
        insuranceDeadline: values.insuranceDeadline?.toISOString() || null,
        documents: documentUrls,
        carImages: carImageUrls,
        dateViewCar: values.dateViewCar?.toISOString() || null,
      };

      const res = await updateFullLeadDetail(customerData.id, cleanedValues);

      if (res.success) {
        message.success("Cập nhật hồ sơ thành công");
        setIsEditing(false);
        await fetchData();
        router.refresh();
        if (onUpdateSuccess) onUpdateSuccess();
      } else {
        message.error(res.error || "Lỗi khi lưu dữ liệu");
      }
    } catch (err) {
      console.error("Validate Error:", err);
    } finally {
      setLoading(false);
    }
  };

  if (!selectedLead) return null;

  return (
    <Modal
      title={
        <ModalTitle
          icon={<IdcardOutlined />}
          title="Hồ sơ khách hàng"
          subtitle={
            customerData?.fullName
              ? `${customerData.fullName}${customerData.phone ? ` · ${customerData.phone}` : ""}`
              : undefined
          }
        />
      }
      open={isOpen}
      onCancel={onClose}
      width={1200}
      centered
      styles={{ body: { paddingTop: 8 } }}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {onContactClick && !isEditing && (
              <Button icon={<PhoneOutlined />} onClick={onContactClick}>
                Ghi nhận tương tác
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            {isEditing ? (
              <>
                <Button onClick={() => setIsEditing(false)} disabled={loading}>
                  Hủy sửa
                </Button>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  onClick={handleSave}
                  loading={loading}
                >
                  Lưu thay đổi
                </Button>
              </>
            ) : (
              <>
                <Button onClick={onClose}>Đóng</Button>
                <Button
                  type="primary"
                  ghost
                  icon={<EditOutlined />}
                  disabled={
                    (loading && !fullDetail) ||
                    customerData.status === "TRANSFERRED"
                  }
                  onClick={() => setIsEditing(true)}
                >
                  Chỉnh sửa hồ sơ
                </Button>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="max-h-[72vh] overflow-y-auto overflow-x-hidden pr-1">
        {/* Banner Loading State */}
        {loading && !fullDetail ? (
          <Card className="mb-4 rounded-xl">
            <Skeleton
              avatar
              active
              paragraph={{ rows: 2 }}
              title={{ width: "40%" }}
            />
          </Card>
        ) : (
          <CustomerBanner
            customerData={customerData}
            renderTime={(date: any) =>
              hasMounted && date
                ? dayjs(date).format("DD/MM/YYYY | HH:mm")
                : "---"
            }
          />
        )}
        <TransferTicket
          transferIn={customerData.transferIn}
          transferOut={customerData.transferOut}
          className="mb-4"
        />
        <Form form={form} layout="vertical">
          <Row gutter={[16, 16]}>
            {/* Cột trái: Thông tin xe */}
            <Col lg={17} md={24} span={24}>
              <Card
                size="small"
                className="rounded-xl"
                title={
                  <span className="text-sm font-semibold text-gray-800">
                    <CarOutlined className="text-blue-700 mr-2" />
                    Thông tin xe & giám định
                    {isEditing && (
                      <span className="ml-2 text-xs font-normal text-amber-600">
                        (đang chỉnh sửa)
                      </span>
                    )}
                  </span>
                }
              >
                {loading && !fullDetail ? (
                  <div className="p-4">
                    <Skeleton active paragraph={{ rows: 12 }} />
                  </div>
                ) : isEditing ? (
                  <div className="animate-in fade-in duration-500">
                    <VehicleFormFields
                      carModels={carModels}
                      notSeenReasons={notSeenReasons}
                      buyReasons={buyReasons}
                      sellReasons={sellReasons}
                      users={users}
                      type={customerData.type}
                    />
                  </div>
                ) : (
                  <div className="animate-in fade-in duration-500">
                    <VehicleView
                      lc={leadCar}
                      carModels={carModels}
                      customerData={customerData}
                    />
                  </div>
                )}
              </Card>
            </Col>

            {/* Cột phải: Timeline */}
            <Col lg={7} md={24} span={24}>
              <Card
                size="small"
                className="rounded-xl lg:sticky lg:top-0"
                title={
                  <span className="text-sm font-semibold text-gray-800">
                    <HistoryOutlined className="text-blue-700 mr-2" />
                    Lịch sử tương tác
                    <span className="ml-2 text-xs font-normal text-gray-500">
                      {customerData.activities?.length || 0}
                    </span>
                  </span>
                }
                styles={{ body: { maxHeight: "60vh", overflowY: "auto" } }}
              >
                {loading && !fullDetail ? (
                  <Skeleton active paragraph={{ rows: 10 }} />
                ) : (
                  <ActivityTimeline activities={customerData.activities} />
                )}
              </Card>
            </Col>
          </Row>
        </Form>
      </div>
    </Modal>
  );
}
