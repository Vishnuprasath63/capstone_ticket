// src/layouts/AppShell.tsx
//
// Top-level layout wrapper. Rendered as the parent route element in
// AppRoutes.tsx so every authenticated page shares this chrome.

import React, { useCallback, useEffect, useState } from "react";
import { Link, Outlet, useLocation, useMatches } from "react-router-dom";
import Breadcrumb from "react-bootstrap/Breadcrumb";
import Container from "react-bootstrap/Container";
import Offcanvas from "react-bootstrap/Offcanvas";

import TopNavbar from "../components/nav/TopNavbar";
import Sidebar from "../components/nav/Sidebar";
import { navigationModules } from "../config/navigation.config";
import type { CurrentUser } from "../types/auth.types";

export interface AppShellProps {
  currentUser: CurrentUser;
  notificationCount?: number;
  onSearch?: (query: string) => void;
  onLogout?: () => void;
  onProfileClick?: () => void;
  onSettingsClick?: () => void;
}

const SIDEBAR_STORAGE_KEY = "shell:sidebarCollapsed";
const MOBILE_BREAKPOINT = 992;

function buildBreadcrumbs(pathname: string): { label: string; path: string }[] {
  const crumbs: { label: string; path: string }[] = [{ label: "Home", path: "/" }];
  let accumulated = "";
  for (const segment of pathname.split("/").filter(Boolean)) {
    accumulated += `/${segment}`;
    const allMods = navigationModules.flatMap((m) => [m, ...(m.children ?? [])]);
    const match = allMods.find((m) => m.path === accumulated);
    crumbs.push({ label: match?.label ?? segment, path: accumulated });
  }
  return crumbs;
}

const AppShell: React.FC<AppShellProps> = ({
  currentUser,
  notificationCount = 0,
  onSearch,
  onLogout,
  onProfileClick,
  onSettingsClick,
}) => {
  const location = useLocation();
  useMatches();

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true"; }
    catch { return false; }
  });

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < MOBILE_BREAKPOINT);

  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const breadcrumbs = buildBreadcrumbs(location.pathname);
  const permissions = currentUser.roles.flatMap((r) => r.permissions);

  return (
    <div className="d-flex flex-column vh-100 overflow-hidden">
      <TopNavbar
        currentUser={currentUser}
        notificationCount={notificationCount}
        onSearch={onSearch}
        onLogout={onLogout}
        onProfileClick={onProfileClick}
        onSettingsClick={onSettingsClick}
        onMenuToggle={isMobile ? () => setMobileOpen(true) : toggleSidebar}
        sidebarCollapsed={sidebarCollapsed}
      />

      <div className="d-flex flex-grow-1 overflow-hidden">
        {!isMobile && (
          <aside
            className={`shell-sidebar bg-dark text-white flex-shrink-0${sidebarCollapsed ? " shell-sidebar--collapsed" : ""}`}
            style={{ width: sidebarCollapsed ? "64px" : "240px", overflowX: "hidden", overflowY: "auto" }}
            aria-label="Main navigation"
          >
            <Sidebar permissions={permissions} collapsed={sidebarCollapsed} />
          </aside>
        )}

        {isMobile && (
          <Offcanvas
            show={mobileOpen}
            onHide={() => setMobileOpen(false)}
            placement="start"
            className="bg-dark text-white"
            style={{ width: "240px" }}
            aria-labelledby="offcanvas-nav-title"
          >
            <Offcanvas.Header closeButton closeVariant="white">
              <Offcanvas.Title id="offcanvas-nav-title">Navigation</Offcanvas.Title>
            </Offcanvas.Header>
            <Offcanvas.Body className="p-0">
              <Sidebar permissions={permissions} collapsed={false} />
            </Offcanvas.Body>
          </Offcanvas>
        )}

        <main className="flex-grow-1 overflow-auto bg-light">
          <div className="border-bottom bg-white px-3 py-2">
            <Breadcrumb>
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <Breadcrumb.Item
                    key={crumb.path}
                    active={isLast}
                    linkAs={isLast ? undefined : Link}
                    linkProps={isLast ? undefined : { to: crumb.path }}
                  >
                    {crumb.label}
                  </Breadcrumb.Item>
                );
              })}
            </Breadcrumb>
          </div>
          <Container fluid className="py-4 px-3 px-md-4">
            <Outlet />
          </Container>
        </main>
      </div>
    </div>
  );
};

export default AppShell;
