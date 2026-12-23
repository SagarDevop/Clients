import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { WebSocketProvider } from './context/WebSocketContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';

import { LoginPage } from './pages/LoginPage';
import { AdminLayout } from './components/layout/AdminLayout';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminDailyPlannerPage } from './pages/admin/AdminDailyPlannerPage';
import { AdminClientsPage } from './pages/admin/AdminClientsPage';
import { AdminClientDetailPage } from './pages/admin/AdminClientDetailPage';
import { AdminPackagesPage } from './pages/admin/AdminPackagesPage';
import { AdminMonthlyPage } from './pages/admin/AdminMonthlyPage';
import { AdminActivityLogsPage } from './pages/admin/AdminActivityLogsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

import { ClientLayout } from './components/layout/ClientLayout';
import { ClientOverviewPage } from './pages/client/ClientOverviewPage';
import { ClientDeliverablesPage } from './pages/client/ClientDeliverablesPage';
import { ClientActivityPage } from './pages/client/ClientActivityPage';
import { ClientFeedbackPage } from './pages/client/ClientFeedbackPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WebSocketProvider>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              {/* Admin Panel Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRole="admin">
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboardPage />} />
                <Route path="daily-planner" element={<AdminDailyPlannerPage />} />
                <Route path="clients" element={<AdminClientsPage />} />
                <Route path="clients/:id" element={<AdminClientDetailPage />} />
                <Route path="packages" element={<AdminPackagesPage />} />
                <Route path="monthly" element={<AdminMonthlyPage />} />
                <Route path="activity-logs" element={<AdminActivityLogsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              {/* Client Portal Routes */}
              <Route
                path="/portal"
                element={
                  <ProtectedRoute allowedRole="client">
                    <ClientLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<ClientOverviewPage />} />
                <Route path="deliverables" element={<ClientDeliverablesPage />} />
                <Route path="activity" element={<ClientActivityPage />} />
                <Route path="feedback" element={<ClientFeedbackPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </ToastProvider>
        </WebSocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
