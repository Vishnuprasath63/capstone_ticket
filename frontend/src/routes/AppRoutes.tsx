// src/routes/AppRoutes.tsx
//
// Generates the full React Router v7 route tree purely from navigation.config.ts.

import React, { Suspense } from "react";
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
  type RouteObject,
} from "react-router-dom";
import Spinner from "react-bootstrap/Spinner";

import AppShell, { type AppShellProps } from "../layouts/AppShell";
import { navigationModules, type NavModule } from "../config/navigation.config";

const PageLoader: React.FC = () => (
  <div
    className="d-flex align-items-center justify-content-center"
    style={{ minHeight: "60vh" }}
    role="status"
    aria-label="Loading page"
  >
    <Spinner animation="border" variant="primary" />
  </div>
);

const NotFound: React.FC = () => (
  <div className="text-center py-5">
    <i className="bi bi-exclamation-circle display-1 text-muted" aria-hidden="true" />
    <h1 className="h3 mt-3">404 — Page not found</h1>
    <p className="text-muted">The page you're looking for doesn't exist or has been moved.</p>
    <a href="/" className="btn btn-primary mt-2">Go home</a>
  </div>
);

function buildRoute(mod: NavModule, parentPath = ""): RouteObject {
  const fullSegment = mod.path.replace(/^\//, "");
  const segment = parentPath
    ? fullSegment.replace(new RegExp(`^${parentPath}/?`), "")
    : fullSegment;

  if (mod.children?.length) {
    const parentElement = (
      <Suspense fallback={<PageLoader />}>
        <mod.element />
      </Suspense>
    );
    return {
      path: segment,
      element: <Outlet />,
      children: [
        { index: true, element: <Navigate to={mod.children[0].path} replace /> },
        ...mod.children.map((child) => buildRoute(child, fullSegment)),
        { path: "*", element: parentElement },
      ],
    };
  }

  return {
    path: segment,
    element: (
      <Suspense fallback={<PageLoader />}>
        <mod.element />
      </Suspense>
    ),
  };
}

export function createAppRouter(shellProps: AppShellProps) {
  const moduleRoutes: RouteObject[] = navigationModules.map(buildRoute);
  return createBrowserRouter(
    [
      {
        path: "/",
        element: <AppShell {...shellProps} />,
        children: [
          { index: true, element: <Navigate to="/users/list" replace /> },
          { path: "forgot-password", element: <NotFound /> },
          ...moduleRoutes,
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
    { future: { v7_relativeSplatPath: true } }
  );
}

const AppRoutes: React.FC<AppShellProps> = (shellProps) => {
  const router = React.useMemo(
    () => createAppRouter(shellProps),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shellProps.currentUser.id]
  );
  return <RouterProvider router={router} />;
};

export default AppRoutes;
