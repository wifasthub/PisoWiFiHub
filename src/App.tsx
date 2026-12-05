import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StorefrontVisitorTracker } from './components/StorefrontVisitorTracker';
import { StoreProvider } from './context/StoreContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { ArticlesPage } from './pages/ArticlesPage';
import { CatalogPage } from './pages/CatalogPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ComparePage } from './pages/ComparePage';
import { HomePage } from './pages/HomePage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { RedirectPage } from './pages/RedirectPage';
import { ReviewsPage } from './pages/ReviewsPage';
import {
  AboutPage,
  AffiliateDisclosurePage,
  ContactPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/StaticInfoPages';

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <HashRouter>
          <StorefrontVisitorTracker />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/products" element={<CatalogPage mode="all" />} />
            <Route path="/deals" element={<CatalogPage mode="deals" />} />
            <Route path="/trending" element={<CatalogPage mode="trending" />} />
            <Route path="/featured" element={<CatalogPage mode="featured" />} />
            <Route path="/product/:slug" element={<ProductDetailsPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/reviews" element={<ReviewsPage />} />
            <Route path="/guides" element={<ArticlesPage filterType="guide" />} />
            <Route path="/blog" element={<ArticlesPage />} />
            <Route path="/blog/:slug" element={<ArticleDetailPage />} />
            <Route path="/guides/:slug" element={<ArticleDetailPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/affiliate-disclosure" element={<AffiliateDisclosurePage />} />
            <Route path="/go/:productId" element={<RedirectPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </StoreProvider>
    </ErrorBoundary>
  );
}
