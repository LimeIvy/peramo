import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useEffect } from "react";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import "../index.css"
import AppLayout from "./AppLayout";
import Conversation from "@/features/conversation/Conversation";
import Study from "@/features/study/Study";
import SoundClone from "@/features/voice-registration/SoundClone";
import Settings from "@/features/settings/Settings";
import Setup from "@/features/setup/Setup";
import { needsInitialSetup, useInitialSetup } from "@/features/setup/initialSetup";
import { initializeLocalRuntime } from "./localStartup";
import { checkAppUpdate } from "@/features/settings/appUpdater";
import { readAlwaysOnTop, setAlwaysOnTop } from "@/features/settings/windowPreferences";

export default function App() {
  const locale = useUiLocaleStore((state) => state.locale);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const setupCompleted = useInitialSetup((state) => state.completed);
  const showSetup = needsInitialSetup(setupCompleted);

  useEffect(() => {
    if (readAlwaysOnTop()) {
      void setAlwaysOnTop(true).catch(() => console.warn("Could not restore always-on-top"));
    }
  }, []);

  useEffect(() => {
    if (!showSetup) {
      initializeLocalRuntime();
      void checkAppUpdate();
    }
  }, [showSetup]);

  if (showSetup) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="/setup" element={<Setup />} />
          <Route path="*" element={<Navigate to="/setup" replace />} />
        </Routes>
      </BrowserRouter>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/setup" element={<Navigate to="/conversation" replace />} />

        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/conversation" replace />} />
          <Route path="/conversation" element={<Conversation />} />
          <Route path="/study" element={<Study />} />
          <Route path="/sound-clone" element={<SoundClone />} />
          <Route path="/settings/*" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
