import dayjs from "./dayjs";

/** Quy tắc chuyển giao khách đóng băng giữa các chi nhánh (không truy cập DB) */

type Viewer = {
  role: string;
  branchId?: string | null;
  isGlobalManager?: boolean | null;
};

export type TransferTicketData = {
  kind: "TRANSFER" | "RE_REFERRAL";
  fromBranchName: string;
  toBranchName: string;
  transferredByName: string;
  transferredAt: Date | string;
  reason: string;
  previousStatus: string;
  frozenAt: Date | string | null;
  frozenReason: string | null;
  previousAssigneeName: string | null;
  previousReferrerName: string | null;
  careCount: number;
  lastCareAt: Date | string | null;
};

/**
 * Các trường của phiếu được gửi ra giao diện.
 * Cố ý KHÔNG có fromCustomerId: bên nhận không được lần ngược về hồ sơ cũ.
 */
export const TRANSFER_TICKET_SELECT = {
  kind: true,
  fromBranchName: true,
  toBranchId: true,
  toBranchName: true,
  transferredByName: true,
  transferredAt: true,
  reason: true,
  previousStatus: true,
  frozenAt: true,
  frozenReason: true,
  previousAssigneeName: true,
  previousReferrerName: true,
  careCount: true,
  lastCareAt: true,
} as const;

export function hasGlobalAccess(user: Viewer) {
  return user.role === "ADMIN" || !!user.isGlobalManager;
}

/** Quản lý chỉ chuyển khách của chi nhánh mình; Admin / quản lý toàn hệ thống chuyển được tất cả */
export function canTransfer(user: Viewer, branchId: string | null) {
  if (hasGlobalAccess(user)) return true;
  return user.role === "MANAGER" && !!branchId && user.branchId === branchId;
}

/**
 * Khách đang đóng băng ở chi nhánh khác thì được giới thiệu lại như khách mới.
 * Phải cùng nhóm nhu cầu (mua, hoặc bán / đổi / định giá) để không khóa nhầm hồ sơ khác.
 */
export function canReRefer(
  old: { status: string; branchId: string | null; type: string },
  incoming: { branchId?: string | null; type: string },
) {
  return (
    old.status === "FROZEN" &&
    !!old.branchId &&
    !!incoming.branchId &&
    old.branchId !== incoming.branchId &&
    (old.type === "BUY") === (incoming.type === "BUY")
  );
}

/** Nhật ký của hồ sơ đã chuyển giao: chỉ bên giao và Admin được xem */
export function canViewCareLog(
  user: Viewer,
  customer: { status: string; branchId?: string | null },
) {
  if (customer.status !== "TRANSFERRED" || hasGlobalAccess(user)) return true;
  return !!customer.branchId && user.branchId === customer.branchId;
}

/** Bỏ nhật ký khỏi các hồ sơ mà người xem không có quyền */
export function redactCareLog<
  T extends { status: string; branchId?: string | null; activities: unknown[] },
>(user: Viewer, rows: T[]): T[] {
  return rows.map((r) =>
    canViewCareLog(user, r) ? r : { ...r, activities: [] },
  );
}

/** Ghi chú ban đầu của khách, bỏ phần nội bộ được nối thêm khi duyệt đóng hồ sơ */
export function intakeNote(note: string | null | undefined): string | null {
  if (!note) return null;
  const text = note.split("[ADMIN DUYỆT ĐÓNG]")[0].trim();
  return !text || text === "null" ? null : text;
}

export function formatVN(value: Date | string | null | undefined) {
  return value
    ? dayjs(value).tz("Asia/Ho_Chi_Minh").format("HH:mm DD/MM/YYYY")
    : "Chưa có";
}

/** Nội dung ghi vào nhật ký của cả hai hồ sơ */
export function transferNote(t: TransferTicketData, side: "FROM" | "TO") {
  const again = t.kind === "RE_REFERRAL";
  const title = again
    ? side === "FROM"
      ? `[GIỚI THIỆU LẠI] Khách đã được giới thiệu lại tại ${t.toBranchName}.`
      : `[KHÁCH GIỚI THIỆU LẠI] Từng đóng băng tại ${t.fromBranchName}.`
    : side === "FROM"
      ? `[CHUYỂN GIAO] Đã chuyển khách sang ${t.toBranchName}.`
      : `[KHÁCH CHUYỂN GIAO] Nhận từ ${t.fromBranchName}.`;
  return [
    title,
    `Thời điểm: ${formatVN(t.transferredAt)}, ${again ? "người giới thiệu" : "bởi"} ${t.transferredByName}`,
    `Trạng thái trước đó: Đóng băng từ ${formatVN(t.frozenAt)} (${t.frozenReason || "Không rõ lý do"})`,
    `Người phụ trách cũ: ${t.previousAssigneeName || "Chưa giao"}`,
    `Người giới thiệu cũ: ${t.previousReferrerName || "Không rõ"}`,
    `Đã chăm sóc: ${t.careCount} lần, gần nhất: ${formatVN(t.lastCareAt)}`,
    ...(again ? [] : [`Lý do chuyển: ${t.reason}`]),
  ].join("\n");
}
