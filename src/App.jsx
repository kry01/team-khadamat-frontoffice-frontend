/*
// App.tsx
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Profile from "./pages/Profile";
import EspacePersonnel from "./pages/EspacePersonnel";
import CentreEstivageDetails from "./pages/EstivageDetails.js";
import EstivageDetails from "./pages/EstivageDetails.js";
import DossierEstivageFlow from "./pages/DossierEstivageFlow.js";
import DossierEstivageView from "./pages/DossierEstivageView.js";
import EstivageReservationFlow from "./pages/EstivageReservationFlow.js";
import { AuthProvider, useAuth } from "./contexts/AuthContext.jsx";
import { useEffect } from "react";
import Success from "./pages/Success.jsx";
import PaiementReturn from "./pages/PaiementReturn.js";
import Fail from "./pages/Fail.jsx";
import EstivageReservationFlowSimplified from "./pages/EstivageReservationFlowSimplified.js";
import Cancel from "./pages/Cancel.jsx";
import ScanDocumentEstivageFlow from "./pages/ScanDocumentEstivageFlow.js";
import EstivageHorsEte from "./pages/EstivageHorsEte.js";
import EstivageHorsEteReservationFlow from "./pages/EstivageHorsEteReservationFlow.js";
import DossierEstivageHorsEteView from "./pages/DossierEstivageHorsEteView.js";
import SubventionPc from "./pages/SubventionPc.tsx";
import ChatbotWidget from "./components/ChatbotWidget.jsx";

const PROJET_1_LOGIN_URL = import.meta.env.VITE_PROJET_1_LOGIN_URL;

const LoadingScreen = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
    <div className="spinner-border text-primary" role="status">
      <span className="visually-hidden">Chargement...</span>
    </div>
    <p className="mt-3">Initialisation de votre session...</p>
  </div>
);

// useAuth() is now called INSIDE the component
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, logout, loading } = useAuth();

  const handleLogout = () => {
    logout();
    window.location.replace(PROJET_1_LOGIN_URL);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (token && !localStorage.getItem('jwt_token')) {
      localStorage.setItem('jwt_token', token);
      window.location.reload();
    }
  }, []);

  if (loading) return <LoadingScreen />;

  if (!isAuthenticated) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column' }}>
        <div className="alert alert-warning" role="alert">
          <h4 className="alert-heading">Session expirée</h4>
          <p>Veuillez vous reconnecter pour accéder à cette page.</p>
          <hr />
          <button className="btn btn-primary" onClick={handleLogout}>
            Se connecter
          </button>
        </div>
      </div>
    );
  }

  return children;
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<EspacePersonnel />} />
      <Route path="/espace-personnel" element={<EspacePersonnel />} />
      <Route path="/centre-estivage-page" element={<CentreEstivageDetails />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/estivage" element={<EstivageDetails />} />
      <Route path="/dossier-estivage/flow" element={<DossierEstivageFlow />} />
      <Route path="/dossier-estivage/details" element={<DossierEstivageView />} />
      <Route path="/estivage/reservation-flow" element={<EstivageReservationFlow />} />
      <Route path="/estivage/reservation-flow-simplified" element={<EstivageReservationFlowSimplified />} />
      <Route path="/success" element={<Success />} />
      <Route path="/fail" element={<Fail />} />
      <Route path="/cancel" element={<Cancel />} />
      <Route path="/paiement/retour" element={<PaiementReturn />} />
      <Route path="/estivage/scan-documents" element={<ScanDocumentEstivageFlow />} />
      <Route path="/estivage-hors-ete" element={<EstivageHorsEte />} />
      <Route path="/estivage-hors-ete/reservation-flow" element={<EstivageHorsEteReservationFlow />} />
      <Route path="/dossier-estivage-hors-ete/details" element={<DossierEstivageHorsEteView />} />
      <Route path="/subvention-pc" element={<SubventionPc />} />



    </Routes>
  );
}

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <ProtectedRoute>
                    <>
                        <AppRoutes />
                        {/!* Bulle du chatbot, visible sur toutes les pages de l'espace adhérent *!/}
                        <ChatbotWidget />
                    </>
                </ProtectedRoute>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
*/
// App.jsx
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Profile from "./pages/Profile";
import EspacePersonnel from "./pages/EspacePersonnel";
import CentreEstivageDetails from "./pages/EstivageDetails.js";
import EstivageDetails from "./pages/EstivageDetails.js";
import DossierEstivageFlow from "./pages/DossierEstivageFlow.js";
import DossierEstivageView from "./pages/DossierEstivageView.js";
import EstivageReservationFlow from "./pages/EstivageReservationFlow.js";
import { AuthProvider, useAuth } from "./contexts/AuthContext.jsx";
import { useEffect } from "react";
import Success from "./pages/Success.jsx";
import PaiementReturn from "./pages/PaiementReturn.js";
import Fail from "./pages/Fail.jsx";
import EstivageReservationFlowSimplified from "./pages/EstivageReservationFlowSimplified.js";
import Cancel from "./pages/Cancel.jsx";
import ScanDocumentEstivageFlow from "./pages/ScanDocumentEstivageFlow.js";
import EstivageHorsEte from "./pages/EstivageHorsEte.js";
import EstivageHorsEteReservationFlow from "./pages/EstivageHorsEteReservationFlow.js";
import DossierEstivageHorsEteView from "./pages/DossierEstivageHorsEteView.js";
import MesDemandes from "./pages/MesDemandes.tsx";
import DetailDemandeSubventionPc from "./pages/DetailDemandeSubventionPc.tsx";
import ChatbotWidget from "./components/ChatbotWidget.jsx";
import SubventionPcPrestation from "./pages/SubventionPcPrestation.tsx";
import SubventionPcFlow from "./pages/SubventionPcFlow.tsx";
import { PretFrontLayout } from "./pages/pret/PretFrontShell";
import { PretDashboardPage } from "./pages/pret/PretDashboardPage";
import { PretCatalogPage } from "./pages/pret/PretCatalogPage";
import { PretPrestationDetailPage } from "./pages/pret/PretPrestationDetailPage";
import { PretDemandeWizardPage } from "./pages/pret/PretDemandeWizardPage";
import { PretMesDemandesPage } from "./pages/pret/PretMesDemandesPage";
import { PretDemandeTrackingPage } from "./pages/pret/PretDemandeTrackingPage";
import { PretSimulationPage } from "./pages/pret/PretSimulationPage";

const PROJET_1_LOGIN_URL = import.meta.env.VITE_PROJET_1_LOGIN_URL;

const LoadingScreen = () => (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Chargement...</span>
        </div>
        <p className="mt-3">Initialisation de votre session...</p>
    </div>
);

// useAuth() is now called INSIDE the component
const ProtectedRoute = ({ children }) => {
    const { isAuthenticated, logout, loading } = useAuth();

    const handleLogout = () => {
        logout();
        window.location.replace(PROJET_1_LOGIN_URL);
    };

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const token = params.get('token');
        if (token && !localStorage.getItem('jwt_token')) {
            localStorage.setItem('jwt_token', token);
            window.location.reload();
        }
    }, []);

    if (loading) return <LoadingScreen />;

    if (!isAuthenticated) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column' }}>
                <div className="alert alert-warning" role="alert">
                    <h4 className="alert-heading">Session expirée</h4>
                    <p>Veuillez vous reconnecter pour accéder à cette page.</p>
                    <hr />
                    <button className="btn btn-primary" onClick={handleLogout}>
                        Se connecter
                    </button>
                </div>
            </div>
        );
    }

    return children;
};

function AppRoutes() {
    return (
        <Routes>
            <Route path="/" element={<EspacePersonnel />} />
            <Route path="/espace-personnel" element={<EspacePersonnel />} />
            <Route path="/centre-estivage-page" element={<CentreEstivageDetails />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/estivage" element={<EstivageDetails />} />
            <Route path="/dossier-estivage/flow" element={<DossierEstivageFlow />} />
            <Route path="/dossier-estivage/details" element={<DossierEstivageView />} />
            <Route path="/estivage/reservation-flow" element={<EstivageReservationFlow />} />
            <Route path="/estivage/reservation-flow-simplified" element={<EstivageReservationFlowSimplified />} />
            <Route path="/success" element={<Success />} />
            <Route path="/fail" element={<Fail />} />
            <Route path="/cancel" element={<Cancel />} />
            <Route path="/paiement/retour" element={<PaiementReturn />} />
            <Route path="/estivage/scan-documents" element={<ScanDocumentEstivageFlow />} />
            <Route path="/estivage-hors-ete" element={<EstivageHorsEte />} />
            <Route path="/estivage-hors-ete/reservation-flow" element={<EstivageHorsEteReservationFlow />} />
            <Route path="/dossier-estivage-hors-ete/details" element={<DossierEstivageHorsEteView />} />
            <Route path="/subvention-pc" element={<SubventionPcPrestation />} />
            <Route path="/subvention-pc-flow" element={<SubventionPcFlow />} />

            {/* Subvention PC : tableau des demandes envoyées et page de détail avec les documents scannés */}
            <Route path="/mes-demandes" element={<MesDemandes />} />
            <Route path="/subvention-pc/details" element={<DetailDemandeSubventionPc />} />

            {/* Module Prêts & Dons — Espace Adhérent FOS-MEF */}
            <Route path="/pret" element={<PretFrontLayout />}>
                <Route index element={<PretDashboardPage />} />
                <Route path="prestations" element={<PretCatalogPage />} />
                <Route path="prestations/:versionId" element={<PretPrestationDetailPage />} />
                <Route path="demande/:versionId" element={<PretDemandeWizardPage />} />
                <Route path="mes-demandes" element={<PretMesDemandesPage />} />
                <Route path="mes-demandes/:demandeId" element={<PretDemandeTrackingPage />} />
                <Route path="simulation" element={<PretSimulationPage />} />
            </Route>
        </Routes>
    );
}

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <ProtectedRoute>
                    <>
                        <AppRoutes />
                        {/* Bulle du chatbot, visible sur toutes les pages de l'espace adhérent
                        <ChatbotWidget /> */}
                    </>
                </ProtectedRoute>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
