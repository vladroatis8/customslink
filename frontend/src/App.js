import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import AdminHome from './pages/AdminHome';
import ClientHome from './pages/ClientHome';
import ClientsPage from './pages/ClientsPage';
import ClientForm from './pages/ClientForm';
import ClientDetailPage from './pages/ClientDetailPage';
import ShipmentForm from './pages/ShipmentForm';
import ShipmentDetailPage from './pages/ShipmentDetailPage';
import ClientShipmentForm from './pages/ClientShipmentForm';
import ClientShipmentDetail from './pages/ClientShipmentDetail';
import AllShipmentsPage from './pages/AllShipmentsPage';
import ProfilePage from './pages/ProfilePage';
import TaricSearchPage from './pages/TaricSearchPage';
import TariffCalculatorPage from './pages/TariffCalculatorPage';

function DashboardRouter() {
    const { user } = useAuth();
    if (user?.role === 'CLIENT') return <ClientHome />;
    return <AdminHome />;
}

/**
 * Arata pagina dosarului in functie de rol:
 * ADMIN → ShipmentDetailPage (briefing AI, date extrase, documente)
 * CLIENT → ClientShipmentDetail (status, documente, upload nou)
 */
function ShipmentDetailRouter() {
    const { user } = useAuth();
    if (user?.role === 'CLIENT') return <ClientShipmentDetail />;
    return <ShipmentDetailPage />;
}

function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />

                    <Route path="/dashboard" element={
                        <ProtectedRoute>
                            <Layout><DashboardRouter /></Layout>
                        </ProtectedRoute>
                    } />

                    {/* ===== RUTE ADMIN ===== */}
                    <Route path="/dashboard/clients" element={
                        <ProtectedRoute><Layout><ClientsPage /></Layout></ProtectedRoute>
                    } />
                    <Route path="/dashboard/shipments" element={
                        <ProtectedRoute><Layout><AllShipmentsPage /></Layout></ProtectedRoute>
                    } />
                    <Route path="/dashboard/clients/new" element={
                        <ProtectedRoute><Layout><ClientForm /></Layout></ProtectedRoute>
                    } />
                    <Route path="/dashboard/clients/edit/:id" element={
                        <ProtectedRoute><Layout><ClientForm /></Layout></ProtectedRoute>
                    } />
                    <Route path="/dashboard/client/:id" element={
                        <ProtectedRoute><Layout><ClientDetailPage /></Layout></ProtectedRoute>
                    } />
                    <Route path="/dashboard/client/:clientId/shipment/new" element={
                        <ProtectedRoute><Layout><ShipmentForm /></Layout></ProtectedRoute>
                    } />
                    <Route path="/dashboard/client/:clientId/shipment/edit/:shipmentId" element={
                        <ProtectedRoute><Layout><ShipmentForm /></Layout></ProtectedRoute>
                    } />
                    <Route path="/dashboard/taric" element={
                        <ProtectedRoute><Layout><TaricSearchPage /></Layout></ProtectedRoute>
                    } />
                    <Route path="/dashboard/calculator" element={
                        <ProtectedRoute><Layout><TariffCalculatorPage /></Layout></ProtectedRoute>
                    } />
                    
                    {/* ===== RUTA PROFIL — disponibila pentru ambele roluri ===== */}
                    <Route path="/dashboard/profil" element={
                        <ProtectedRoute>
                            <Layout><ProfilePage /></Layout>
                        </ProtectedRoute>
                    } />
                    
                    {/* ===== RUTA PARTAJATA — arata pagina diferita per rol ===== */}
                    <Route path="/dashboard/shipment/:shipmentId/detail" element={
                        <ProtectedRoute>
                            <Layout><ShipmentDetailRouter /></Layout>
                        </ProtectedRoute>
                    } />

                    {/* ===== RUTE CLIENT ===== */}
                    <Route path="/dashboard/shipment/new" element={
                        <ProtectedRoute><Layout><ClientShipmentForm /></Layout></ProtectedRoute>
                    } />

                    <Route path="*" element={<Navigate to="/login" replace />} />
                </Routes>
            </BrowserRouter>

            <ToastContainer position="top-right" autoClose={4000} hideProgressBar={false} closeOnClick pauseOnHover theme="light" />
        </AuthProvider>
    );
}

export default App;
