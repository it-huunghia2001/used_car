"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session-server";
import { runInBackground, sendMail } from "@/lib/mail-service";
import { sendFirebasePush } from "@/lib/push-service";
import { branchTransferEmailTemplate } from "@/lib/mail-templates";
import { getReferralTypeLabel } from "@/lib/utils";
import {
  canTransfer,
  hasGlobalAccess,
  intakeNote,
  transferNote,
  TRANSFER_TICKET_SELECT,
} from "@/lib/branch-transfer";

const MAX_REASON = 1000;

/** Lỗi nghiệp vụ: thông điệp được phép hiển thị cho người dùng */
class TransferError extends Error {}

const json = (v: Prisma.JsonValue | null) =>
  v === null ? undefined : (v as Prisma.InputJsonValue);

/** Các chi nhánh có thể nhận khách, kèm tên quản lý sẽ tiếp nhận */
export async function getTransferBranchesAction() {
  const auth = await getCurrentUser();
  if (!auth || (auth.role !== "MANAGER" && !hasGlobalAccess(auth))) return [];

  const branches = await db.branch.findMany({
    select: {
      id: true,
      name: true,
      users: {
        where: { role: "MANAGER", active: true },
        select: { fullName: true, username: true },
      },
    },
    orderBy: { name: "asc" },
  });
  return branches.map((b) => ({
    id: b.id,
    name: b.name.trim(),
    managers: b.users.map((u) => u.fullName || u.username),
  }));
}

/**
 * Chuyển khách đóng băng sang chi nhánh khác:
 * hồ sơ cũ được khóa lại để đối chiếu, chi nhánh nhận có một hồ sơ mới chưa phân công.
 */
export async function transferCustomerAction(input: {
  customerId: string;
  toBranchId: string;
  reason: string;
}) {
  const auth = await getCurrentUser();
  if (!auth) return { success: false, error: "Phiên đăng nhập hết hạn." };

  const customerId = String(input?.customerId || "");
  const toBranchId = String(input?.toBranchId || "");
  const reason = String(input?.reason || "").trim();
  if (!customerId || !toBranchId)
    return { success: false, error: "Vui lòng chọn chi nhánh nhận." };
  if (!reason)
    return { success: false, error: "Vui lòng nhập lý do chuyển giao." };
  if (reason.length > MAX_REASON)
    return { success: false, error: `Lý do tối đa ${MAX_REASON} ký tự.` };

  try {
    const result = await db.$transaction(
      async (tx) => {
        const old = await tx.customer.findUnique({
          where: { id: customerId },
          include: {
            branch: { select: { name: true } },
            assignedTo: { select: { fullName: true, username: true } },
            referrer: { select: { fullName: true, username: true } },
            leadCar: true,
            activities: {
              where: { status: "FROZEN" },
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { reason: { select: { content: true } } },
            },
          },
        });
        if (!old) throw new TransferError("Không tìm thấy khách hàng.");
        if (!canTransfer(auth, old.branchId))
          throw new TransferError(
            "Bạn chỉ được chuyển khách thuộc chi nhánh mình quản lý.",
          );
        if (!old.branchId || !old.branch)
          throw new TransferError("Hồ sơ chưa thuộc chi nhánh nào.");
        if (old.branchId === toBranchId)
          throw new TransferError("Chi nhánh nhận phải khác chi nhánh hiện tại.");

        const toBranch = await tx.branch.findUnique({
          where: { id: toBranchId },
          select: {
            name: true,
            users: {
              where: { role: "MANAGER", active: true },
              select: { id: true, email: true },
            },
          },
        });
        if (!toBranch) throw new TransferError("Chi nhánh nhận không tồn tại.");
        if (toBranch.users.length === 0)
          throw new TransferError(
            "Chi nhánh nhận chưa có quản lý để tiếp nhận khách.",
          );

        // Chi nhánh nhận đang chăm sóc đúng khách này thì không tạo hồ sơ trùng
        const phones = [old.phone, old.phone2].filter(Boolean) as string[];
        const duplicate = await tx.customer.findFirst({
          where: {
            branchId: toBranchId,
            type: old.type === "BUY" ? "BUY" : { not: "BUY" },
            status: {
              notIn: ["DEAL_DONE", "CANCELLED", "LOSE", "FROZEN", "TRANSFERRED"],
            },
            OR: [{ phone: { in: phones } }, { phone2: { in: phones } }],
          },
          select: { id: true },
        });
        if (duplicate)
          throw new TransferError(
            "Chi nhánh nhận đang xử lý khách có cùng số điện thoại này.",
          );

        // Giành quyền xử lý: hai người cùng bấm thì chỉ một lượt thành công
        const claimed = await tx.customer.updateMany({
          where: { id: customerId, status: "FROZEN", branchId: old.branchId },
          data: { status: "TRANSFERRED" },
        });
        if (claimed.count !== 1)
          throw new TransferError(
            "Hồ sơ không còn ở trạng thái đóng băng. Vui lòng tải lại danh sách.",
          );

        const now = new Date();
        const ticket = {
          fromBranchId: old.branchId,
          fromBranchName: old.branch.name.trim(),
          toBranchId,
          toBranchName: toBranch.name.trim(),
          transferredById: auth.id,
          transferredByName: auth.fullName || auth.username,
          transferredAt: now,
          reason,
          previousStatus: old.status,
          frozenAt: old.lastFrozenAt ?? old.activities[0]?.createdAt ?? null,
          frozenReason: old.activities[0]?.reason?.content || "Quá hạn xử lý",
          previousAssigneeId: old.assignedToId,
          previousAssigneeName:
            old.assignedTo?.fullName || old.assignedTo?.username || null,
          previousReferrerId: old.referrerId,
          previousReferrerName:
            old.referrer.fullName || old.referrer.username || null,
          careCount: old.contactCount,
          lastCareAt: old.lastContactAt,
        };

        // Thông số xe được chép sang; số hợp đồng, giá chốt, ghi chú nội bộ thì không
        const car = old.leadCar;
        const created = await tx.customer.create({
          data: {
            status: "NEW",
            type: old.type,
            source: old.source,
            branchId: toBranchId,
            // Tạm ghi người chuyển; quản lý bên nhận bắt buộc chọn lại khi phân công
            referrerId: auth.id,
            referralDate: now,
            fullName: old.fullName,
            phone: old.phone,
            phone2: old.phone2,
            province: old.province,
            address: old.address,
            carModelId: old.carModelId,
            tradeInModelId: old.tradeInModelId,
            licensePlate: old.licensePlate,
            carYear: old.carYear,
            expectedPrice: old.expectedPrice,
            budget: old.budget,
            note: intakeNote(old.note),
            carImages: json(old.carImages),
            documents: json(old.documents),
            buyReasonId: old.buyReasonId,
            sellReasonId: old.sellReasonId,
            ...(car && {
              leadCar: {
                create: {
                  modelName: car.modelName,
                  grade: car.grade,
                  color: car.color,
                  interiorColor: car.interiorColor,
                  source: car.source,
                  year: car.year,
                  vin: car.vin,
                  engineNumber: car.engineNumber,
                  licensePlate: car.licensePlate,
                  odo: car.odo,
                  description: car.description,
                  transmission: car.transmission,
                  fuelType: car.fuelType,
                  driveTrain: car.driveTrain,
                  engineSize: car.engineSize,
                  carType: car.carType,
                  origin: car.origin,
                  ownerType: car.ownerType,
                  seats: car.seats,
                  features: json(car.features),
                  insuranceregistrationDeadline:
                    car.insuranceregistrationDeadline,
                  registrationDeadline: car.registrationDeadline,
                  insuranceTNDS: car.insuranceTNDS,
                  insuranceTNDSDeadline: car.insuranceTNDSDeadline,
                  insuranceVC: car.insuranceVC,
                  insuranceVCCorp: car.insuranceVCCorp,
                  insuranceDSCorp: car.insuranceDSCorp,
                  insuranceVCDeadline: car.insuranceVCDeadline,
                  insuranceDeadline: car.insuranceDeadline,
                  hasFine: car.hasFine,
                  fineNote: car.fineNote,
                  expectedPrice: car.expectedPrice,
                  tradeInModel: car.tradeInModel,
                  carModelId: car.carModelId,
                  images: json(car.images),
                },
              },
            }),
            activities: {
              create: {
                status: "NEW",
                note: transferNote(ticket, "TO"),
                createdById: auth.id,
                createdAt: now,
              },
            },
          },
          select: { id: true },
        });

        await tx.customerTransfer.create({
          data: {
            ...ticket,
            fromCustomerId: customerId,
            toCustomerId: created.id,
          },
        });
        await tx.leadActivity.create({
          data: {
            customerId,
            status: "TRANSFERRED",
            note: transferNote(ticket, "FROM"),
            createdById: auth.id,
            createdAt: now,
          },
        });
        await tx.task.updateMany({
          where: { customerId, status: "PENDING" },
          data: { status: "CANCELLED" },
        });

        return {
          ticket,
          managers: toBranch.users,
          customerName: old.fullName,
          customerPhone: old.phone,
          type: old.type,
        };
      },
      { timeout: 20000 },
    );

    runInBackground("thông báo chuyển giao chi nhánh", () =>
      Promise.allSettled([
        sendFirebasePush({
          userIds: result.managers.map((m) => m.id),
          title: "KHÁCH CHUYỂN GIAO",
          body: `${result.ticket.fromBranchName} chuyển khách ${result.customerName}. Vui lòng phân công.`,
          url: "/dashboard/customers",
        }),
        sendMail({
          to: result.managers.map((m) => m.email),
          subject: `[CHUYỂN GIAO] Khách hàng ${result.customerName.toUpperCase()} từ ${result.ticket.fromBranchName}`,
          html: branchTransferEmailTemplate({
            customerName: result.customerName,
            customerPhone: result.customerPhone,
            typeLabel: getReferralTypeLabel(result.type),
            summary: transferNote(result.ticket, "TO"),
          }),
        }),
      ]),
    );

    revalidatePath("/dashboard/frozen-leads");
    revalidatePath("/dashboard/customers");
    revalidatePath("/dashboard/lead");
    return { success: true, toBranchName: result.ticket.toBranchName };
  } catch (error) {
    if (error instanceof TransferError)
      return { success: false, error: error.message };
    console.error("transferCustomerAction error:", error);
    return { success: false, error: "Không thể chuyển giao. Vui lòng thử lại." };
  }
}

/** Các hồ sơ chi nhánh mình đã chuyển đi (Admin: mọi chi nhánh) */
export async function getTransferredLeadsAction(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const auth = await getCurrentUser();
  if (!auth) throw new Error("Phiên đăng nhập hết hạn");
  const isGlobal = hasGlobalAccess(auth);
  if (!isGlobal && (auth.role !== "MANAGER" || !auth.branchId))
    return { data: [], total: 0 };

  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 10));
  const search = params.search?.trim();

  const where: Prisma.CustomerTransferWhereInput = {
    ...(isGlobal ? {} : { fromBranchId: auth.branchId! }),
    ...(search && {
      fromCustomer: {
        OR: [
          { fullName: { contains: search } },
          { phone: { contains: search } },
          { licensePlate: { contains: search } },
          { leadCar: { licensePlate: { contains: search } } },
        ],
      },
    }),
  };

  const [rows, total] = await Promise.all([
    db.customerTransfer.findMany({
      where,
      select: {
        id: true,
        ...TRANSFER_TICKET_SELECT,
        fromCustomer: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            type: true,
            licensePlate: true,
            note: true,
            carModel: { select: { name: true } },
          },
        },
      },
      orderBy: { transferredAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.customerTransfer.count({ where }),
  ]);
  return { data: rows, total };
}
