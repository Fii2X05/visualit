import type { AnalysisReport, Layer, LayerId, Status } from "./lib/types";
import { withDemo } from "./demo/samples";

export const LAYERS: Layer[] = [
  { id: "presentation", name: "Presentation", icon: "layout", color: "#4f46e5", tint: "#eef0ff" },
  { id: "coordination", name: "Coordination", icon: "branch", color: "#0f766e", tint: "#e6f5f3" },
  { id: "services", name: "Services", icon: "server", color: "#0369a1", tint: "#e7f2fa" },
  { id: "persistence", name: "Persistence", icon: "database", color: "#7e22ce", tint: "#f4ebfc" },
];

export const LAYER_BY_ID = Object.fromEntries(LAYERS.map((l) => [l.id, l])) as Record<LayerId, Layer>;

/* Full class strings so Tailwind can detect them. */
export const STATUS_META: Record<
  Status,
  { label: string; icon: "check" | "alert"; text: string; soft: string; line: string; solid: string }
> = {
  ok: { label: "Sehat", icon: "check", text: "text-ok", soft: "bg-ok-soft", line: "border-ok-line", solid: "bg-ok" },
  warn: { label: "Perlu ditinjau", icon: "alert", text: "text-warn", soft: "bg-warn-soft", line: "border-warn-line", solid: "bg-warn" },
  risk: { label: "Control Gap", icon: "alert", text: "text-risk", soft: "bg-risk-soft", line: "border-risk-line", solid: "bg-alert" },
};

export const TAG_STYLE: Record<"Auth" | "Log" | "DB", string> = {
  Auth: "border-sky-200 bg-sky-50 text-sky-800",
  Log: "border-slate-200 bg-slate-100 text-slate-700",
  DB: "border-violet-200 bg-violet-50 text-violet-800",
};

/* ------------------------------------------------------------------ *
 * Sample report (used when running outside Tauri, or before the first
 * project is opened). Shape matches the real `analyze_project` output.
 * ------------------------------------------------------------------ */

export const DEMO_PROJECT_PATH = "C:/Projects/customer-portal";

export const SAMPLE_REPORT: AnalysisReport = {
  projectPath: DEMO_PROJECT_PATH,
  scannedAt: new Date().toISOString(),
  durationMs: 1840,
  scannedFiles: 142,
  nodes: withDemo([
    {
      id: "profile-view", className: "ProfileView", method: "render", layer: "presentation", kind: "Blade View",
      file: "resources/views/profile/edit.blade.php", line: 12, tags: [], dbMutations: 0, hasControlGap: false,
      finding: {
        title: "Kesalahan dari API tidak ditangani",
        summary: "Jika pengambilan profil gagal, halaman tetap menampilkan data lama tanpa pemberitahuan.",
        impact: "Pengguna bisa mengira data mereka sudah terbaru padahal tidak.",
        fix: "Tampilkan status error yang jelas dan tombol untuk mencoba lagi.",
      },
      owner: "Tim Frontend", complexity: 14, changed: "2 hari lalu",
    },
    {
      id: "login-form", className: "LoginForm", method: "submit", layer: "presentation", kind: "Livewire Component",
      file: "app/Livewire/LoginForm.php", line: 31, tags: ["Auth"], dbMutations: 0, hasControlGap: false,
      owner: "Tim Frontend", complexity: 6, changed: "5 hari lalu",
    },
    {
      id: "dashboard", className: "Dashboard", method: "index", layer: "presentation", kind: "Blade View",
      file: "resources/views/dashboard.blade.php", line: 4, tags: [], dbMutations: 0, hasControlGap: false,
      owner: "Tim Frontend", complexity: 9, changed: "1 hari lalu",
    },
    {
      id: "checkout-view", className: "Checkout", method: "place", layer: "presentation", kind: "Livewire Component",
      file: "app/Livewire/Checkout.php", line: 58, tags: [], dbMutations: 0, hasControlGap: false,
      owner: "Tim Frontend", complexity: 8, changed: "3 hari lalu",
    },
    {
      id: "auth-controller", className: "AuthController", method: "login", layer: "coordination", kind: "REST Controller",
      file: "app/Http/Controllers/AuthController.php", line: 42, tags: ["Auth", "Log"], dbMutations: 0, hasControlGap: true,
      finding: {
        title: "Tidak ada pembatasan percobaan login",
        summary: "Endpoint login menerima percobaan tanpa batas dari satu alamat IP.",
        impact: "Memudahkan serangan brute force terhadap akun pengguna.",
        fix: "Pasang middleware throttle:5,1 pada route login.",
      },
      owner: "Backend Platform", complexity: 11, changed: "3 hari lalu",
    },
    {
      id: "user-controller", className: "UserController", method: "update", layer: "coordination", kind: "REST Controller",
      file: "app/Http/Controllers/UserController.php", line: 84, tags: ["DB"], dbMutations: 1, hasControlGap: true,
      finding: {
        title: "Mass assignment pada pembaruan profil",
        summary: "Properti pengguna dapat diubah tanpa validasi eksplisit pada endpoint pembaruan profil.",
        impact: "Pengguna bisa mengubah field sensitif seperti role atau is_admin hanya dengan mengirim field tersebut.",
        fix: "Ambil hanya field yang diizinkan dengan $request->validated() sebelum menyimpan.",
      },
      owner: "Backend Platform", complexity: 18, changed: "2 hari lalu",
    },
    {
      id: "order-controller", className: "OrderController", method: "store", layer: "coordination", kind: "REST Controller",
      file: "app/Http/Controllers/OrderController.php", line: 27, tags: ["DB", "Log"], dbMutations: 1, hasControlGap: false,
      owner: "Backend Platform", complexity: 10, changed: "2 hari lalu",
    },
    {
      id: "report-controller", className: "ReportController", method: "export", layer: "coordination", kind: "REST Controller",
      file: "app/Http/Controllers/ReportController.php", line: 19, tags: ["Log"], dbMutations: 0, hasControlGap: false,
      owner: "Backend Platform", complexity: 8, changed: "1 minggu lalu",
    },
    {
      id: "auth-service", className: "AuthService", method: "attempt", layer: "services", kind: "Domain Service",
      file: "app/Services/AuthService.php", line: 22, tags: ["Auth", "Log"], dbMutations: 0, hasControlGap: false,
      owner: "Backend Platform", complexity: 7, changed: "1 minggu lalu",
    },
    {
      id: "user-service-update", className: "UserService", method: "updateProfile", layer: "services", kind: "Domain Service",
      file: "app/Services/UserService.php", line: 37, tags: ["DB"], dbMutations: 1, hasControlGap: false,
      owner: "Backend Platform", complexity: 9, changed: "4 hari lalu",
    },
    {
      id: "user-service-list", className: "UserService", method: "listAll", layer: "services", kind: "Domain Service",
      file: "app/Services/UserService.php", line: 52, tags: ["DB"], dbMutations: 0, hasControlGap: true,
      finding: {
        title: "Daftar pengguna diambil tanpa batas",
        summary: "Seluruh data pengguna diambil sekaligus tanpa paginasi.",
        impact: "Respons menjadi lambat dan membebani database seiring bertambahnya jumlah pengguna.",
        fix: "Gunakan paginate() dengan jumlah baris per halaman yang dibatasi.",
      },
      owner: "Backend Platform", complexity: 15, changed: "4 hari lalu",
    },
    {
      id: "order-service", className: "OrderService", method: "place", layer: "services", kind: "Domain Service",
      file: "app/Services/OrderService.php", line: 41, tags: ["DB", "Log"], dbMutations: 2, hasControlGap: true,
      finding: {
        title: "Pesanan disimpan tanpa transaksi",
        summary: "Pesanan dan item-itemnya disimpan terpisah tanpa DB::transaction().",
        impact: "Jika penyimpanan item gagal, pesanan tanpa item tetap tersimpan di database.",
        fix: "Bungkus kedua penyimpanan dalam DB::transaction().",
      },
      owner: "Backend Platform", complexity: 13, changed: "6 hari lalu",
    },
    {
      id: "mail-service", className: "MailService", method: "send", layer: "services", kind: "External Service",
      file: "app/Services/MailService.php", line: 15, tags: [], dbMutations: 0, hasControlGap: false,
      owner: "Tim Platform", complexity: 5, changed: "2 minggu lalu",
    },
    {
      id: "user-model", className: "User", method: null, layer: "persistence", kind: "Eloquent Model",
      file: "app/Models/User.php", line: 12, tags: ["Auth", "DB"], dbMutations: 0, hasControlGap: true,
      finding: {
        title: "Kata sandi ikut muncul di respons JSON",
        summary: "Atribut kata sandi tidak disembunyikan saat model diubah menjadi JSON.",
        impact: "Hash kata sandi bisa ikut bocor lewat API.",
        fix: "Tambahkan $hidden = ['password'] pada model.",
      },
      owner: "Tim Data", complexity: 12, changed: "6 hari lalu",
    },
    {
      id: "session-store", className: "SessionStore", method: "put", layer: "persistence", kind: "Redis Adapter",
      file: "app/Support/SessionStore.php", line: 18, tags: ["Auth"], dbMutations: 0, hasControlGap: false,
      owner: "Tim Platform", complexity: 4, changed: "3 minggu lalu",
    },
    {
      id: "order-model", className: "Order", method: null, layer: "persistence", kind: "Eloquent Model",
      file: "app/Models/Order.php", line: 33, tags: ["DB"], dbMutations: 1, hasControlGap: false,
      owner: "Tim Data", complexity: 6, changed: "1 minggu lalu",
    },
    {
      id: "audit-log", className: "AuditLog", method: "write", layer: "persistence", kind: "Eloquent Model",
      file: "app/Models/AuditLog.php", line: 9, tags: ["Log", "DB"], dbMutations: 1, hasControlGap: false,
      owner: "Tim Data", complexity: 3, changed: "2 bulan lalu",
    },
  ]),
  edges: [
    { from: "login-form", to: "auth-controller", kind: "call" },
    { from: "profile-view", to: "user-controller", kind: "call" },
    { from: "dashboard", to: "report-controller", kind: "call" },
    { from: "checkout-view", to: "order-controller", kind: "call" },
    { from: "auth-controller", to: "auth-service", kind: "call" },
    { from: "auth-controller", to: "audit-log", kind: "call" },
    { from: "user-controller", to: "user-service-update", kind: "call" },
    { from: "report-controller", to: "user-service-list", kind: "call" },
    { from: "order-controller", to: "order-service", kind: "call" },
    { from: "auth-service", to: "session-store", kind: "call" },
    { from: "auth-service", to: "user-model", kind: "db" },
    { from: "user-service-update", to: "user-model", kind: "db" },
    { from: "user-service-list", to: "user-model", kind: "db" },
    { from: "order-service", to: "order-model", kind: "db" },
    { from: "order-service", to: "mail-service", kind: "call" },
  ],
};
