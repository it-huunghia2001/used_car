import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";

export const TRANSFERRED_LOCK_MESSAGE =
  "Khách đã được chi nhánh khác tiếp nhận. Hồ sơ này chỉ còn để tra cứu và không thể thay đổi.";

/** Hồ sơ đã chuyển giao là bằng chứng đối chiếu: mọi thao tác ghi đều phải bị chặn */
export async function assertNotTransferred(
  client: PrismaClient | Prisma.TransactionClient,
  customerId: string,
) {
  const c = await client.customer.findUnique({
    where: { id: customerId },
    select: { status: true },
  });
  if (c?.status === "TRANSFERRED") throw new Error(TRANSFERRED_LOCK_MESSAGE);
}
