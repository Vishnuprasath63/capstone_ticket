// src/components/nav/TopNavbar.tsx

import React, { useState } from "react";
import Badge from "react-bootstrap/Badge";
import Button from "react-bootstrap/Button";
import Dropdown from "react-bootstrap/Dropdown";
import Form from "react-bootstrap/Form";
import Nav from "react-bootstrap/Nav";
import Navbar from "react-bootstrap/Navbar";
import type { CurrentUser } from "../../types/auth.types";

export interface TopNavbarProps {
  currentUser: CurrentUser;
  notificationCount: number;
  sidebarCollapsed: boolean;
  onMenuToggle: () => void;
  onSearch?: (query: string) => void;
  onLogout?: () => void;
  onProfileClick?: () => void;
  onSettingsClick?: () => void;
}

const UserAvatar: React.FC<{ user: CurrentUser }> = ({ user }) => {
  if (user.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={`${user.firstName} ${user.lastName}`}
        className="rounded-circle"
        width={32}
        height={32}
        style={{ objectFit: "cover" }}
      />
    );
  }
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();
  return (
    <div
      className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold"
      style={{ width: 32, height: 32, fontSize: 13, background: "#3b82d4" }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
};

const TopNavbar: React.FC<TopNavbarProps> = ({
  currentUser,
  notificationCount,
  sidebarCollapsed,
  onMenuToggle,
  onSearch,
  onLogout,
  onProfileClick,
  onSettingsClick,
}) => {
  const [searchValue, setSearchValue] = useState("");

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch?.(searchValue);
  };

  const roleLabel = currentUser.roles[0]?.name ?? "User";

  return (
    <Navbar
      bg="primary"
      data-bs-theme="dark"
      expand={false}
      className="border-bottom px-2 px-md-3 shell-topbar"
      style={{ height: 56, zIndex: 1030, overflow: "visible" }}
    >
      <div className="d-flex align-items-center w-100 gap-2">
        {/* Left: menu toggle + brand */}
        <div className="d-flex align-items-center gap-2 flex-shrink-0">
          <Button
            variant="link"
            className="text-white p-1 lh-1"
            onClick={onMenuToggle}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!sidebarCollapsed}
            aria-controls="shell-sidebar"
          >
            <i className={`bi ${sidebarCollapsed ? "bi-layout-sidebar" : "bi-layout-sidebar-reverse"} fs-5`} />
          </Button>
          <Navbar.Brand href="/" className="d-flex align-items-center gap-2 py-0 mb-0">
            <i className="bi bi-headset fs-5" aria-hidden="true" />
            <span className="fw-semibold d-none d-sm-inline">HelpDesk</span>
          </Navbar.Brand>
        </div>

        {/* Centre: global search */}
        <Form
          className="d-none d-md-flex flex-grow-1 mx-3"
          onSubmit={handleSearchSubmit}
          role="search"
          aria-label="Global search"
        >
          <div className="input-group">
            <span className="input-group-text bg-white border-end-0 text-muted">
              <i className="bi bi-search" aria-hidden="true" />
            </span>
            <Form.Control
              type="search"
              placeholder="Search tickets, articles, contacts…"
              className="border-start-0 ps-0"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              aria-label="Global search"
            />
          </div>
        </Form>

        {/* Right: notifications + user menu */}
        <div className="d-flex align-items-center gap-1 flex-shrink-0 ms-auto">
          <Nav.Link
            href="/notifications/inbox"
            className="text-white position-relative p-2 lh-1"
            aria-label={`Notifications, ${notificationCount} unread`}
          >
            <i className="bi bi-bell fs-5" aria-hidden="true" />
            {notificationCount > 0 && (
              <Badge
                bg="danger"
                pill
                className="position-absolute"
                style={{ fontSize: "0.6rem", top: 4, right: 2 }}
              >
                {notificationCount > 99 ? "99+" : notificationCount}
              </Badge>
            )}
          </Nav.Link>

          <Dropdown align="end">
            <Dropdown.Toggle
              as="button"
              className="btn btn-link text-white d-flex align-items-center gap-2 text-decoration-none p-1 lh-1"
              id="user-profile-dropdown"
              aria-label="User menu"
            >
              <UserAvatar user={currentUser} />
              <span className="d-none d-lg-inline small fw-medium">
                {currentUser.firstName} {currentUser.lastName}
              </span>
            </Dropdown.Toggle>

            <Dropdown.Menu className="shadow-sm mt-1">
              <div className="px-3 py-2 border-bottom">
                <div className="fw-semibold small">{currentUser.firstName} {currentUser.lastName}</div>
                <div className="text-muted" style={{ fontSize: "0.75rem" }}>{currentUser.email}</div>
                <Badge bg="secondary" className="mt-1" style={{ fontSize: "0.7rem" }}>{roleLabel}</Badge>
              </div>
              <Dropdown.Item onClick={onProfileClick}>
                <i className="bi bi-person me-2" aria-hidden="true" />Profile
              </Dropdown.Item>
              <Dropdown.Item onClick={onSettingsClick}>
                <i className="bi bi-gear me-2" aria-hidden="true" />Settings
              </Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item onClick={onLogout} className="text-danger">
                <i className="bi bi-box-arrow-right me-2" aria-hidden="true" />Log out
              </Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>
      </div>
    </Navbar>
  );
};

export default TopNavbar;
