import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { transferNote, type TransferTicketData } from "@/lib/branch-transfer";
import { runInBackground, sendMail } from "@/lib/mail-service";
import { sendFirebasePush } from "@/lib/push-service";
import { reReferralEmailTemplate } from "@/lib/mail-templates";

/** Lỗi nghiệp vụ: thông điệp được phép hiển thị cho người dùng */
export class TransferError extends Error {}

/** Dữ liệu cần đọc từ hồ sơ cũ để chụp vào phiếu */
export const FROZEN_SNAPSHOT_INCLUDE = {
  branch: { select: { name: true } },
  assignedTo: { select: { fullName: true, username: true } },
  referrer: { select: { fullName: true, username: true } },
  activities: {
    where: { status: "FROZEN" },
    orderBy: { createdAt: "desc" },
    take: 1,
    include: { reason: { select: { content: true } } },
  },
} satisfies Prisma.CustomerInclude;

type FrozenCustomer = Prisma.CustomerGetPayload<{
  include: typeof FROZEN_SNAPSHOT_INCLUDE;
}>;

export function snapshotFrozen(old: FrozenCustomer) {
  const frozen = old.activities[0];
  return {
    previousStatus: old.status,
    frozenAt: old.lastFrozenAt ?? frozen?.createdAt ?? null,
    frozenReason: frozen?.reason?.content || "Quá hạn xử lý",
    previousAssigneeId: old.assignedToId,
    previousAssigneeName:
      old.assignedTo?.fullName || old.assignedTo?.username || null,
    previousReferrerId: old.referrerId,
    previousReferrerName:
      old.referrer.fullName || old.referrer.username || null,
    careCount: old.contactCount,
    lastCareAt: old.lastContactAt,
  };
}

/** Giành quyền khóa hồ sơ: hai người cùng thao tác thì chỉ một lượt thành công */
export async function claimFrozen(
  tx: Prisma.TransactionClient,
  old: { id: string; branchId: string | null },
) {
  const claimed = await tx.customer.updateMany({
    where: { id: old.id, status: "FROZEN", branchId: old.branchId },
    data: { status: "TRANSFERRED" },
  });
  if (claimed.count !== 1)
    throw new TransferError(
      "Hồ sơ không còn ở trạng thái đóng băng. Vui lòng tải lại và thử lại.",
    );
}

type TicketInput = Omit<
  Prisma.CustomerTransferUncheckedCreateInput,
  "id" | "fromCustomerId" | "toCustomerId"
> &
  TransferTicketData;

/** Lưu phiếu, ghi nhật ký hồ sơ cũ và hủy các công việc còn chờ của hồ sơ cũ */
export async function saveTicket(
  tx: Prisma.TransactionClient,
  ticket: TicketInput,
  fromCustomerId: string,
  toCustomerId: string | null,
) {
  await tx.customerTransfer.create({
    data: { ...ticket, fromCustomerId, toCustomerId },
  });
  await tx.leadActivity.create({
    data: {
      customerId: fromCustomerId,
      status: "TRANSFERRED",
      note: transferNote(ticket, "FROM"),
      createdById: ticket.transferredById,
      createdAt: ticket.transferredAt as Date,
    },
  });
  await tx.task.updateMany({
    where: { customerId: fromCustomerId, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
}

/**
 * Khách đóng băng ở chi nhánh khác vừa được giới thiệu lại:
 * khóa các hồ sơ cũ và gắn phiếu tóm tắt vào hồ sơ mới.
 */
export async function lockReReferred(
  tx: Prisma.TransactionClient,
  input: {
    frozenIds: string[];
    toCustomerId: string;
    toBranchId: string;
    referrerId: string;
  },
) {
  if (input.frozenIds.length === 0) return [];

  const [olds, toBranch, referrer, linked] = await Promise.all([
    tx.customer.findMany({
      where: { id: { in: input.frozenIds } },
      include: FROZEN_SNAPSHOT_INCLUDE,
      orderBy: { lastFrozenAt: "desc" },
    }),
    tx.branch.findUniqueOrThrow({
      where: { id: input.toBranchId },
      select: { name: true },
    }),
    tx.user.findUniqueOrThrow({
      where: { id: input.referrerId },
      select: { fullName: true, username: true },
    }),
    tx.customerTransfer.findUnique({
      where: { toCustomerId: input.toCustomerId },
      select: { id: true },
    }),
  ]);

  const now = new Date();
  const locked: { ticket: TicketInput; customerName: string }[] = [];
  // Mỗi hồ sơ mới chỉ gắn một phiếu; hồ sơ cũ nào cũng có phiếu riêng
  let canLink = !linked;
  for (const old of olds) {
    await claimFrozen(tx, old);
    const toBranchName = toBranch.name.trim();
    const ticket: TicketInput = {
      kind: "RE_REFERRAL",
      fromBranchId: old.branchId!,
      fromBranchName: old.branch!.name.trim(),
      toBranchId: input.toBranchId,
      toBranchName,
      transferredById: input.referrerId,
      transferredByName: referrer.fullName || referrer.username,
      transferredAt: now,
      reason: `Khách được giới thiệu lại tại ${toBranchName}`,
      ...snapshotFrozen(old),
    };
    await saveTicket(tx, ticket, old.id, canLink ? input.toCustomerId : null);
    if (canLink) {
      await tx.leadActivity.create({
        data: {
          customerId: input.toCustomerId,
          status: "NEW",
          note: transferNote(ticket, "TO"),
          createdById: input.referrerId,
          createdAt: now,
        },
      });
      canLink = false;
    }
    locked.push({ ticket, customerName: old.fullName });
  }
  return locked;
}

/** Báo cho quản lý chi nhánh cũ rằng khách đã được giới thiệu ở nơi khác */
export function notifyReReferred(
  locked: Awaited<ReturnType<typeof lockReReferred>>,
) {
  if (locked.length === 0) return;
  runInBackground("thông báo giới thiệu lại khách đóng băng", async () => {
    for (const { ticket, customerName } of locked) {
      const managers = await db.user.findMany({
        where: { branchId: ticket.fromBranchId, role: "MANAGER", active: true },
        select: { id: true, email: true },
      });
      if (managers.length === 0) continue;
      await Promise.allSettled([
        sendFirebasePush({
          userIds: managers.map((m) => m.id),
          title: "KHÁCH ĐÓNG BĂNG ĐƯỢC GIỚI THIỆU LẠI",
          body: `${customerName} đã được giới thiệu tại ${ticket.toBranchName}. Hồ sơ cũ đã khóa.`,
          url: "/dashboard/frozen-leads",
        }),
        sendMail({
          to: managers.map((m) => m.email),
          subject: `[GIỚI THIỆU LẠI] Khách ${customerName.toUpperCase()} đã sang ${ticket.toBranchName}`,
          html: reReferralEmailTemplate({
            customerName,
            toBranchName: ticket.toBranchName,
            summary: transferNote(ticket, "FROM"),
          }),
        }),
      ]);
    }
  });
}
