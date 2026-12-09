import { Outlet, useLocation, useNavigate } from "react-router-dom";
import AppButton from "@/common/components/ui/button";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { AppUpdateProgress } from "@/features/settings/AppUpdateSettings";
import { updateLabels } from "@/features/settings/appUpdateLabels";
import { isUpdating, useAppUpdater } from "@/features/settings/appUpdater";
import Sidebar from "./Sidebar";
import StartupStatus from "./StartupStatus";

export default function AppLayout() {
  const locale = useUiLocaleStore((state) => state.locale);
  const { update, dismissedVersion } = useAppUpdater();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isSettings = pathname.startsWith("/settings");
  const busy = isUpdating(update);
  const text = updateLabels[locale];

  return (
    <div className="flex h-screen bg-[#F7FAFC]">
      <Sidebar inert={busy} />

      <main className="min-w-0 flex-1 overflow-y-auto">
        {busy && (
          <div className="m-4 rounded-button border border-button-border bg-button-surface p-4 shadow-secondary">
            <AppUpdateProgress locale={locale} progress={update} />
          </div>
        )}
        {update.status === "available" && update.version !== dismissedVersion && !isSettings && (
          <div className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-button border border-button-border bg-button-surface p-4 shadow-secondary">
            <p role="status" className="font-semibold">{update.version}{text.available}</p>
            <div className="flex flex-wrap gap-2">
              <AppButton onPress={() => navigate("/settings")}>{text.details}</AppButton>
              <AppButton variant="secondary" onPress={() => useAppUpdater.setState({ dismissedVersion: update.version })}>{text.later}</AppButton>
            </div>
          </div>
        )}
        <div inert={busy} className="min-h-full">
          <StartupStatus />
          <Outlet />
        </div>
      </main>
    </div>
  );
}
