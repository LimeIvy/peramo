import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "../index.css"
import AppLayout from "./AppLayout";
import Conversation from "@/features/conversation/Conversation";
import Study from "@/features/study/Study";
import SoundClone from "@/features/voice-registration/SoundClone";
import Settings from "@/features/settings/Settings";
import Setup from "@/features/setup/Setup";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/setup" element={<Setup />} />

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
