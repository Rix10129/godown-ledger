import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CompanySettingsForm } from "@/components/settings/company-settings-form";
import { ExportButtons } from "@/components/reports/export-buttons";
import { ImportBackupForm } from "@/components/settings/import-backup-form";
import Link from "next/link";
import { Download } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const actor = session.user as any;

  const company = await db.company.findUnique({
    where: { id: actor.companyId },
    select: {
      name: true,
      phone: true,
      email: true,
      address: true,
      taxNumber: true,
      strnNumber: true,
      currency: true,
      logoUrl: true,
    },
  });

  if (!company) redirect("/login");

  const isOwner = actor.role === "OWNER";

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Business profile, logo, and regional settings
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        {isOwner ? (
          <CompanySettingsForm company={company} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-5 text-sm">
              {[
                ["Company Name", company.name],
                ["Phone", company.phone ?? "—"],
                ["Email", company.email ?? "—"],
                ["NTN Number", company.taxNumber ?? "—"],
                ["STRN Number", company.strnNumber ?? "—"],
                ["Currency", company.currency],
                ["Address", company.address ?? "—"],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs font-medium text-slate-500 mb-0.5">
                    {label}
                  </p>
                  <p className="text-slate-800">{value}</p>
                </div>
              ))}
            </div>
            {company.logoUrl && (
              <div className="mt-5">
                <p className="text-xs font-medium text-slate-500 mb-1.5">
                  Logo
                </p>
                <img
                  src={company.logoUrl}
                  alt="Company logo"
                  className="h-12 object-contain"
                />
              </div>
            )}
            <p className="text-xs text-amber-600 mt-5 border border-amber-200 bg-amber-50 rounded-lg px-3 py-2">
              Only the Owner can edit company settings.
            </p>
          </>
        )}
      </div>

      {/* Business Report Download — available to all roles */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          Download Business Report
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          Download Sales, Purchases, Inventory, and Receivables as Excel or PDF.
        </p>
        <div className="flex flex-wrap gap-3">
          {[15, 30, 90].map((days) => (
            <div key={days} className="space-y-1">
              <p className="text-sm font-medium">Last {days} days</p>
              <ExportButtons endpoint="/api/reports/download" params={{ days: String(days) }} />
            </div>
          ))}
        </div>
      </div>

      {/* Data Export + Import — owner only */}
      {isOwner && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              Export All Data
            </h2>
            <p className="text-sm text-slate-500 mb-4">
              Download a full JSON backup of all your company data — customers,
              suppliers, products, invoices, purchases, and expenses. Save this
              file somewhere safe (email it to yourself, Google Drive, USB
              drive). You can use it to restore your data if anything is ever
              lost.
            </p>
            <Link
              href="/api/export"
              className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-700 transition-colors"
            >
              <Download className="h-4 w-4" />
              Download encrypted office backup
            </Link>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              Validate a backup for recovery
            </h2>
            <p className="text-sm text-slate-500 mb-4">
              Upload an encrypted office backup to verify its integrity. This
              validation does not overwrite the live book. Recovery uses a
              separate empty database; see docs/BACKUP-RECOVERY.md. This
              includes your customers, suppliers, products, and current stock.
              Every row is validated and previewed before one atomic
              transaction. Duplicate files and supplier/batch combinations
              require explicit approval.
            </p>
            <ImportBackupForm />
          </div>
        </div>
      )}
    </div>
  );
}
