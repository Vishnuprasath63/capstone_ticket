// src/components/nav/Sidebar.tsx
//
// Config-driven sidebar. Reads navigation.config.ts — NOTHING is hardcoded.
//
// Permission filtering logic:
//   • If a module has no `requiredPermission`, it is always visible.
//   • Otherwise the user must have `READ` (or the required action) on that
//     module, OR have ANY role with dataScope "ALL" (admin bypass).
//   • Parent items are hidden only when ALL of their children are hidden.

import React, { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import Nav from "react-bootstrap/Nav";
import { navigationModules, type NavModule } from "../../config/navigation.config";
import type { Permission } from "../../types/auth.types";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SidebarProps {
  /** Flat list of permissions from all of the current user's resolved roles. */
  permissions: Permission[];
  /** When true the sidebar shows icons only (desktop collapsed mode). */
  collapsed: boolean;
}

// ---------------------------------------------------------------------------
// Permission helper
// ---------------------------------------------------------------------------

function hasPermission(
  permissions: Permission[],
  module: string,
  action: string
): boolean {
  // Admin bypass — any permission with ALL data scope grants full visibility
  if (permissions.some((p) => p.dataScope === "ALL")) return true;
  return permissions.some(
    (p) =>
      p.module === module &&
      p.actions.includes(action as Permission["actions"][number])
  );
}

function isVisible(mod: NavModule, permissions: Permission[]): boolean {
  if (!mod.requiredPermission) return true;
  return hasPermission(
    permissions,
    mod.requiredPermission.module,
    mod.requiredPermission.action
  );
}

// ---------------------------------------------------------------------------
// Sub-item (leaf nav link)
// ---------------------------------------------------------------------------

const SidebarLeafItem: React.FC<{
  mod: NavModule;
  collapsed: boolean;
}> = ({ mod, collapsed }) => {
  const location = useLocation();
  const isActive =
    location.pathname === mod.path ||
    location.pathname.startsWith(mod.path + "/");

  return (
    <Nav.Item>
      <NavLink
        to={mod.path}
        className={({ isActive: routerActive }) =>
          [
            collapsed
              ? "nav-link d-flex align-items-center justify-content-center py-2 px-0"
              : "nav-link d-flex align-items-center gap-2 px-3 py-2",
            "text-white-50",
            routerActive || isActive
              ? "active bg-primary bg-opacity-25 text-white rounded"
              : "shell-nav-link",
          ].join(" ")
        }
        aria-label={collapsed ? mod.label : undefined}
        title={collapsed ? mod.label : undefined}
        style={collapsed ? { width: "100%" } : undefined}
      >
        <i className={`bi ${mod.icon} fs-5 flex-shrink-0`} aria-hidden="true" />
        {!collapsed && (
          <span className="small text-truncate">{mod.label}</span>
        )}
      </NavLink>
    </Nav.Item>
  );
};

// ---------------------------------------------------------------------------
// Parent item with collapsible children
// ---------------------------------------------------------------------------

const SidebarParentItem: React.FC<{
  mod: NavModule;
  permissions: Permission[];
  collapsed: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onOpen: () => void;
}> = ({ mod, permissions, collapsed, isOpen, onToggle, onOpen }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const isAncestorActive = location.pathname.startsWith(mod.path);

  const handleRowClick = () => {
    navigate(mod.path);
    onOpen();
  };

  const handleChevronClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggle();
  };

  const visibleChildren = (mod.children ?? []).filter((child) =>
    isVisible(child, permissions)
  );

  // Hide parent if no children pass the permission check
  if (visibleChildren.length === 0 && !isVisible(mod, permissions)) {
    return null;
  }

  // Collapsed desktop mode: render as icon-only link with tooltip
  if (collapsed) {
    return (
      <Nav.Item>
        <NavLink
          to={mod.path}
          className={({ isActive }) =>
            [
              "nav-link d-flex align-items-center justify-content-center py-2",
              "text-white-50",
              isActive || isAncestorActive
                ? "active bg-primary bg-opacity-25 text-white rounded"
                : "shell-nav-link",
            ].join(" ")
          }
          aria-label={mod.label}
          title={mod.label}
        >
          <i className={`bi ${mod.icon} fs-5`} aria-hidden="true" />
        </NavLink>
      </Nav.Item>
    );
  }

  return (
    <Nav.Item>
      {/* Parent toggle button & redirect link */}
      <div
        className={[
          "d-flex align-items-center justify-content-between w-100 px-3 py-2",
          "text-white-50 shell-nav-link",
          isAncestorActive ? "text-white" : "",
        ].join(" ")}
        onClick={handleRowClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleRowClick();
          }
        }}
        aria-expanded={isOpen}
        aria-label={`${mod.label} section`}
        style={{ cursor: "pointer" }}
      >
        <span className="d-flex align-items-center gap-2">
          <i className={`bi ${mod.icon} flex-shrink-0`} aria-hidden="true" />
          <span className="small text-truncate">{mod.label}</span>
        </span>
        <button
          type="button"
          className="btn btn-link p-0 text-inherit border-0 text-white-50"
          onClick={handleChevronClick}
          aria-label={isOpen ? `Collapse ${mod.label}` : `Expand ${mod.label}`}
        >
          <i
            className={`bi ${isOpen ? "bi-chevron-down" : "bi-chevron-right"} small`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Children */}
      {isOpen && (
        <div className="ps-3">
          {visibleChildren.map((child) => (
            <SidebarLeafItem
              key={child.id}
              mod={child}
              collapsed={false}
            />
          ))}
        </div>
      )}
    </Nav.Item>
  );
};

// ---------------------------------------------------------------------------
// Sidebar root
// ---------------------------------------------------------------------------

const Sidebar: React.FC<SidebarProps> = ({ permissions, collapsed }) => {
  const location = useLocation();

  const activeParentMod = navigationModules.find(
    (mod) => mod.children?.length && location.pathname.startsWith(mod.path)
  );

  const [openModuleId, setOpenModuleId] = useState<string | null>(
    () => activeParentMod?.id ?? null
  );

  // Re-open the active section whenever the route changes (e.g. deep link)
  useEffect(() => {
    if (activeParentMod) {
      setOpenModuleId(activeParentMod.id);
    }
  }, [location.pathname, activeParentMod]);

  const visibleModules = navigationModules.filter((mod) => {
    // Show parent if at least one child is visible, or the parent itself is
    if (mod.children?.length) {
      const anyChild = mod.children.some((c) => isVisible(c, permissions));
      return anyChild || isVisible(mod, permissions);
    }
    return isVisible(mod, permissions);
  });

  return (
    <Nav
      id="shell-sidebar"
      className="flex-column py-2 overflow-x-hidden"
      aria-label="Sidebar navigation"
      style={{ width: "100%", minHeight: "100%" }}
    >
      {visibleModules.map((mod) =>
        mod.children?.length ? (
          <SidebarParentItem
            key={mod.id}
            mod={mod}
            permissions={permissions}
            collapsed={collapsed}
            isOpen={openModuleId === mod.id}
            onToggle={() =>
              setOpenModuleId((prev) => (prev === mod.id ? null : mod.id))
            }
            onOpen={() => setOpenModuleId(mod.id)}
          />
        ) : (
          <SidebarLeafItem
            key={mod.id}
            mod={mod}
            collapsed={collapsed}
          />
        )
      )}
    </Nav>
  );
};

export default Sidebar;
