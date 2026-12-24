# Chuyển giao chi nhánh: kế hoạch thực hiện

**Goal:** chuyển khách đóng băng sang chi nhánh khác, giữ nguyên hồ sơ cũ làm bằng chứng.
**Spec:** `docs/superpowers/specs/2026-12-24-chuyen-giao-chi-nhanh-design.md`
**Architecture:** trạng thái `TRANSFERRED` và bảng `CustomerTransfer` (bản chụp) nối hồ sơ cũ với hồ sơ mới.
Quy tắc thuần nằm ở `src/lib/branch-transfer.ts`, có kiểm thử `node --test`.

## Các bước

- [x] Schema: enum `TRANSFERRED`, model `CustomerTransfer`. Xem trước SQL, chưa áp dụng lên máy chủ.
- [x] `src/lib/branch-transfer.ts`: `canTransfer`, `canViewCareLog`, `redactCareLog`, `intakeNote`, `transferNote`.
- [x] `src/lib/transfer-guard.ts`: `assertNotTransferred`, gọi ở mọi hàm ghi hồ sơ khách.
- [x] `src/actions/transfer-actions.ts`: chuyển giao, danh sách chi nhánh nhận, danh sách đã chuyển.
- [x] `assignCustomerAction`: lần phân công đầu của khách chuyển giao bắt buộc có người giới thiệu.
- [x] Báo cáo: `TRANSFERRED` vào nhóm đóng băng. Kiểm tra trùng và quá hạn: bỏ qua `TRANSFERRED`.
- [x] Giao diện: nút và tab ở trang đóng băng, hộp phân công, phiếu chuyển giao ở các màn chi tiết.

## Review Focus

- Hai người cùng bấm chuyển một khách: chỉ một lượt thành công.
- Ghi chú khách có đoạn "[ADMIN DUYỆT ĐÓNG]": không lọt sang chi nhánh nhận.
- Bên nhận gọi thẳng nhật ký của hồ sơ cũ: bị từ chối.
- Chi nhánh nhận đang xử lý đúng khách đó: báo lỗi, không tạo hồ sơ trùng.
- Xóa hồ sơ ở một trong hai bên: bị chặn vì là bằng chứng.
