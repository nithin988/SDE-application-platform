import { useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Nav } from "./Nav";
import { SettingsSheet } from "./SettingsSheet";
import { ErrorBoundary } from "@/ui/components/ErrorBoundary";
import { ToastHost } from "@/ui/components/Toast";
import { OpeningsPage } from "@/ui/pages/OpeningsPage";
import { JobSheet } from "@/ui/pages/JobSheet";
import { CompaniesPage } from "@/ui/pages/CompaniesPage";
import { TailorPage } from "@/ui/pages/TailorPage";
import { ProfilePage } from "@/ui/pages/ProfilePage";

export function App() {
  const [settings, setSettings] = useState(false);
  return (
    <HashRouter>
      <Nav onSettings={() => setSettings(true)} />
      <main id="view">
        <ErrorBoundary>
          <Routes>
            <Route path="/openings" element={<OpeningsPage />}><Route path=":jobId" element={<JobSheet />} /></Route>
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/tailor" element={<TailorPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/openings" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {settings && <SettingsSheet onDismiss={() => setSettings(false)} />}
      <ToastHost />
    </HashRouter>
  );
}
