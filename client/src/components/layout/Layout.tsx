import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { copy } from "../../i18n";
import { Header } from "./Header";
import { Footer } from "./Footer";

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const element = document.getElementById(hash.slice(1));
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname, hash]);

  return null;
}

export function Layout() {
  return (
    <div id="top" className="flex min-h-screen flex-col">
      <a href="#main-content" className="sr-only-focusable btn btn-primary fixed top-3 left-3 z-50">
        {copy.nav.skip}
      </a>
      <ScrollToTop />
      <Header />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
