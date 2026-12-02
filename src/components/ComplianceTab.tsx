import React, { useState } from "react";
import { type GraphNode } from "../lib/types";

interface ComplianceTabProps {
  projectName: string;
  nodes: GraphNode[];
}

export const ComplianceTab: React.FC<ComplianceTabProps> = ({ projectName, nodes }) => {
  const [framework, setFramework] = useState<"iso27001" | "cobit2019">("iso27001");

  const mutationNodes = nodes.filter((n) => n.dbMutations > 0 || n.tags.includes("DB"));
  const missingAuthCount = mutationNodes.filter((n) => !n.tags.includes("Auth")).length;
  const missingLogCount = mutationNodes.filter((n) => !n.tags.includes("Log")).length;
  const persistenceCount = nodes.filter((n) => n.layer === "persistence").length;
  const servicesCount = nodes.filter((n) => n.layer === "services").length;

  const controls = [
    {
      code: framework === "iso27001" ? "ISO 27001 — A.8.2 & A.8.3" : "COBIT 2019 — DSS05.04",
      title: "Pembatasan Hak Akses & Otorisasi Mutasi",
      requirement:
        "Setiap fungsi yang mengubah data kritikal wajib melewati validasi hak akses (RBAC / Policy / Gate).",
      evidence: `${mutationNodes.length - missingAuthCount} dari ${
        mutationNodes.length
      } titik mutasi memiliki verifikasi otorisasi.`,
      gaps: missingAuthCount,
    },
    {
      code: framework === "iso27001" ? "ISO 27001 — A.8.15" : "COBIT 2019 — MEA02.01",
      title: "Pencatatan Jejak Audit (Audit Trail & Logging)",
      requirement:
        "Setiap perubahan status transaksi atau entitas utama wajib dicatat ke dalam log aktivitas yang dapat ditelusuri.",
      evidence: `${mutationNodes.length - missingLogCount} dari ${
        mutationNodes.length
      } titik mutasi memanggil mekanisme logging.`,
      gaps: missingLogCount,
    },
    {
      code: framework === "iso27001" ? "ISO 27001 — A.8.26" : "COBIT 2019 — BAI03.05",
      title: "Pemisahan Lapisan Arsitektur (Separation of Concerns)",
      requirement:
        "Logika persistensi database terisolasi dari lapisan presentasi untuk mencegah akses data langsung tanpa validasi.",
      evidence: `${persistenceCount} komponen teridentifikasi pada lapisan Persistence.`,
      gaps: 0,
    },
    {
      code: framework === "iso27001" ? "ISO 27001 — A.8.24" : "COBIT 2019 — DSS05.02",
      title: "Kontrol Integrasi Layanan & Logika Bisnis",
      requirement:
        "Proses bisnis inti dan komunikasi antar-layanan terinventarisasi pada lapisan terdedikasi.",
      evidence: `${servicesCount} komponen layanan terpetakan pada lapisan Services.`,
      gaps: 0,
    },
  ];

  const handleExportMarkdown = () => {
    const lines = [
      `# Kertas Kerja Kepatuhan Audit — ${projectName}`,
      `Standar Acuan: ${framework === "iso27001" ? "ISO/IEC 27001:2022" : "COBIT 2019"}`,
      `Tanggal Pemindaian: ${new Date().toLocaleDateString("id-ID")}`,
      "",
      "| Kode Kontrol | Klausul Audit | Bukti Teknis | Status |",
      "| :--- | :--- | :--- | :--- |",
      ...controls.map(
        (c) =>
          `| ${c.code} | ${c.title} | ${c.evidence} | ${
            c.gaps === 0 ? "Patuh" : `Tidak Patuh (${c.gaps} celah)`
          } |`
      ),
    ].join("\n");

    const blob = new Blob([lines], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kepatuhan-audit-${projectName}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* Header Kontrol & Ekspor */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Matriks Kepatuhan Kontrol Sistem Informasi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pemetaan otomatis hasil analisis statis AST ke standar audit
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={framework}
            onChange={(e) => setFramework(e.target.value as "iso27001" | "cobit2019")}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="iso27001">ISO/IEC 27001:2022</option>
            <option value="cobit2019">COBIT 2019 (DSS & MEA)</option>
          </select>

          <button
            onClick={handleExportMarkdown}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition-colors"
          >
            Unduh Kertas Kerja (.md)
          </button>
        </div>
      </div>

      {/* Tabel Matriks Kepatuhan */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-400 uppercase tracking-wider bg-slate-50/50">
              <th className="py-3 px-6 w-48">Kode Kontrol</th>
              <th className="py-3 px-4">Persyaratan Audit</th>
              <th className="py-3 px-4">Bukti Teknis pada Kode</th>
              <th className="py-3 px-6 text-right w-40">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {controls.map((ctrl) => (
              <tr key={ctrl.code} className="hover:bg-slate-50/50">
                <td className="py-4 px-6 align-top font-mono font-semibold text-indigo-600">
                  {ctrl.code}
                </td>
                <td className="py-4 px-4 align-top">
                  <p className="font-semibold text-slate-800">{ctrl.title}</p>
                  <p className="text-slate-500 mt-1 leading-relaxed">{ctrl.requirement}</p>
                </td>
                <td className="py-4 px-4 align-top text-slate-700">{ctrl.evidence}</td>
                <td className="py-4 px-6 align-top text-right">
                  {ctrl.gaps === 0 ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-600">
                      Patuh
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-600">
                      {ctrl.gaps} Celah Terdeteksi
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};