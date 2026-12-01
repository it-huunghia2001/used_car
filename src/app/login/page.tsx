/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, Loader2, Lock, User } from "lucide-react";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { login } from "@/lib/auth";

// Trang đích sau đăng nhập theo role
function landingFor(role?: string) {
  if (role === "REFERRER" || role === "APPRAISER" || role === "SALE_MANAGER")
    return "/dashboard/referrals/new";
  if (role === "SALES_STAFF" || role === "PURCHASE_STAFF")
    return "/dashboard/staff-dashboard";
  return "/";
}

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{
    username?: string;
    password?: string;
    form?: string;
  }>({});
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: typeof errors = {};
    if (!username.trim()) newErrors.username = "Vui lòng nhập mã số nhân viên";
    if (!password.trim()) newErrors.password = "Vui lòng nhập mật khẩu";
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setLoading(true);
    try {
      const res = await login(username.trim(), password);
      if (res.status === 0) {
        // Tải lại toàn trang để layout server đọc cookie mới
        window.location.href = landingFor((res?.data as any)?.role);
        return; // giữ trạng thái loading cho tới khi chuyển trang
      }
      setErrors({ form: res.message || "Sai tài khoản hoặc mật khẩu" });
    } catch {
      setErrors({ form: "Không thể kết nối máy chủ, vui lòng thử lại" });
    }
    setLoading(false);
  };

  return (
    <div className="min-h-dvh grid lg:grid-cols-[1.1fr_1fr] bg-white">
      {/* Panel thương hiệu (desktop) */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0B1220] p-12 text-white">
        <div
          aria-hidden
          className="absolute -top-40 -right-40 h-[520px] w-[520px] rounded-full bg-[#EB0A1E]/25 blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -bottom-48 -left-32 h-[480px] w-[480px] rounded-full bg-[#1D4ED8]/25 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-white p-1.5">
            <Image
              src="/storage/images/logo-toyota.webp"
              alt="Toyota"
              width={48}
              height={48}
              className="h-full w-full object-contain"
              priority
            />
          </div>
          <div>
            <div className="font-extrabold tracking-wide uppercase">
              Toyota Bình Dương
            </div>
            <div className="text-sm text-white/50">Xe đã qua sử dụng</div>
          </div>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight">
            Quản lý thu mua &amp; bán xe cũ
            <span className="text-[#FF4D5E]"> trên một hệ thống.</span>
          </h2>
          <p className="mt-4 text-white/60 leading-relaxed">
            Tiếp nhận khách giới thiệu, định giá, phân bổ, hợp đồng và báo cáo
            hiệu suất cho từng chi nhánh.
          </p>
        </div>

        <p className="relative text-xs text-white/40">
          © {new Date().getFullYear()} Công ty CP Toyota Bình Dương
        </p>
      </aside>

      {/* Form đăng nhập */}
      <main className="flex items-center justify-center px-5 py-10 bg-[#F5F7FA] lg:bg-white">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8 flex flex-col items-center text-center">
            <Image
              src="/storage/images/logo-toyota.webp"
              alt="Toyota"
              width={64}
              height={64}
              className="h-14 w-auto mb-3"
              priority
            />
            <div className="font-extrabold uppercase tracking-wide text-gray-900">
              Toyota Bình Dương
            </div>
          </div>

          <div className="rounded-2xl bg-white p-7 shadow-[0_10px_40px_-12px_rgba(15,23,42,0.18)] ring-1 ring-gray-100 lg:p-0 lg:shadow-none lg:ring-0">
            <h1 className="text-2xl font-bold text-gray-900">Đăng nhập</h1>
            <p className="text-sm text-gray-500 mt-1 mb-6">
              Sử dụng mã số nhân viên và mật khẩu được cấp.
            </p>

            {errors.form && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
              >
                {errors.form}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="username">Mã số nhân viên</Label>
                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <Input
                    id="username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoFocus
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setErrors((p) => ({ ...p, username: "", form: "" }));
                    }}
                    placeholder="Nhập mã số nhân viên"
                    aria-invalid={!!errors.username}
                    className="h-11 pl-9"
                  />
                </div>
                {errors.username && (
                  <p className="text-xs text-red-600">{errors.username}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Mật khẩu</Label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrors((p) => ({ ...p, password: "", form: "" }));
                    }}
                    placeholder="Nhập mật khẩu"
                    aria-invalid={!!errors.password}
                    className="h-11 pl-9 pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100"
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-600">{errors.password}</p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full h-11 mt-2 text-[15px] font-semibold"
                disabled={loading}
              >
                {loading && <Loader2 className="animate-spin" />}
                {loading ? "Đang đăng nhập..." : "Đăng nhập"}
              </Button>
            </form>

            <p className="text-center text-sm text-gray-500 pt-6">
              Bạn chưa có tài khoản?{" "}
              <Link
                href="/register"
                className="font-medium text-blue-700 hover:underline"
              >
                Đăng ký ngay
              </Link>
            </p>
          </div>

          <p className="lg:hidden text-center text-xs text-gray-400 mt-8">
            © {new Date().getFullYear()} Công ty CP Toyota Bình Dương
          </p>
        </div>
      </main>
    </div>
  );
}
