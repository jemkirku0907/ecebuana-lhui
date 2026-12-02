import { SettingsClient } from "@/components/SettingsClient";
import { AppLockGate } from "@/components/AppLockGate";
export default function SettingsPage() {
  return (
    <AppLockGate>
      <SettingsClient />
    </AppLockGate>
  );
}
