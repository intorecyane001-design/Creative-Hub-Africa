import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth';
import Layout from './components/Layout';
import RequireAuth from './components/RequireAuth';
import HomePage from './pages/HomePage';
import ProductPage from './pages/ProductPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CheckoutPage from './pages/CheckoutPage';
import OrdersPage from './pages/OrdersPage';
import CoursePlayerPage from './pages/CoursePlayerPage';
import NotFoundPage from './pages/NotFoundPage';
// Seller dashboard
import SellerDashboardPage from './pages/SellerDashboardPage';
import SellerProductsPage from './pages/SellerProductsPage';
import SellerProductFormPage from './pages/SellerProductFormPage';
import SellerOrdersPage from './pages/SellerOrdersPage';
import SellerWithdrawalsPage from './pages/SellerWithdrawalsPage';
// Admin panel
import AdminOverviewPage from './pages/AdminOverviewPage';
import AdminSellersPage from './pages/AdminSellersPage';
import AdminProductsPage from './pages/AdminProductsPage';
import AdminOrdersPage from './pages/AdminOrdersPage';
import AdminWithdrawalsPage from './pages/AdminWithdrawalsPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/products/:id" element={<ProductPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/checkout/:orderId"
              element={
                <RequireAuth>
                  <CheckoutPage />
                </RequireAuth>
              }
            />
            <Route
              path="/orders"
              element={
                <RequireAuth role="buyer">
                  <OrdersPage />
                </RequireAuth>
              }
            />
            <Route
              path="/courses/:courseId"
              element={
                <RequireAuth>
                  <CoursePlayerPage />
                </RequireAuth>
              }
            />
            <Route
              path="/seller"
              element={
                <RequireAuth role="seller">
                  <SellerDashboardPage />
                </RequireAuth>
              }
            />
            <Route
              path="/seller/products"
              element={
                <RequireAuth role="seller">
                  <SellerProductsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/seller/products/new"
              element={
                <RequireAuth role="seller">
                  <SellerProductFormPage />
                </RequireAuth>
              }
            />
            <Route
              path="/seller/products/:id/edit"
              element={
                <RequireAuth role="seller">
                  <SellerProductFormPage />
                </RequireAuth>
              }
            />
            <Route
              path="/seller/orders"
              element={
                <RequireAuth role="seller">
                  <SellerOrdersPage />
                </RequireAuth>
              }
            />
            <Route
              path="/seller/withdrawals"
              element={
                <RequireAuth role="seller">
                  <SellerWithdrawalsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAuth role="admin">
                  <AdminOverviewPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/sellers"
              element={
                <RequireAuth role="admin">
                  <AdminSellersPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/products"
              element={
                <RequireAuth role="admin">
                  <AdminProductsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/orders"
              element={
                <RequireAuth role="admin">
                  <AdminOrdersPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/withdrawals"
              element={
                <RequireAuth role="admin">
                  <AdminWithdrawalsPage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
