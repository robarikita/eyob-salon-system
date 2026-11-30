import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { BranchFilterProvider } from './context/BranchFilterContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { PwaInstallBanner } from './components/common/PwaInstallBanner';

import HomePage from './pages/HomePage';

// Minimalist Auth & Account Pages
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const StaffLoginPage = lazy(() => import('./pages/auth/StaffLoginPage'));
const CustomerProfilePage = lazy(() => import('./pages/customer/CustomerProfilePage'));

// Phase 4: Employee & Operations Management Pages
const EmployeeDashboard = lazy(() => import('./pages/admin/employees/EmployeeDashboard'));
const EmployeeRoster = lazy(() => import('./pages/admin/employees/EmployeeRoster'));
const AddEmployeePage = lazy(() => import('./pages/admin/employees/AddEmployeePage'));
const EmployeeProfile = lazy(() => import('./pages/admin/employees/EmployeeProfile'));
const ServiceAssignmentView = lazy(() => import('./pages/admin/employees/ServiceAssignmentView'));
const WeeklyScheduleView = lazy(() => import('./pages/admin/employees/WeeklyScheduleView'));

// Phase 5: Service Rituals & Multi-Branch Governance Pages
const ServiceCatalogPage = lazy(() => import('./pages/admin/services/ServiceCatalogPage'));
const CreateServicePage = lazy(() => import('./pages/admin/services/CreateServicePage'));
const ServiceDetailsPage = lazy(() => import('./pages/admin/services/ServiceDetailsPage'));
const BranchServiceGovernancePage = lazy(() => import('./pages/admin/services/BranchServiceGovernancePage'));
const GovernanceApprovalPage = lazy(() => import('./pages/admin/governance/GovernanceApprovalPage'));

// Phase 6: Appointment Booking & Scheduling Pages
const BookAppointmentPage = lazy(() => import('./pages/booking/BookAppointmentPage'));
const DepositPaymentPage = lazy(() => import('./pages/booking/DepositPaymentPage'));
const BookingConfirmationPage = lazy(() => import('./pages/booking/BookingConfirmationPage'));
const MyBookingsPage = lazy(() => import('./pages/booking/MyBookingsPage'));
const TeamMemberProfilePage = lazy(() => import('./pages/team/TeamMemberProfilePage'));
const BeautyConsultationPage = lazy(() => import('./pages/consultation/BeautyConsultationPage'));
const ReceiptVerificationPage = lazy(() => import('./pages/admin/operations/ReceiptVerificationPage'));
const ReceptionCheckInPage = lazy(() => import('./pages/admin/operations/ReceptionCheckInPage'));
const OwnerAnalyticsDashboard = lazy(() => import('./pages/owner/OwnerAnalyticsDashboard'));
const StaffDashboardPage = lazy(() => import('./pages/staff/StaffDashboardPage'));
const StaffAppointmentDetailPage = lazy(() => import('./pages/staff/StaffAppointmentDetailPage'));
const StaffAvailabilityPage = lazy(() => import('./pages/staff/StaffAvailabilityPage'));
const AdminAppointmentsPage = lazy(() => import('./pages/admin/appointments/AdminAppointmentsPage'));
const ReceptionCalendarPage = lazy(() => import('./pages/admin/operations/ReceptionCalendarPage'));
const ScheduleExceptionsPage = lazy(() => import('./pages/admin/operations/ScheduleExceptionsPage'));

// RBAC & System Audit Pages
const RolesManagementPage = lazy(() => import('./pages/admin/roles/RolesManagementPage'));
const AuditLogsPage = lazy(() => import('./pages/admin/audit/AuditLogsPage'));
const BranchManagementPage = lazy(() => import('./pages/admin/branches/BranchManagementPage'));
const ClienteleDirectoryPage = lazy(() => import('./pages/admin/clientele/ClienteleDirectoryPage'));

const LuxuryPageFallback: React.FC = () => (
  <div className="min-h-screen bg-[#0E0B09] flex items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-[#D4AF37]/30 border-t-[#D4AF37] animate-spin" />
      <span className="font-serif text-xs tracking-[0.25em] uppercase text-[#D4AF37]">
        EYOB
      </span>
    </div>
  </div>
);

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <Router>
            <BranchFilterProvider>
              <Suspense fallback={<LuxuryPageFallback />}>
                <Routes>
            {/* Public Client Facing Experience */}
            <Route path="/" element={<HomePage />} />
            <Route path="/consultation" element={<BeautyConsultationPage />} />
            <Route path="/team/:id" element={<TeamMemberProfilePage />} />
            <Route path="/specialists/:id" element={<TeamMemberProfilePage />} />

            {/* Authentication Portals */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/staff/login" element={<StaffLoginPage />} />
            <Route path="/admin/login" element={<Navigate to="/login" replace />} />

            {/* Customer Booking Funnel (Public & Authenticated) */}
            <Route path="/book" element={<BookAppointmentPage />} />
            <Route path="/book/datetime" element={<Navigate to="/book" replace />} />
            <Route path="/book/schedule" element={<Navigate to="/book" replace />} />
            <Route path="/book/review" element={<Navigate to="/book" replace />} />
            <Route path="/book/payment/:bookingId" element={<DepositPaymentPage />} />
            <Route path="/book/confirmation/:reference" element={<BookingConfirmationPage />} />
            <Route path="/my-bookings" element={<MyBookingsPage />} />

            {/* Customer Account & Preferences (Protected) */}
            <Route
              path="/account/profile"
              element={
                <ProtectedRoute allowedRoles={['CUSTOMER', 'OWNER', 'BRANCH_ADMIN']}>
                  <CustomerProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rewards"
              element={
                <ProtectedRoute allowedRoles={['CUSTOMER', 'OWNER', 'BRANCH_ADMIN']}>
                  <CustomerProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Staff Portal (Protected for Specialist Employees and Admins) */}
            <Route
              path="/staff/dashboard"
              element={
                <ProtectedRoute allowedRoles={['EMPLOYEE', 'BRANCH_ADMIN', 'OWNER']}>
                  <StaffDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/appointments/:id"
              element={
                <ProtectedRoute allowedRoles={['EMPLOYEE', 'BRANCH_ADMIN', 'OWNER']}>
                  <StaffAppointmentDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/availability"
              element={
                <ProtectedRoute allowedRoles={['EMPLOYEE', 'BRANCH_ADMIN', 'OWNER']}>
                  <StaffAvailabilityPage />
                </ProtectedRoute>
              }
            />

            {/* Admin Portal (Protected for Branch Admin & Owner) */}
            <Route
              path="/admin"
              element={<Navigate to="/admin/appointments" replace />}
            />
            <Route
              path="/admin/operations"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER', 'EMPLOYEE']}>
                  <ReceptionCalendarPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/calendar"
              element={<Navigate to="/admin/operations" replace />}
            />
            <Route
              path="/admin/exceptions"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <ScheduleExceptionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/appointments"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <AdminAppointmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/receipts"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <ReceiptVerificationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/check-in"
              element={
                <ProtectedRoute allowedRoles={['EMPLOYEE', 'BRANCH_ADMIN', 'OWNER']}>
                  <ReceptionCheckInPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner/analytics"
              element={
                <ProtectedRoute allowedRoles={['OWNER', 'BRANCH_ADMIN']}>
                  <OwnerAnalyticsDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute allowedRoles={['OWNER', 'BRANCH_ADMIN']}>
                  <OwnerAnalyticsDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/clientele"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <ClienteleDirectoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <EmployeeRoster />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees/dashboard"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <EmployeeDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees/add"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <AddEmployeePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees/schedule"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <WeeklyScheduleView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees/schedules"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <WeeklyScheduleView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees/:id"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <EmployeeProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees/:id/services"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <ServiceAssignmentView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees/:id/schedule"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <WeeklyScheduleView />
                </ProtectedRoute>
              }
            />

            {/* Service Catalog & Multi-Branch Governance */}
            <Route
              path="/admin/services"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <ServiceCatalogPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/services/create"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <CreateServicePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/services/pricing"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <BranchServiceGovernancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/services/branch-governance"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <BranchServiceGovernancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/services/:id"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <ServiceDetailsPage />
                </ProtectedRoute>
              }
            />
            {/* Governance Approvals (OWNER & BRANCH_ADMIN) */}
            <Route
              path="/admin/governance"
              element={
                <ProtectedRoute allowedRoles={['BRANCH_ADMIN', 'OWNER']}>
                  <GovernanceApprovalPage />
                </ProtectedRoute>
              }
            />

            {/* Roles & Permissions Governance (OWNER or manage_roles) */}
            <Route
              path="/admin/roles"
              element={
                <ProtectedRoute
                  allowedRoles={['BRANCH_ADMIN', 'OWNER']}
                  requiredPermission="manage_roles"
                >
                  <RolesManagementPage />
                </ProtectedRoute>
              }
            />
            {/* Branch Management & Operating Hours (OWNER or manage_branches) */}
            <Route
              path="/admin/branches"
              element={
                <ProtectedRoute
                  allowedRoles={['BRANCH_ADMIN', 'OWNER']}
                  requiredPermission="manage_branches"
                >
                  <BranchManagementPage />
                </ProtectedRoute>
              }
            />
            {/* System Audit Logs (OWNER or view_audit_logs) */}
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute
                  allowedRoles={['BRANCH_ADMIN', 'OWNER']}
                  requiredPermission="view_audit_logs"
                >
                  <AuditLogsPage />
                </ProtectedRoute>
              }
            />

            {/* Wildcard fallback to home */}
            <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <PwaInstallBanner />
              </Suspense>
            </BranchFilterProvider>
          </Router>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
};

export default App;
