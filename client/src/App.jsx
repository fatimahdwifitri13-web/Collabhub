import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { isInfluencerUser } from './lib/format';
import Layout from './components/Layout';

// Auth (00A - 00D)
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import AccountSettingsPage from './pages/auth/AccountSettingsPage';

// Shared
import DashboardPage from './pages/shared/DashboardPage';
import NotificationsPage from './pages/shared/NotificationsPage';
import BrandProfilePage from './pages/shared/BrandProfilePage';
import AgencyProfilePage from './pages/shared/AgencyProfilePage';
import CreatorProfilePage from './pages/shared/CreatorProfilePage';
import CollaborationDetailPage from './pages/shared/CollaborationDetailPage';

// Brand
import BrandCampaignFormPage from './pages/brand/BrandCampaignFormPage';
import BrandDiscoverTalentPage from './pages/brand/BrandDiscoverTalentPage';
import BrandMonitorPage from './pages/brand/BrandMonitorPage';
import BrandContentHubPage from './pages/brand/BrandContentHubPage';
import BrandCompanyProfilePage from './pages/brand/BrandCompanyProfilePage';

// Influencer
import InfluencerDiscoveryPage from './pages/influencer/InfluencerDiscoveryPage';
import CampaignBriefPage from './pages/influencer/CampaignBriefPage';
import InfluencerPartnershipPage from './pages/influencer/InfluencerPartnershipPage';
import InfluencerMonitorPage from './pages/influencer/InfluencerMonitorPage';
import InfluencerProfilePage from './pages/influencer/InfluencerProfilePage';
import InfluencerWalletPage from './pages/influencer/InfluencerWalletPage';

// Agency
import AgencyDiscoverPage from './pages/agency/AgencyDiscoverPage';
import AgencySelectTalentPage from './pages/agency/AgencySelectTalentPage';
import AgencyCommissionPage from './pages/agency/AgencyCommissionPage';
import AgencyTalentProfilePage from './pages/agency/AgencyTalentProfilePage';
import AgencyPublicProfileEditPage from './pages/agency/AgencyPublicProfileEditPage';
import AgencyMonitorPage from './pages/agency/AgencyMonitorPage';

// Payout
import PayoutClaimPage from './pages/payout/PayoutClaimPage';
import PayoutReceiptPage from './pages/payout/PayoutReceiptPage';
import PayoutHistoryPage from './pages/payout/PayoutHistoryPage';

function matchesAllowedRoles(user, roles) {
  if (!roles || roles.length === 0) return true;
  if (roles.includes(user.role)) return true;
  if (
    isInfluencerUser(user) &&
    (roles.includes('INFLUENCER') ||
      roles.includes('INFLUENCER_INDEPENDENT') ||
      roles.includes('INFLUENCER_MANAGEMENT'))
  ) {
    return true;
  }
  return false;
}

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm font-bold text-[#695862]">
        Memuat sesi CollabHub...
      </div>
    );
  }
  if (!user) {
    const redirect = location.pathname !== '/' ? `?redirect=${encodeURIComponent(location.pathname + location.search)}` : '';
    return <Navigate to={`/login${redirect}`} replace />;
  }
  if (roles && !matchesAllowedRoles(user, roles)) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

function PrivateInviteRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm font-bold text-[#695862]">
        Memverifikasi tautan undangan...
      </div>
    );
  }
  if (!user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }
  return (
    <Layout>
      <CampaignBriefPage viaInviteToken />
    </Layout>
  );
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;
  if (user) {
    const params = new URLSearchParams(location.search);
    const redirect = params.get('redirect');
    const safeTarget = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/';
    return <Navigate to={safeTarget} replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
            <Route path="/register" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />
            <Route path="/reset-password" element={<PublicOnlyRoute><ResetPasswordPage /></PublicOnlyRoute>} />

            {/* Private Campaign Share Link (Feature 7) */}
            <Route path="/campaigns/invite/:token" element={<PrivateInviteRoute />} />

            {/* Core Authenticated Routes */}
            <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><AccountSettingsPage /></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="/brands/:id" element={<ProtectedRoute><BrandProfilePage /></ProtectedRoute>} />
            <Route path="/agencies/:id" element={<ProtectedRoute><AgencyProfilePage /></ProtectedRoute>} />
            <Route path="/creators/:id" element={<ProtectedRoute><CreatorProfilePage /></ProtectedRoute>} />
            <Route path="/campaigns/:id" element={<ProtectedRoute><CampaignBriefPage /></ProtectedRoute>} />
            <Route path="/monitor/:id" element={<ProtectedRoute><CollaborationDetailPage /></ProtectedRoute>} />

            {/* Brand Routes */}
            <Route
              path="/brand/campaigns/new"
              element={<ProtectedRoute roles={['BRAND']}><BrandCampaignFormPage /></ProtectedRoute>}
            />
            <Route
              path="/brand/campaigns/:id/edit"
              element={<ProtectedRoute roles={['BRAND']}><BrandCampaignFormPage /></ProtectedRoute>}
            />
            <Route
              path="/brand/campaigns/:id/content"
              element={<ProtectedRoute roles={['BRAND']}><BrandContentHubPage /></ProtectedRoute>}
            />
            <Route
              path="/brand/discover"
              element={<ProtectedRoute roles={['BRAND']}><BrandDiscoverTalentPage /></ProtectedRoute>}
            />
            <Route
              path="/brand/monitor"
              element={<ProtectedRoute roles={['BRAND']}><BrandMonitorPage /></ProtectedRoute>}
            />
            <Route
              path="/brand/profile"
              element={<ProtectedRoute roles={['BRAND']}><BrandCompanyProfilePage /></ProtectedRoute>}
            />

            {/* Influencer Routes (Unified Role) */}
            <Route
              path="/influencer/discover"
              element={<ProtectedRoute roles={['INFLUENCER']}><InfluencerDiscoveryPage /></ProtectedRoute>}
            />
            <Route
              path="/influencer/partnership"
              element={<ProtectedRoute roles={['INFLUENCER']}><InfluencerPartnershipPage /></ProtectedRoute>}
            />
            <Route
              path="/influencer/monitor"
              element={<ProtectedRoute roles={['INFLUENCER']}><InfluencerMonitorPage /></ProtectedRoute>}
            />
            <Route
              path="/influencer/profile"
              element={<ProtectedRoute roles={['INFLUENCER']}><InfluencerProfilePage /></ProtectedRoute>}
            />
            <Route
              path="/influencer/wallet"
              element={<ProtectedRoute roles={['INFLUENCER']}><InfluencerWalletPage /></ProtectedRoute>}
            />

            {/* Agency Routes */}
            <Route
              path="/agency/discover"
              element={<ProtectedRoute roles={['AGENCY']}><AgencyDiscoverPage /></ProtectedRoute>}
            />
            <Route
              path="/agency/campaigns/:id/select-talent"
              element={<ProtectedRoute roles={['AGENCY']}><AgencySelectTalentPage /></ProtectedRoute>}
            />
            <Route
              path="/agency/commission"
              element={<ProtectedRoute roles={['AGENCY']}><AgencyCommissionPage /></ProtectedRoute>}
            />
            <Route
              path="/agency/talents/:id"
              element={<ProtectedRoute roles={['AGENCY']}><AgencyTalentProfilePage /></ProtectedRoute>}
            />
            <Route
              path="/agency/profile"
              element={<ProtectedRoute roles={['AGENCY']}><AgencyPublicProfileEditPage /></ProtectedRoute>}
            />
            <Route
              path="/agency/monitor"
              element={<ProtectedRoute roles={['AGENCY']}><AgencyMonitorPage /></ProtectedRoute>}
            />

            {/* Payout Routes */}
            <Route
              path="/payout/claim/:collaborationId"
              element={<ProtectedRoute roles={['INFLUENCER', 'AGENCY']}><PayoutClaimPage /></ProtectedRoute>}
            />
            <Route
              path="/payout/receipt/:id"
              element={<ProtectedRoute><PayoutReceiptPage /></ProtectedRoute>}
            />
            <Route
              path="/payout/history"
              element={<ProtectedRoute roles={['INFLUENCER', 'AGENCY']}><PayoutHistoryPage /></ProtectedRoute>}
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
