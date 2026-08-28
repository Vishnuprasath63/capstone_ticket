// src/config/navigation.config.ts
//
// ─────────────────────────────────────────────────────────────────────────────
// CENTRAL NAVIGATION REGISTRY
// ─────────────────────────────────────────────────────────────────────────────
// Sidebar, Navbar, and Router are all generated from this array.
//
// Team 1 routes point to real page implementations.
// All other team routes render <PlaceholderPage> until each team builds theirs.
// To claim a route: replace the `placeholder(...)` call with a real lazy import.
// ─────────────────────────────────────────────────────────────────────────────

import { lazy } from "react";
import React from "react";
import type { PermissionAction } from "../types/auth.types";
import PlaceholderPage from "../components/shared/PlaceholderPage";

export interface RequiredPermission {
  module: string;
  action: PermissionAction;
}

export interface NavModule {
  id: string;
  label: string;
  icon: string;
  path: string;
  teamOwner: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  element: React.LazyExoticComponent<React.ComponentType<any>>;
  children?: NavModule[];
  requiredPermission?: RequiredPermission;
}

// ── Placeholder factory ──────────────────────────────────────────────────────
// Creates a lazy component that renders PlaceholderPage for a given team/module.
// No file on disk is needed — the component is constructed inline.
function placeholder(
  teamNumber: number,
  teamName: string,
  moduleName: string
): React.LazyExoticComponent<React.ComponentType> {
  return lazy(() =>
    Promise.resolve({
      default: () =>
        React.createElement(PlaceholderPage, { teamNumber, teamName, moduleName }),
    })
  );
}

// ─────────────────────────────────────────────────────────────────────────────

export const navigationModules: NavModule[] = [
  // ── Team 1 – Authentication, Users, Roles ────────────────────────────────
  {
    id: "auth",
    label: "Users & Access",
    icon: "bi-people-fill",
    path: "/users",
    teamOwner: 1,
    element: lazy(() => import("../modules/team01-auth/pages/UserManagementPage")),
    requiredPermission: { module: "users", action: "READ" },
    children: [
      {
        id: "auth-users",
        label: "Users",
        icon: "bi-person",
        path: "/users/list",
        teamOwner: 1,
        element: lazy(() => import("../modules/team01-auth/pages/UserManagementPage")),
        requiredPermission: { module: "users", action: "READ" },
      },
      {
        id: "auth-roles",
        label: "Roles & Permissions",
        icon: "bi-shield-lock",
        path: "/users/roles",
        teamOwner: 1,
        element: lazy(() => import("../modules/team01-auth/pages/RolesPermissionsPage")),
        requiredPermission: { module: "roles", action: "READ" },
      },
      {
        id: "auth-profile",
        label: "My Profile",
        icon: "bi-person-circle",
        path: "/users/profile",
        teamOwner: 1,
        element: lazy(() => import("../modules/team01-auth/pages/MyProfilePage")),
      },
    ],
  },

  // ── Team 2 – Customers ────────────────────────────────────────────────────
  {
    id: "customers",
    label: "Customers",
    icon: "bi-building",
    path: "/customers",
    teamOwner: 2,
    element: placeholder(2, "Team 2 – Customers", "Customers"),
    requiredPermission: { module: "customers", action: "READ" },
    children: [
      {
        id: "customers-orgs",
        label: "Organizations",
        icon: "bi-buildings",
        path: "/customers/organizations",
        teamOwner: 2,
        element: placeholder(2, "Team 2 – Customers", "Organizations"),
        requiredPermission: { module: "organizations", action: "READ" },
      },
      {
        id: "customers-contacts",
        label: "Contacts",
        icon: "bi-person-lines-fill",
        path: "/customers/contacts",
        teamOwner: 2,
        element: placeholder(2, "Team 2 – Customers", "Contacts"),
        requiredPermission: { module: "contacts", action: "READ" },
      },
      {
        id: "customers-assets",
        label: "Assets",
        icon: "bi-pc-display",
        path: "/customers/assets",
        teamOwner: 2,
        element: placeholder(2, "Team 2 – Customers", "Assets"),
        requiredPermission: { module: "assets", action: "READ" },
      },
    ],
  },

  // ── Team 3 – Tickets ──────────────────────────────────────────────────────
  {
    id: "tickets",
    label: "Tickets",
    icon: "bi-ticket-detailed-fill",
    path: "/tickets",
    teamOwner: 3,
    element: placeholder(3, "Team 3 – Tickets", "Tickets"),
    requiredPermission: { module: "tickets", action: "READ" },
    children: [
      {
        id: "tickets-all",
        label: "All Tickets",
        icon: "bi-ticket",
        path: "/tickets/all",
        teamOwner: 3,
        element: placeholder(3, "Team 3 – Tickets", "All Tickets"),
        requiredPermission: { module: "tickets", action: "READ" },
      },
      {
        id: "tickets-mine",
        label: "My Tickets",
        icon: "bi-person-check",
        path: "/tickets/mine",
        teamOwner: 3,
        element: placeholder(3, "Team 3 – Tickets", "My Tickets"),
        requiredPermission: { module: "tickets", action: "READ" },
      },
      {
        id: "tickets-catalogue",
        label: "Service Catalogue",
        icon: "bi-grid",
        path: "/tickets/catalogue",
        teamOwner: 3,
        element: placeholder(3, "Team 3 – Tickets", "Service Catalogue"),
        requiredPermission: { module: "service_catalogue", action: "READ" },
      },
      {
        id: "tickets-new",
        label: "New Ticket",
        icon: "bi-plus-circle",
        path: "/tickets/new",
        teamOwner: 3,
        element: placeholder(3, "Team 3 – Tickets", "New Ticket"),
        requiredPermission: { module: "tickets", action: "CREATE" },
      },
    ],
  },

  // ── Team 4 – Queues ───────────────────────────────────────────────────────
  {
    id: "queues",
    label: "Queues & Views",
    icon: "bi-funnel-fill",
    path: "/queues",
    teamOwner: 4,
    element: placeholder(4, "Team 4 – Queues", "Queues & Views"),
    requiredPermission: { module: "queues", action: "READ" },
    children: [
      {
        id: "queues-list",
        label: "Ticket Queues",
        icon: "bi-stack",
        path: "/queues/list",
        teamOwner: 4,
        element: placeholder(4, "Team 4 – Queues", "Ticket Queues"),
        requiredPermission: { module: "queues", action: "READ" },
      },
      {
        id: "queues-views",
        label: "Saved Views",
        icon: "bi-bookmark-star",
        path: "/queues/views",
        teamOwner: 4,
        element: placeholder(4, "Team 4 – Queues", "Saved Views"),
        requiredPermission: { module: "saved_views", action: "READ" },
      },
    ],
  },

  // ── Team 5 – Conversations ────────────────────────────────────────────────
  {
    id: "conversations",
    label: "Conversations",
    icon: "bi-chat-left-text-fill",
    path: "/conversations",
    teamOwner: 5,
    element: placeholder(5, "Team 5 – Messages", "Conversations"),
    requiredPermission: { module: "messages", action: "READ" },
  },

  // ── Team 6 – Workflow & SLA ───────────────────────────────────────────────
  {
    id: "workflow",
    label: "Workflow & SLA",
    icon: "bi-diagram-2-fill",
    path: "/workflow",
    teamOwner: 6,
    element: placeholder(6, "Team 6 – Workflow", "Workflow & SLA"),
    requiredPermission: { module: "workflow", action: "READ" },
    children: [
      {
        id: "workflow-rules",
        label: "Automation Rules",
        icon: "bi-lightning-charge",
        path: "/workflow/rules",
        teamOwner: 6,
        element: placeholder(6, "Team 6 – Workflow", "Automation Rules"),
        requiredPermission: { module: "workflow", action: "READ" },
      },
      {
        id: "workflow-sla",
        label: "SLA Policies",
        icon: "bi-clock-history",
        path: "/workflow/sla",
        teamOwner: 6,
        element: placeholder(6, "Team 6 – Workflow", "SLA Policies"),
        requiredPermission: { module: "sla", action: "READ" },
      },
    ],
  },

  // ── Team 7 – Notifications ────────────────────────────────────────────────
  {
    id: "notifications",
    label: "Notifications",
    icon: "bi-bell-fill",
    path: "/notifications",
    teamOwner: 7,
    element: placeholder(7, "Team 7 – Notifications", "Notifications"),
    requiredPermission: { module: "notifications", action: "READ" },
    children: [
      {
        id: "notifications-inbox",
        label: "Inbox",
        icon: "bi-inbox",
        path: "/notifications/inbox",
        teamOwner: 7,
        element: placeholder(7, "Team 7 – Notifications", "Inbox"),
        requiredPermission: { module: "notifications", action: "READ" },
      },
      {
        id: "notifications-channels",
        label: "Channels",
        icon: "bi-broadcast",
        path: "/notifications/channels",
        teamOwner: 7,
        element: placeholder(7, "Team 7 – Notifications", "Channels"),
        requiredPermission: { module: "channels", action: "READ" },
      },
    ],
  },

  // ── Team 8 – Knowledge Base ───────────────────────────────────────────────
  {
    id: "knowledge-base",
    label: "Knowledge Base",
    icon: "bi-book-half",
    path: "/knowledge-base",
    teamOwner: 8,
    element: placeholder(8, "Team 8 – Knowledge", "Knowledge Base"),
    requiredPermission: { module: "knowledge_base", action: "READ" },
    children: [
      {
        id: "kb-articles",
        label: "Articles",
        icon: "bi-file-text",
        path: "/knowledge-base/articles",
        teamOwner: 8,
        element: placeholder(8, "Team 8 – Knowledge", "Articles"),
        requiredPermission: { module: "knowledge_base", action: "READ" },
      },
      {
        id: "kb-canned",
        label: "Canned Responses",
        icon: "bi-chat-square-quote",
        path: "/knowledge-base/canned",
        teamOwner: 8,
        element: placeholder(8, "Team 8 – Knowledge", "Canned Responses"),
        requiredPermission: { module: "canned_responses", action: "READ" },
      },
    ],
  },

  // ── Team 9 – ITIL ─────────────────────────────────────────────────────────
  {
    id: "incidents",
    label: "ITIL",
    icon: "bi-exclamation-triangle-fill",
    path: "/incidents",
    teamOwner: 9,
    element: placeholder(9, "Team 9 – ITIL", "ITIL"),
    requiredPermission: { module: "incidents", action: "READ" },
    children: [
      {
        id: "incidents-list",
        label: "Incidents",
        icon: "bi-fire",
        path: "/incidents/list",
        teamOwner: 9,
        element: placeholder(9, "Team 9 – ITIL", "Incidents"),
        requiredPermission: { module: "incidents", action: "READ" },
      },
      {
        id: "incidents-problems",
        label: "Problems",
        icon: "bi-bug",
        path: "/incidents/problems",
        teamOwner: 9,
        element: placeholder(9, "Team 9 – ITIL", "Problems"),
        requiredPermission: { module: "problems", action: "READ" },
      },
      {
        id: "incidents-changes",
        label: "Changes",
        icon: "bi-arrow-left-right",
        path: "/incidents/changes",
        teamOwner: 9,
        element: placeholder(9, "Team 9 – ITIL", "Changes"),
        requiredPermission: { module: "changes", action: "READ" },
      },
    ],
  },

  // ── Team 10 – Reports ─────────────────────────────────────────────────────
  {
    id: "reports",
    label: "Reports & Dashboards",
    icon: "bi-bar-chart-fill",
    path: "/reports",
    teamOwner: 10,
    element: placeholder(10, "Team 10 – Reports", "Reports & Dashboards"),
    requiredPermission: { module: "reports", action: "READ" },
    children: [
      {
        id: "reports-dashboards",
        label: "Dashboards",
        icon: "bi-speedometer2",
        path: "/reports/dashboards",
        teamOwner: 10,
        element: placeholder(10, "Team 10 – Reports", "Dashboards"),
        requiredPermission: { module: "reports", action: "READ" },
      },
      {
        id: "reports-audit",
        label: "Audit Log",
        icon: "bi-journal-text",
        path: "/reports/audit",
        teamOwner: 10,
        element: placeholder(10, "Team 10 – Reports", "Audit Log"),
        requiredPermission: { module: "audit", action: "READ" },
      },
    ],
  },

  // ── Team 11 – Configuration ───────────────────────────────────────────────
  {
    id: "config",
    label: "Configuration",
    icon: "bi-gear-wide-connected",
    path: "/config",
    teamOwner: 11,
    element: placeholder(11, "Team 11 – Config", "Configuration"),
    requiredPermission: { module: "configuration", action: "READ" },
    children: [
      {
        id: "config-general",
        label: "General Settings",
        icon: "bi-sliders",
        path: "/config/general",
        teamOwner: 11,
        element: placeholder(11, "Team 11 – Config", "General Settings"),
        requiredPermission: { module: "configuration", action: "READ" },
      },
      {
        id: "config-fields",
        label: "Custom Fields",
        icon: "bi-input-cursor-text",
        path: "/config/fields",
        teamOwner: 11,
        element: placeholder(11, "Team 11 – Config", "Custom Fields"),
        requiredPermission: { module: "custom_fields", action: "READ" },
      },
      {
        id: "config-integrations",
        label: "Integrations",
        icon: "bi-plug",
        path: "/config/integrations",
        teamOwner: 11,
        element: placeholder(11, "Team 11 – Config", "Integrations"),
        requiredPermission: { module: "integrations", action: "READ" },
      },
    ],
  },
];

export function flattenModules(modules: NavModule[]): NavModule[] {
  return modules.reduce<NavModule[]>((acc, mod) => {
    acc.push(mod);
    if (mod.children?.length) acc.push(...flattenModules(mod.children));
    return acc;
  }, []);
}
