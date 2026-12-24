# Chuyển giao khách đóng băng sang chi nhánh khác

**Trạng thái:** đã được duyệt ngày 24/12/2026.

## Mục đích

Chi nhánh khác tiếp tục khai thác khách đã đóng băng, trong khi chi nhánh giao vẫn giữ nguyên
lịch sử chăm sóc để đối chiếu khi có tranh chấp.

## Các hướng đã cân nhắc

- **Khóa hồ sơ cũ, tạo hồ sơ mới có liên kết (đã chọn):** lịch sử hai bên tách bạch. Đổi lại, tổng
  toàn hệ thống đếm hai hồ sơ cho một khách.
- **Chỉ đổi chi nhánh trên hồ sơ cũ:** đơn giản, nhưng bên giao mất hồ sơ và số liệu.

## Quy tắc

1. Chỉ khách `FROZEN` được chuyển. MANAGER chuyển khách của chi nhánh mình; ADMIN và quản lý toàn
   hệ thống chuyển được tất cả. Bắt buộc chọn chi nhánh khác và nhập lý do.
2. Hồ sơ cũ sang trạng thái `TRANSFERRED`, giữ nguyên nhật ký, người phụ trách, người giới thiệu.
   Không rã băng, sửa, phân công, xóa hay chuyển lần hai.
3. Hồ sơ mới: `NEW`, thuộc chi nhánh nhận, chưa có người phụ trách, chép thông tin khách và xe.
4. Quản lý bên nhận phải chọn cả người giới thiệu và người phụ trách. Hạn xử lý tính từ lúc phân công.
5. Phiếu chuyển giao là bản chụp bất biến: thời điểm, người chuyển, hai chi nhánh, trạng thái trước,
   ngày và lý do đóng băng, người phụ trách và giới thiệu cũ, số lần chăm sóc, lần gần nhất, lý do chuyển.
6. Bên nhận chỉ xem phiếu tóm tắt. Nhật ký chi tiết của hồ sơ cũ chỉ bên giao và Admin xem.
7. Hồ sơ `TRANSFERRED` không chặn kiểm tra trùng SĐT hoặc biển số.
8. Báo cáo: bên giao tính vào nhóm đóng băng, bên nhận tính là khách mới.
9. Quản lý bên nhận được báo qua email và thông báo đẩy.

## Ngoài phạm vi

Từ chối hoặc trả lại khách, chuyển hàng loạt.

## Ràng buộc

`DATABASE_URL` trỏ tới cơ sở dữ liệu dùng chung trên máy chủ. Chỉ thay đổi cấu trúc khi người dùng đồng ý.
