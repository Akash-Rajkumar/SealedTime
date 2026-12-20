import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { PageShell } from './pages/PageShell';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <PageShell
                title="SealedTime"
                role="public"
                owner="Person B"
                description="A question paper that can't leak early, and can't leak anonymously."
              />
            }
          />
          <Route
            path="/auth"
            element={
              <PageShell
                title="Auth & Enroll"
                role="public"
                owner="Person B"
                description="Sign up/in, role select, keygen, identity export/import."
              />
            }
          />
          <Route
            path="/app"
            element={
              <PageShell
                title="App Dashboard"
                role="any"
                owner="Person A"
                description="Role redirect and onboarding."
              />
            }
          />
          <Route
            path="/app/exams"
            element={
              <PageShell
                title="Exams"
                role="authority"
                owner="Person A"
                description="Exam list and New Exam drawer."
              />
            }
          />
          <Route
            path="/app/exams/:id"
            element={
              <PageShell
                title="Command Center"
                role="participant"
                owner="Person A"
                description="Stepper, T0 countdown, roster grid, QuorumMeter, custody feed."
              />
            }
          />
          <Route
            path="/app/exams/:id/mission"
            element={
              <PageShell
                title="Mission Control"
                role="authority"
                owner="Person A"
                description="Radar map, T-minus clock, event feed, risk gauge."
              />
            }
          />
          <Route
            path="/app/exams/:id/seal"
            element={
              <PageShell
                title="Seal Ceremony"
                role="authority"
                owner="Person A"
                description="Review submissions, assemble, encrypt, split & wrap shares, commit Merkle root."
              />
            }
          />
          <Route
            path="/app/exams/:id/attack-lab"
            element={
              <PageShell
                title="Attack Lab"
                role="authority (DEMO)"
                owner="Person A"
                description="Live red-team console with 8 attacks and scoreboard."
              />
            }
          />
          <Route
            path="/app/exams/:id/custody"
            element={
              <PageShell
                title="Custody Chain"
                role="participant"
                owner="Person A"
                description="Signed hash-chained custody log, local & server verify, handoffs."
              />
            }
          />
          <Route
            path="/app/exams/:id/verify"
            element={
              <PageShell
                title="Leak Verifier"
                role="authority"
                owner="Person B"
                description="Photo OCR, pasted text, manual tags, and QR token attribution."
              />
            }
          />
          <Route
            path="/app/exams/:id/report"
            element={
              <PageShell
                title="Signed Forensic Report"
                role="authority"
                owner="Person B"
                description="Signed, print-to-PDF forensic attribution report."
              />
            }
          />
          <Route
            path="/app/setter/:examId"
            element={
              <PageShell
                title="Setter Portal"
                role="setter"
                owner="Person B"
                description="Question editor, JSON/CSV paste, encrypt and submit."
              />
            }
          />
          <Route
            path="/app/custodian/:examId"
            element={
              <PageShell
                title="Custodian Share Vault"
                role="custodian"
                owner="Person B"
                description="Claim share, beacon watcher, hold-to-release, fallback, and offline relay."
              />
            }
          />
          <Route
            path="/app/centre/:examId"
            element={
              <PageShell
                title="Centre Portal"
                role="centre"
                owner="Person B"
                description="Locked paper, countdown, share meter, unlock, decrypt, generate copy."
              />
            }
          />
          <Route
            path="/app/centre/:examId/offline"
            element={
              <PageShell
                title="Offline Kit & Relay"
                role="centre"
                owner="Person B"
                description="Download kit, scan or paste ST1. relay codes, offline unlock."
              />
            }
          />
          <Route
            path="/app/centre/:examId/print/:run"
            element={
              <PageShell
                title="Print View (Paper Mode)"
                role="centre"
                owner="Person B"
                description="Print-ready fingerprinted paper with authenticity QR."
              />
            }
          />
          <Route
            path="/app/centre/:examId/viewer/:run"
            element={
              <PageShell
                title="Secure Viewer"
                role="centre"
                owner="Person B"
                description="On-screen exam view with dynamic watermark and blur-on-blur."
              />
            }
          />
          <Route
            path="/verify/:examId"
            element={
              <PageShell
                title="Public Verify"
                role="public"
                owner="Person A"
                description="Public Merkle commitment card and question verification."
              />
            }
          />
          <Route
            path="/c/:token"
            element={
              <PageShell
                title="Copy Authenticity"
                role="public"
                owner="Person A"
                description="Verify official copy token status."
              />
            }
          />
          <Route
            path="/security"
            element={
              <PageShell
                title="Security & Threat Model"
                role="public"
                owner="Person A"
                description="Threat model, guarantees per layer, honest limits, beacon verification."
              />
            }
          />
          <Route
            path="/demo"
            element={
              <PageShell
                title="Demo Control"
                role="authority"
                owner="Person A"
                description="Demo timing, tamper/restore controls, presenter notes."
              />
            }
          />
          <Route
            path="/app/settings"
            element={
              <PageShell
                title="Settings"
                role="any"
                owner="Person A"
                description="Account and Tier-2 Telegram notification settings."
              />
            }
          />
        </Routes>
      </BrowserRouter>
      <Toaster theme="dark" position="bottom-right" />
    </QueryClientProvider>
  );
}

export default App;
