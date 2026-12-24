# Giới thiệu lại khách đóng băng từ chi nhánh khác

**Trạng thái:** đã được duyệt ngày 24/12/2026. Mở rộng `2026-12-24-chuyen-giao-chi-nhanh-design.md`.

## Mục đích

Không bỏ phí khách đã nguội, tránh hai chi nhánh cùng chăm một khách, vẫn giữ bằng chứng ở chi nhánh cũ.

## Các hướng đã cân nhắc

- **Cho giới thiệu lại ngay khi đóng băng (đã chọn):** đơn giản, chi nhánh cũ được báo và còn hồ sơ đối chiếu.
- **Chờ 30 ngày hoặc chờ quản lý cũ duyệt:** chi nhánh cũ có quyền ưu tiên, nhưng chậm và thêm bước.

## Quy tắc

1. Áp dụng cho trang giới thiệu và nút nhân viên tự thêm khách, khi khách trùng đang `FROZEN` ở chi nhánh
   khác và cùng nhóm nhu cầu (mua, hoặc bán/đổi/định giá).
2. Tạo hồ sơ mới, phân bổ như khách mới. Hồ sơ cũ khóa vĩnh viễn (`TRANSFERRED`) kèm phiếu loại `RE_REFERRAL`.
3. Bên mới chỉ xem phiếu tóm tắt; nhật ký chi tiết chỉ bên cũ và Admin xem.
4. Quản lý chi nhánh cũ nhận email và thông báo đẩy.
5. Cùng chi nhánh: giữ như cũ, thông báo rõ là cần nhờ quản lý rã băng.
6. Khách đóng băng lại ở chi nhánh mới thì chi nhánh cũ được giới thiệu lại theo đúng quy tắc này.
7. Nhiều hồ sơ cũ cùng trùng: khóa tất cả, chỉ phiếu đầu tiên gắn với hồ sơ mới.
