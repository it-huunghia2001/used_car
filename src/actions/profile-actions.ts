/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
"use server";

import { db } from "@/lib/db";
import { serializeLead } from "@/lib/serialize";
import { getCurrentUser } from "@/lib/session-server"; // Hàm đã tách ở bước trước
import {
  redactCareLog,
  TRANSFER_TICKET_SELECT,
} from "@/lib/branch-transfer";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

export async function getCurrentUserApi() {
  try {
    const payload = await getCurrentUser();
    if (!payload?.id) return null;

    const user = await db.user.findUnique({
      where: { id: payload.id },
      include: {
        branch: true,
        department: true,
        position: true,
      },
    });

    return user;
  } catch (error) {
    console.error("getCurrentUser error:", error);
    return null;
  }
}
export async function updateProfile(values: {
  email?: string;
  password?: string;
  oldPassword?: string;
}) {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, message: "Phiên đăng nhập hết hạn" };

    const updateData: any = {};

    // 1. Nếu đổi Email
    if (values.email) {
      // Kiểm tra xem email mới có trùng với ai khác không (trừ chính mình)
      const existing = await db.user.findFirst({
        where: {
          email: values.email,
          NOT: { id: user.id }, // Cho phép giữ nguyên email cũ của mình
        },
      });
      if (existing)
        return { success: false, message: "Email này đã được sử dụng" };
      updateData.email = values.email;
    }

    // 2. Nếu đổi Mật khẩu
    if (values.password) {
      if (!values.oldPassword)
        return { success: false, message: "Vui lòng nhập mật khẩu cũ" };

      const dbUser = await db.user.findUnique({ where: { id: user.id } });
      const isMatch = await bcrypt.compare(
        values.oldPassword,
        dbUser!.password,
      );

      if (!isMatch)
        return { success: false, message: "Mật khẩu cũ không chính xác" };

      updateData.password = await bcrypt.hash(values.password, 10);

      // ✅ QUAN TRỌNG NHẤT: Tăng version để "đá" các thiết bị khác ra
      updateData.tokenVersion = { increment: 1 };
    }

    if (Object.keys(updateData).length === 0)
      return { success: false, message: "Không có gì thay đổi" };

    await db.user.update({
      where: { id: user.id },
      data: updateData,
    });

    revalidatePath("/dashboard/profile");
    return { success: true, message: "Cập nhật thông tin thành công" };
  } catch (error) {
    console.error("Update profile error:", error);
    return { success: false, message: "Lỗi hệ thống" };
  }
}

export async function getLeadDetail(customerId: string) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      console.log("❌ API Fail: No Session found");
      return null;
    }

    console.log("🔍 Fetching Customer with ID:", customerId);

    const lead = await db.customer.findUnique({
      where: { id: customerId },
      include: {
        carModel: { select: { id: true, name: true } },
        referrer: { select: { id: true, fullName: true, phone: true } },
        assignedTo: { select: { id: true, fullName: true } },
        // Lấy thông tin dòng xe muốn đổi (Trade-in)
        tradeInModel: { select: { id: true, name: true } },
        activities: {
          include: {
            user: { select: { fullName: true, role: true } },
            reason: { select: { content: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        leadCar: true,
        transferIn: { select: TRANSFER_TICKET_SELECT },
        transferOut: { select: TRANSFER_TICKET_SELECT },
        inspectorRef: {
          select: {
            fullName: true,
          },
        },
        // Chú ý: tradeInModelId KHÔNG để vào đây vì nó là trường dữ liệu phẳng
        notSeenReasonRef: {
          select: {
            name: true,
          },
        },
        sellReason: {
          select: {
            name: true,
          },
        },
        buyReason: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!lead) {
      console.log(
        "❌ API Fail: No record found in Database for ID:",
        customerId,
      );
      return null;
    }

    console.log("✅ DB Found data, serializing...");

    // Lưu ý: Trường tradeInModelId sẽ tự động có sẵn trong object 'lead'
    // mà không cần phải khai báo trong 'include'
    return serializeLead(redactCareLog(session, [lead])[0]);
  } catch (error) {
    console.error("🔥 Critical Error in getLeadDetail:", error);
    return null;
  }
}
