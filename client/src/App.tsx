import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/layout/Layout";
import { LogoMark } from "./components/layout/Logo";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const RecommendPage = lazy(() => import("./pages/RecommendPage"));
const TypesPage = lazy(() => import("./pages/TypesPage"));
const ClimatePage = lazy(() => import("./pages/ClimatePage"));
const ExplorePage = lazy(() => import("./pages/ExplorePage"));
const MethodologyPage = lazy(() => import("./pages/MethodologyPage"));
const LimitationsPage = lazy(() => import("./pages/LimitationsPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function RouteLoading() {
  return (
    <div className="container-page flex min-h-[55vh] flex-col items-center justify-center gap-4 py-24">
      <span className="animate-pulse">
        <LogoMark size={44} />
      </span>
      <span className="text-xs font-bold tracking-[0.18em] text-muted uppercase">Loading</span>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<LandingPage />} />
          <Route path="recommend" element={<RecommendPage />} />
          <Route path="types" element={<TypesPage />} />
          <Route path="climate" element={<ClimatePage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="methodology" element={<MethodologyPage />} />
          <Route path="limitations" element={<LimitationsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
