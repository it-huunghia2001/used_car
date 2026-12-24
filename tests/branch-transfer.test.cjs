// Chạy: node --test tests/
require("ts-node").register({
  transpileOnly: true,
  compilerOptions: { module: "commonjs", moduleResolution: "node" },
});
const test = require("node:test");
const assert = require("node:assert/strict");
const t = require("../src/lib/branch-transfer.ts");

const admin = { role: "ADMIN" };
const global = { role: "SALES_STAFF", isGlobalManager: true, branchId: "B" };
const managerA = { role: "MANAGER", branchId: "A" };
const managerB = { role: "MANAGER", branchId: "B" };

test("chỉ quản lý chi nhánh giao, Admin, quản lý toàn hệ thống được chuyển", () => {
  assert.equal(t.canTransfer(admin, "A"), true);
  assert.equal(t.canTransfer(global, "A"), true);
  assert.equal(t.canTransfer(managerA, "A"), true);
  assert.equal(t.canTransfer(managerB, "A"), false);
  assert.equal(t.canTransfer({ role: "SALES_STAFF", branchId: "A" }, "A"), false);
  assert.equal(t.canTransfer({ role: "MANAGER", branchId: null }, null), false);
});

test("bên nhận không xem được nhật ký hồ sơ đã chuyển", () => {
  const old = { status: "TRANSFERRED", branchId: "A", activities: [1, 2] };
  assert.equal(t.canViewCareLog(managerA, old), true);
  assert.equal(t.canViewCareLog(admin, old), true);
  assert.equal(t.canViewCareLog(managerB, old), false);
  assert.equal(t.canViewCareLog(managerB, { ...old, status: "FROZEN" }), true);
  assert.deepEqual(t.redactCareLog(managerB, [old])[0].activities, []);
  assert.deepEqual(t.redactCareLog(managerA, [old])[0].activities, [1, 2]);
  assert.deepEqual(old.activities, [1, 2]);
});

test("phiếu gửi ra giao diện không lộ mã hồ sơ cũ", () => {
  assert.equal("fromCustomerId" in t.TRANSFER_TICKET_SELECT, false);
});

test("ghi chú nội bộ khi duyệt đóng không lọt sang chi nhánh nhận", () => {
  assert.equal(
    t.intakeNote("Cần xe 7 chỗ\n[ADMIN DUYỆT ĐÓNG]: khách khó -- Lý do: x"),
    "Cần xe 7 chỗ",
  );
  assert.equal(t.intakeNote("null\n[ADMIN DUYỆT ĐÓNG]: x"), null);
  assert.equal(t.intakeNote(null), null);
  assert.equal(t.intakeNote("Gọi sau 17h"), "Gọi sau 17h");
});

test("nội dung chuyển giao đủ thông tin, theo giờ Việt Nam", () => {
  const ticket = {
    kind: "TRANSFER",
    fromBranchName: "Bình Dương",
    toBranchName: "Mỹ Phước",
    transferredByName: "Nguyễn Văn A",
    transferredAt: new Date("2026-12-24T07:35:00Z"),
    reason: "Khách ở gần Mỹ Phước",
    previousStatus: "FROZEN",
    frozenAt: new Date("2026-12-02T01:00:00Z"),
    frozenReason: "Chưa có nhu cầu",
    previousAssigneeName: "Trần B",
    previousReferrerName: "Lê C",
    careCount: 7,
    lastCareAt: null,
  };
  const to = t.transferNote(ticket, "TO");
  for (const s of [
    "Nhận từ Bình Dương", "14:35 24/12/2026", "Nguyễn Văn A",
    "08:00 02/12/2026", "Chưa có nhu cầu", "Trần B", "Lê C",
    "7 lần", "Chưa có", "Khách ở gần Mỹ Phước",
  ]) assert.ok(to.includes(s), s);
  assert.ok(t.transferNote(ticket, "FROM").includes("sang Mỹ Phước"));

  const again = { ...ticket, kind: "RE_REFERRAL" };
  const from = t.transferNote(again, "FROM");
  assert.ok(from.includes("giới thiệu lại tại Mỹ Phước"));
  assert.ok(from.includes("người giới thiệu Nguyễn Văn A"));
  assert.ok(!from.includes("Lý do chuyển"));
  assert.ok(t.transferNote(again, "TO").includes("Từng đóng băng tại Bình Dương"));
});

test("chỉ giới thiệu lại khách đóng băng ở chi nhánh khác, cùng nhóm nhu cầu", () => {
  const old = { status: "FROZEN", branchId: "A", type: "SELL" };
  assert.equal(t.canReRefer(old, { branchId: "B", type: "VALUATION" }), true);
  assert.equal(t.canReRefer(old, { branchId: "A", type: "SELL" }), false);
  assert.equal(t.canReRefer(old, { branchId: "B", type: "BUY" }), false);
  assert.equal(t.canReRefer(old, { branchId: null, type: "SELL" }), false);
  assert.equal(t.canReRefer({ ...old, status: "CONTACTED" }, { branchId: "B", type: "SELL" }), false);
  assert.equal(t.canReRefer({ ...old, branchId: null }, { branchId: "B", type: "SELL" }), false);
});
