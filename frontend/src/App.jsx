import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import DeployPage from './pages/DeployPage';
import VpsDetailPage from './pages/VpsDetailPage';
import WalletPage from './pages/WalletPage';
import AdminPage from './pages/AdminPage';

function ProtectedRoute({ children }) {
  const { firebaseUser, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-sm">
        Đang xác thực phiên đăng nhập...
      </div>
    );
  }
  if (!firebaseUser) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="deploy" element={<DeployPage />} />
            <Route path="vps/:id" element={<VpsDetailPage />} />
            <Route path="wallet" element={<WalletPage />} />
            <Route path="admin" element={<AdminPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
