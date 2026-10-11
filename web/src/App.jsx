
import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import MainLayout from "./layouts/MainLayout";

import Dashboard from "./pages/dashboard/Dashboard";
import PlaceholderPage from "./pages/PlaceholderPage";
import Unauthorized from "./pages/Unauthorized";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";

import UserApproval from "./pages/administration/UserApproval";
import UserManagement from "./pages/administration/UserManagement";

import CourierMaster from "./pages/masters/CourierMaster";
import WalkInTariffMaster from "./pages/masters/WalkInTariffMaster";
import TariffCalculator from "./pages/masters/TariffCalculator";

import CourierAWBRegister from "./pages/awb/CourierAWBRegister";
import AvailableAWBs from "./pages/awb/AvailableAWBs";

import WalkInBooking from "./pages/booking/WalkInBooking";
import BookingRegister from "./pages/booking/BookingRegister";
import CreditClientMaster from "./pages/credit/CreditClientMaster";
import ClientTariffMaster from "./pages/credit/ClientTariffMaster";
import CreditTariffCalculator from "./pages/credit/CreditTariffCalculator";
import ClientAWBRegister from "./pages/awb/ClientAWBRegister";
import CreditBooking from "./pages/booking/CreditBooking";
import CreditBookingRegister from "./pages/booking/CreditBookingRegister";
import CreditBookingPrint from "./pages/booking/CreditBookingPrint";
import CreditInvoiceGenerate from "./pages/billing/CreditInvoiceGenerate";
import CreditInvoiceRegister from "./pages/billing/CreditInvoiceRegister";
import CreditInvoicePrint from "./pages/billing/CreditInvoicePrint";
import CreditPaymentCollection from "./pages/billing/CreditPaymentCollection";
import CreditOutstandingReport from "./pages/billing/CreditOutstandingReport";
import CreditPaymentRegister from "./pages/billing/CreditPaymentRegister";
import CreditPaymentReceipt from "./pages/billing/CreditPaymentReceipt";
import CreditAgeingReport from "./pages/billing/CreditAgeingReport";
import CreditClientLedger from "./pages/billing/CreditClientLedger";
import CourierMisUpload from "./pages/mis/CourierMisUpload";
import CourierMisBillingRegister from "./pages/mis/CourierMisBillingRegister";


import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import RoleRoute from "./components/auth/RoleRoute";
import { ROLES } from "./config/permissions";


// =====================================================
// ROLE GROUPS
// =====================================================

const BOOKING_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.MANAGER,
  ROLES.BOOKING_USER,
];

const MASTER_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.MANAGER,
];

const OPERATIONAL_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.MANAGER,
  ROLES.BOOKING_USER,
  ROLES.BILLING_USER,
];

const BILLING_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.MANAGER,
  ROLES.BILLING_USER,
];

const ADMIN_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
];

// =====================================================
// PLACEHOLDER COMPONENT
// =====================================================

function ComingSoon({ title, description }) {
  return (
    <PlaceholderPage
      title={title}
      description={description}
    />
  );
}

// =====================================================
// APP ROUTER
// =====================================================

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          {/* PUBLIC ROUTES */}

          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* PROTECTED APPLICATION */}

          <Route element={<ProtectedRoute />}>
            <Route element={<MainLayout />}>

              {/* DASHBOARD */}

              <Route path="/" element={<Dashboard />} />

              <Route
                path="/unauthorized"
                element={<Unauthorized />}
              />

              {/* ================================ */}
              {/* BOOKING */}
              {/* ================================ */}

              <Route
                element={
                  <RoleRoute allowedRoles={BOOKING_ROLES} />
                }
              >
                <Route
                  path="/booking/walkin"
                  element={<WalkInBooking />}
                />
                <Route
  path="/booking/register"
  element={<BookingRegister />}
/>
<Route
  path="/credit-clients"
  element={<CreditClientMaster />}
/>
<Route
  path="/masters/client-tariff"
  element={<ClientTariffMaster />}
/>
<Route
  path="/credit-tariff-calculator"
  element={<CreditTariffCalculator />}
/>
<Route
  path="/awb/client-register"
  element={<ClientAWBRegister />}
/>
<Route
  path="/booking/credit"
  element={<CreditBooking />}
/>
<Route
  path="/booking/credit-register"
  element={<CreditBookingRegister />}
/>
<Route
  path="/booking/credit-print/:id"
  element={<CreditBookingPrint />}
/>
<Route
  path="/billing/credit-invoice/generate"
  element={<CreditInvoiceGenerate />}
/>

<Route
  path="/billing/credit-invoices"
  element={<CreditInvoiceRegister />}
/>

<Route
  path="/billing/credit-invoice/print/:id"
  element={<CreditInvoicePrint />}
/>
<Route
  path="/billing/credit-payment"
  element={<CreditPaymentCollection />}
/>

<Route
  path="/billing/credit-outstandings"
  element={<CreditOutstandingReport />}
/>
<Route
  path="/billing/credit-payments"
  element={<CreditPaymentRegister />}
/>

<Route
  path="/billing/credit-payment/receipt/:id"
  element={<CreditPaymentReceipt />}
/>
<Route
  path="/billing/credit-ageing"
  element={<CreditAgeingReport />}
/>
<Route
  path="/billing/credit-client-ledger"
  element={<CreditClientLedger />}
/>
<Route
  path="/mis/courier-upload"
  element={<CourierMisUpload />}
/>
<Route
  path="/mis/billing-register"
  element={<CourierMisBillingRegister />}
/>

                <Route
                  path="/booking/credit"
                  element={
                    <ComingSoon
                      title="Credit Booking"
                      description="Create bookings for registered credit clients."
                    />
                  }
                />

                <Route
                  path="/booking/bulk"
                  element={
                    <ComingSoon
                      title="Bulk Booking"
                      description="Upload Excel or CSV files for bulk bookings."
                    />
                  }
                />
              </Route>
              

              {/* ================================ */}
              {/* MASTERS */}
              {/* ================================ */}

              <Route
                element={
                  <RoleRoute allowedRoles={MASTER_ROLES} />
                }
              >
                <Route
                  path="/masters/couriers"
                  element={<CourierMaster />}
                />

                <Route
                  path="/masters/walk-in-tariff"
                  element={<WalkInTariffMaster />}
                />

                <Route
                  path="/tariff-calculator"
                  element={<TariffCalculator />}
                />

                <Route
                  path="/masters/customers"
                  element={
                    <ComingSoon
                      title="Customer Master"
                      description="View and manage walk-in customer information."
                    />
                  }
                />

                <Route
                  path="/masters/credit-clients"
                  element={
                    <ComingSoon
                      title="Credit Client Master"
                      description="Create and manage credit customers."
                    />
                  }
                />

                <Route
                  path="/masters/client-tariff"
                  element={
                    <ComingSoon
                      title="Client Tariff"
                      description="Configure negotiated tariffs for credit clients."
                    />
                  }
                />

                <Route
                  path="/masters/mis-mapping"
                  element={
                    <ComingSoon
                      title="MIS Mapping"
                      description="Configure courier MIS column mappings."
                    />
                  }
                />
              </Route>

              {/* ================================ */}
              {/* AWB MANAGEMENT */}
              {/* ================================ */}

              <Route
                element={
                  <RoleRoute allowedRoles={OPERATIONAL_ROLES} />
                }
              >
                <Route
                  path="/awb/courier-register"
                  element={<CourierAWBRegister />}
                />

                <Route
                  path="/awb/client-register"
                  element={
                    <ComingSoon
                      title="Client AWB Register"
                      description="Allocate airwaybill numbers to credit clients."
                    />
                  }
                />

                <Route
                  path="/awb/available"
                  element={<AvailableAWBs />}
                />

                <Route
                  path="/awb/used"
                  element={
                    <ComingSoon
                      title="Used AWBs"
                      description="View used and allocated airwaybill numbers."
                    />
                  }
                />
              </Route>

              {/* ================================ */}
              {/* BILLING */}
              {/* ================================ */}

              <Route
                element={
                  <RoleRoute allowedRoles={BILLING_ROLES} />
                }
              >
                <Route
                  path="/billing/mis-upload"
                  element={
                    <ComingSoon
                      title="Upload Courier MIS"
                      description="Upload monthly courier MIS files."
                    />
                  }
                />

                <Route
                  path="/billing/reconciliation"
                  element={
                    <ComingSoon
                      title="MIS Reconciliation"
                      description="Match courier MIS records with bookings."
                    />
                  }
                />

                <Route
                  path="/billing/generate-invoice"
                  element={
                    <ComingSoon
                      title="Generate Invoice"
                      description="Generate monthly invoices for credit clients."
                    />
                  }
                />

                <Route
                  path="/billing/invoices"
                  element={
                    <ComingSoon
                      title="Invoice Register"
                      description="View generated client invoices."
                    />
                  }
                />

                <Route
                  path="/billing/payments"
                  element={
                    <ComingSoon
                      title="Payments"
                      description="Manage booking and invoice payments."
                    />
                  }
                />
              </Route>

              {/* ================================ */}
              {/* REPORTS */}
              {/* ================================ */}

              <Route
                element={
                  <RoleRoute allowedRoles={OPERATIONAL_ROLES} />
                }
              >
                <Route
                  path="/reports/bookings"
                  element={
                    <ComingSoon
                      title="Booking Report"
                      description="View walk-in and credit bookings."
                    />
                  }
                />

                <Route
                  path="/reports/couriers"
                  element={
                    <ComingSoon
                      title="Courier Report"
                      description="View courier-wise booking reports."
                    />
                  }
                />

                <Route
                  path="/reports/clients"
                  element={
                    <ComingSoon
                      title="Client Report"
                      description="View credit client booking reports."
                    />
                  }
                />

                <Route
                  path="/reports/awb"
                  element={
                    <ComingSoon
                      title="AWB Report"
                      description="View airwaybill allocation and usage."
                    />
                  }
                />

                <Route
                  path="/reports/revenue"
                  element={
                    <ComingSoon
                      title="Revenue Report"
                      description="View booking revenue and collections."
                    />
                  }
                />

                <Route
                  path="/reports/outstanding"
                  element={
                    <ComingSoon
                      title="Outstanding Report"
                      description="View outstanding credit balances."
                    />
                  }
                />
              </Route>

              {/* ================================ */}
              {/* ADMINISTRATION */}
              {/* ================================ */}

              <Route
                element={
                  <RoleRoute allowedRoles={ADMIN_ROLES} />
                }
              >
                <Route
                  path="/admin/user-approval"
                  element={<UserApproval />}
                />

                <Route
                  path="/admin/users"
                  element={<UserManagement />}
                />

                <Route
                  path="/admin/roles"
                  element={
                    <ComingSoon
                      title="Roles & Permissions"
                      description="Manage user roles and permissions."
                    />
                  }
                />
              </Route>

              {/* ================================ */}
              {/* SETTINGS */}
              {/* ================================ */}

              <Route
                element={
                  <RoleRoute
                    allowedRoles={[ROLES.SUPER_ADMIN]}
                  />
                }
              >
                <Route
                  path="/settings"
                  element={
                    <ComingSoon
                      title="Settings"
                      description="Configure Courier Billing System settings."
                    />
                  }
                />
              </Route>

              {/* PAGE NOT FOUND */}

              <Route
                path="*"
                element={
                  <ComingSoon
                    title="Page Not Found"
                    description="The requested page could not be found."
                  />
                }
              />

            </Route>
          </Route>

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
