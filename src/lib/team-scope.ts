import { Role } from "@prisma/client";

/** Nghiệp vụ: bán hàng (khách type BUY) hoặc thu mua (khách type SELL) */
export type WorkModule = "SALES" | "PURCHASE";

type ScopeUser = {
  id: string;
  role: Role | string;
  branchId?: string | null;
  isGlobalManager?: boolean | null;
};

/**
 * Quản lý chi nhánh (và ADMIN) được xem & thao tác trên khách hàng của nhân viên.
 * ADMIN luôn xem toàn hệ thống.
 */
export function isTeamManager(user: ScopeUser) {
  return user.role === Role.MANAGER || user.role === Role.ADMIN;
}

function seesAllBranches(user: ScopeUser) {
  return user.role === Role.ADMIN || !!user.isGlobalManager;
}

export function isWorkModule(v: unknown): v is WorkModule {
  return v === "SALES" || v === "PURCHASE";
}

/** Loại khách hàng tương ứng nghiệp vụ */
export function customerTypeOf(module: WorkModule) {
  return module === "SALES" ? "BUY" : "SELL";
}

/**
 * Điều kiện lọc người phụ trách (User) mà quản lý được xem:
 * nhân viên đúng nghiệp vụ, cùng chi nhánh (quản lý toàn hệ thống: mọi chi nhánh).
 * Không truyền module: nhân viên của cả hai nghiệp vụ.
 */
export function teamStaffWhere(
  user: ScopeUser,
  module?: WorkModule,
  staffId?: string,
) {
  return {
    role: module
      ? module === "SALES"
        ? Role.SALES_STAFF
        : Role.PURCHASE_STAFF
      : { in: [Role.SALES_STAFF, Role.PURCHASE_STAFF] },
    ...(seesAllBranches(user) ? {} : { branchId: user.branchId }),
    ...(staffId ? { id: staffId } : {}),
  };
}
