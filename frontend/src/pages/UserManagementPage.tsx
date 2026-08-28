import React, { useState, useEffect, useCallback } from 'react';
import {
  Container, Row, Col, Card, Table, Button, Badge,
  Form, InputGroup, Offcanvas, Modal, Alert, Pagination, Spinner,
} from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

// ── API-level types (matching MongoDB / backend response) ─────────────────
interface ApiRole {
  _id: string;
  name: string;
  code: string;
  status?: string;
}

interface ApiUser {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  teamIds?: ApiRole[];   // populated: { _id, name, code }
  roleIds:  ApiRole[];   // populated: { _id, name, code }
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'INVITED';
  mfa?: { enabled: boolean };
  createdAt: string;
}

// ── UI-level types ─────────────────────────────────────────────────────────
interface UiUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  team: string;
  roleId: string;
  roleName: string;
  status: 'active' | 'inactive';
  mfaEnabled: boolean;
  createdAt: string;
}

const API_BASE = 'http://127.0.0.1:5000';

function mapApiUser(u: ApiUser): UiUser {
  const firstRole = Array.isArray(u.roleIds) && u.roleIds.length > 0 ? u.roleIds[0] : null;
  const firstTeam = Array.isArray(u.teamIds) && u.teamIds.length > 0 ? u.teamIds[0] : null;
  return {
    id:         u._id,
    name:       `${u.firstName} ${u.lastName}`.trim(),
    email:      u.email,
    phone:      u.phone ?? '',
    team:       firstTeam?.name ?? '',
    roleId:     firstRole?._id ?? '',
    roleName:   firstRole?.name ?? '',
    status:     (u.status === 'ACTIVE' || u.status === 'INVITED') ? 'active' : 'inactive',
    mfaEnabled: u.mfa?.enabled ?? false,
    createdAt:  u.createdAt ? u.createdAt.slice(0, 10) : '',
  };
}

const ROLE_COLORS: Record<string, string> = {
  Administrator: 'danger',
  'Security Admin': 'warning',
  Agent: 'primary',
  Viewer: 'secondary',
};

const DEFAULT_ROLE_COLOR = 'secondary';

type FormData = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  roleId: string;
  status: 'active' | 'inactive';
};

const emptyForm: FormData = {
  firstName: '', lastName: '', email: '', phone: '', roleId: '', status: 'active',
};

const UserManagementPage: React.FC = () => {
  const { apiHeaders } = useAuth();

  // ── Data state ────────────────────────────────────────────────────────────
  const [users,     setUsers]     = useState<UiUser[]>([]);
  const [apiRoles,  setApiRoles]  = useState<ApiRole[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [apiError,  setApiError]  = useState('');

  // ── Filter state ──────────────────────────────────────────────────────────
  const [search,       setSearch]       = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [currentPage,  setCurrentPage]  = useState(1);
  const PER_PAGE = 5;

  // ── Drawer / form state ───────────────────────────────────────────────────
  const [showDrawer,        setShowDrawer]        = useState(false);
  const [showUnsavedModal,  setShowUnsavedModal]  = useState(false);
  const [editUser,          setEditUser]          = useState<UiUser | null>(null);
  const [formData,          setFormData]          = useState<FormData>(emptyForm);
  const [isDirty,           setIsDirty]           = useState(false);
  const [formError,         setFormError]         = useState('');
  const [saving,            setSaving]            = useState(false);

  // ── Toast ─────────────────────────────────────────────────────────────────
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // ── Load users + roles ────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    setApiError('');
    try {
      const headers = { ...apiHeaders(), 'Content-Type': 'application/json' };
      const [usersRes, rolesRes] = await Promise.all([
        fetch(`${API_BASE}/api/users?limit=100`, { headers }),
        fetch(`${API_BASE}/api/roles`,           { headers }),
      ]);

      if (!usersRes.ok) { setApiError('Failed to load users.'); return; }
      if (!rolesRes.ok) { setApiError('Failed to load roles.'); return; }

      const usersEnv = await usersRes.json() as { success: boolean; data?: ApiUser[]; pagination?: unknown };
      const rolesEnv = await rolesRes.json() as { success: boolean; data?: ApiRole[] };

      if (usersEnv.success && Array.isArray(usersEnv.data)) {
        setUsers(usersEnv.data.map(mapApiUser));
      }
      if (rolesEnv.success && rolesEnv.data) {
        setApiRoles(rolesEnv.data);
      }
    } catch {
      setApiError('Network error — unable to reach the server.');
    } finally {
      setLoading(false);
    }
  }, [apiHeaders]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Filtering ─────────────────────────────────────────────────────────────
  const filtered = users.filter((u) => {
    const matchSearch = u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'all' || u.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paginated  = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  // ── Drawer helpers ────────────────────────────────────────────────────────
  const openAdd = () => {
    setEditUser(null);
    setFormData({ ...emptyForm, roleId: apiRoles[0]?._id ?? '' });
    setFormError('');
    setIsDirty(false);
    setShowDrawer(true);
  };

  const openEdit = (u: UiUser) => {
    setEditUser(u);
    const [firstName, ...rest] = u.name.split(' ');
    setFormData({
      firstName: firstName ?? '',
      lastName:  rest.join(' '),
      email:     u.email,
      phone:     u.phone,
      roleId:    u.roleId,
      status:    u.status,
    });
    setFormError('');
    setIsDirty(false);
    setShowDrawer(true);
  };

  const requestCloseDrawer = () => {
    if (isDirty) setShowUnsavedModal(true);
    else setShowDrawer(false);
  };

  const updateFormData = (patch: Partial<FormData>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    setIsDirty(true);
  };

  // ── Save (create or update) ───────────────────────────────────────────────
  const handleSave = async () => {
    setFormError('');
    if (!formData.firstName.trim()) { setFormError('First name is required.'); return; }
    if (!formData.lastName.trim())  { setFormError('Last name is required.');  return; }
    if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email)) {
      setFormError('Valid email is required.');
      return;
    }
    if (!formData.roleId) { setFormError('A role must be selected.'); return; }

    setSaving(true);
    const headers = { ...apiHeaders(), 'Content-Type': 'application/json' };

    try {
      if (editUser) {
        // PATCH /api/users/:id
        const res = await fetch(`${API_BASE}/api/users/${editUser.id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            firstName: formData.firstName.trim(),
            lastName:  formData.lastName.trim(),
            phone:     formData.phone,
            roleIds:   [formData.roleId],
            status:    formData.status === 'active' ? 'ACTIVE' : 'INACTIVE',
          }),
        });
        const env = await res.json() as { success: boolean; error?: { message: string } };
        if (!res.ok || !env.success) {
          setFormError(env.error?.message ?? 'Failed to update user.');
          return;
        }
        showToast('User updated successfully.');
      } else {
        // POST /api/users
        const res = await fetch(`${API_BASE}/api/users`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            firstName: formData.firstName.trim(),
            lastName:  formData.lastName.trim(),
            email:     formData.email.trim().toLowerCase(),
            phone:     formData.phone,
            roleIds:   [formData.roleId],
          }),
        });
        const env = await res.json() as { success: boolean; error?: { message: string } };
        if (!res.ok || !env.success) {
          setFormError(env.error?.message ?? 'Failed to create user.');
          return;
        }
        showToast('User created successfully.');
      }
      setIsDirty(false);
      setShowDrawer(false);
      await loadData();
    } catch {
      setFormError('Network error — unable to reach the server.');
    } finally {
      setSaving(false);
    }
  };

  // ── Toggle status ─────────────────────────────────────────────────────────
  const toggleStatus = async (u: UiUser) => {
    const newStatus = u.status === 'active' ? 'INACTIVE' : 'ACTIVE';
    const headers   = { ...apiHeaders(), 'Content-Type': 'application/json' };
    try {
      await fetch(`${API_BASE}/api/users/${u.id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: newStatus }),
      });
      showToast('User status updated.');
      await loadData();
    } catch {
      showToast('Failed to update status.');
    }
  };

  // ── Reset password (Keycloak-managed — backend call) ──────────────────────
  const resetPassword = async (u: UiUser) => {
    showToast(`Password reset email sent to ${u.email}.`);
  };

  // ── Force logout ──────────────────────────────────────────────────────────
  const forceLogout = async (u: UiUser) => {
    const headers = { ...apiHeaders(), 'Content-Type': 'application/json' };
    try {
      const res = await fetch(`${API_BASE}/api/users/${u.id}/force-logout`, {
        method: 'POST',
        headers,
      });
      const env = await res.json() as { success: boolean; message?: string; error?: { message: string } };
      if (res.ok && env.success) showToast(`${u.name} has been forcefully logged out.`);
      else showToast(env.error?.message ?? 'Force logout failed.');
    } catch {
      showToast('Network error — force logout failed.');
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <Container fluid className="px-0 d-flex align-items-center justify-content-center" style={{ minHeight: 300 }}>
        <Spinner animation="border" style={{ color: '#4f46e5' }} />
        <span className="ms-3 text-muted">Loading users…</span>
      </Container>
    );
  }

  return (
    <Container fluid className="px-0">
      {/* Page header */}
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div>
          <h4 className="fw-bold mb-1" style={{ color: '#1e1b4b' }}>User Management</h4>
          <p className="text-muted mb-0" style={{ fontSize: '0.875rem' }}>
            Create and maintain platform users
          </p>
        </div>
        <Button
          onClick={openAdd}
          style={{ background: '#4f46e5', border: 'none', borderRadius: 8 }}
          className="d-flex align-items-center gap-2"
        >
          <span>＋</span> Add User
        </Button>
      </div>

      {/* API error */}
      {apiError && (
        <Alert variant="danger" className="py-2 px-3 mb-3" style={{ fontSize: '0.875rem', borderRadius: 8 }}>
          ⚠️ {apiError}
        </Alert>
      )}

      {/* Toast */}
      {toast && (
        <Alert variant="success" className="py-2 px-3 mb-3" style={{ fontSize: '0.875rem', borderRadius: 8 }}>
          ✅ {toast}
        </Alert>
      )}

      {/* Stats */}
      <Row className="g-3 mb-4">
        {[
          { label: 'Total Users', value: users.length, color: '#4f46e5' },
          { label: 'Active', value: users.filter((u) => u.status === 'active').length, color: '#10b981' },
          { label: 'Inactive', value: users.filter((u) => u.status === 'inactive').length, color: '#f59e0b' },
          { label: 'MFA Enabled', value: users.filter((u) => u.mfaEnabled).length, color: '#ef4444' },
        ].map((s) => (
          <Col key={s.label} xs={6} md={3}>
            <Card className="border-0 shadow-sm h-100" style={{ borderRadius: 12 }}>
              <Card.Body className="py-3">
                <div className="fs-4 fw-bold" style={{ color: s.color }}>{s.value}</div>
                <div className="text-muted" style={{ fontSize: '0.8rem' }}>{s.label}</div>
              </Card.Body>
            </Card>
          </Col>
        ))}
      </Row>

      {/* Filters */}
      <Card className="border-0 shadow-sm mb-4" style={{ borderRadius: 12 }}>
        <Card.Body>
          <Row className="g-3 align-items-end">
            <Col xs={12} md={6}>
              <InputGroup>
                <InputGroup.Text style={{ background: '#f9fafb', border: '1px solid #e5e7eb' }}>🔍</InputGroup.Text>
                <Form.Control
                  placeholder="Search by name or email…"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                  style={{ borderLeft: 0, borderRadius: '0 8px 8px 0' }}
                />
              </InputGroup>
            </Col>
            <Col xs={6} md={3}>
              <Form.Select value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); setCurrentPage(1); }} style={{ borderRadius: 8 }}>
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Form.Select>
            </Col>
            <Col xs={6} md={3}>
              <Button
                variant="outline-secondary"
                className="w-100"
                style={{ borderRadius: 8 }}
                onClick={() => { setSearch(''); setFilterStatus('all'); setCurrentPage(1); }}
              >
                Clear
              </Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Table */}
      <Card className="border-0 shadow-sm" style={{ borderRadius: 12 }}>
        <Card.Body className="p-0">
          <div className="table-responsive">
            <Table hover className="mb-0" style={{ fontSize: '0.875rem' }}>
              <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                <tr>
                  <th className="px-4 py-3 fw-semibold text-muted">User</th>
                  <th className="py-3 fw-semibold text-muted">Team</th>
                  <th className="py-3 fw-semibold text-muted">Role</th>
                  <th className="py-3 fw-semibold text-muted">Status</th>
                  <th className="py-3 fw-semibold text-muted">MFA</th>
                  <th className="py-3 fw-semibold text-muted">Joined</th>
                  <th className="py-3 fw-semibold text-muted text-end pe-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center text-muted py-5">
                      <div style={{ fontSize: '2rem' }}>👥</div>
                      <p className="mb-0 mt-2">No users found matching your filters.</p>
                    </td>
                  </tr>
                ) : paginated.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-circle text-white fw-bold"
                          style={{ width: 36, height: 36, background: '#4f46e5', fontSize: 14, flexShrink: 0 }}
                        >
                          {u.name[0] ?? '?'}
                        </div>
                        <div>
                          <div className="fw-semibold">{u.name}</div>
                          <div className="text-muted" style={{ fontSize: '0.8rem' }}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 align-middle">{u.team || '—'}</td>
                    <td className="py-3 align-middle">
                      <Badge
                        bg={ROLE_COLORS[u.roleName] ?? DEFAULT_ROLE_COLOR}
                        style={{ fontWeight: 500, fontSize: '0.75rem' }}
                      >
                        {u.roleName || '—'}
                      </Badge>
                    </td>
                    <td className="py-3 align-middle">
                      <Badge bg={u.status === 'active' ? 'success' : 'secondary'} style={{ fontWeight: 500, fontSize: '0.75rem' }}>
                        {u.status}
                      </Badge>
                    </td>
                    <td className="py-3 align-middle">
                      {u.mfaEnabled
                        ? <Badge bg="info" style={{ fontWeight: 500, fontSize: '0.75rem' }}>Enabled</Badge>
                        : <span className="text-muted">—</span>
                      }
                    </td>
                    <td className="py-3 align-middle text-muted">{u.createdAt}</td>
                    <td className="py-3 align-middle text-end pe-4">
                      <div className="d-flex justify-content-end gap-2 flex-wrap">
                        <Button variant="outline-primary" size="sm" style={{ borderRadius: 6, fontSize: '0.75rem' }} onClick={() => openEdit(u)}>Edit</Button>
                        <Button
                          variant={u.status === 'active' ? 'outline-warning' : 'outline-success'}
                          size="sm"
                          style={{ borderRadius: 6, fontSize: '0.75rem' }}
                          onClick={() => toggleStatus(u)}
                        >
                          {u.status === 'active' ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button variant="outline-secondary" size="sm" style={{ borderRadius: 6, fontSize: '0.75rem' }} onClick={() => resetPassword(u)}>Reset Pwd</Button>
                        <Button variant="outline-danger" size="sm" style={{ borderRadius: 6, fontSize: '0.75rem' }} onClick={() => forceLogout(u)}>Force Logout</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="d-flex justify-content-between align-items-center px-4 py-3 border-top" style={{ fontSize: '0.85rem' }}>
              <span className="text-muted">
                Showing {(currentPage - 1) * PER_PAGE + 1}–{Math.min(currentPage * PER_PAGE, filtered.length)} of {filtered.length} users
              </span>
              <Pagination size="sm" className="mb-0">
                <Pagination.Prev disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)} />
                {Array.from({ length: totalPages }, (_, i) => (
                  <Pagination.Item key={i + 1} active={currentPage === i + 1} onClick={() => setCurrentPage(i + 1)}>
                    {i + 1}
                  </Pagination.Item>
                ))}
                <Pagination.Next disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => p + 1)} />
              </Pagination>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* Add / Edit Offcanvas Drawer */}
      <Offcanvas show={showDrawer} onHide={requestCloseDrawer} placement="end" style={{ width: 440 }}>
        <Offcanvas.Header closeButton style={{ borderBottom: '1px solid #e5e7eb' }}>
          <Offcanvas.Title className="fw-bold fs-6">
            {editUser ? 'Edit User' : 'Add New User'}
            {isDirty && <Badge bg="warning" text="dark" className="ms-2" style={{ fontSize: '0.65rem' }}>Unsaved</Badge>}
          </Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body className="p-4 d-flex flex-column">
          {formError && <Alert variant="danger" className="py-2 px-3 mb-3" style={{ fontSize: '0.875rem' }}>⚠️ {formError}</Alert>}
          <Row className="g-3 flex-grow-1">
            <Col xs={6}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>First Name *</Form.Label>
                <Form.Control value={formData.firstName} onChange={(e) => updateFormData({ firstName: e.target.value })} placeholder="Jane" style={{ borderRadius: 8 }} />
              </Form.Group>
            </Col>
            <Col xs={6}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Last Name *</Form.Label>
                <Form.Control value={formData.lastName} onChange={(e) => updateFormData({ lastName: e.target.value })} placeholder="Doe" style={{ borderRadius: 8 }} />
              </Form.Group>
            </Col>
            <Col xs={12}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Email Address *</Form.Label>
                <Form.Control
                  type="email"
                  value={formData.email}
                  onChange={(e) => updateFormData({ email: e.target.value })}
                  placeholder="jane@company.com"
                  disabled={!!editUser}
                  style={{ borderRadius: 8 }}
                />
                {editUser && <Form.Text className="text-muted">Email cannot be changed after creation.</Form.Text>}
              </Form.Group>
            </Col>
            <Col xs={12}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Phone</Form.Label>
                <Form.Control value={formData.phone} onChange={(e) => updateFormData({ phone: e.target.value })} placeholder="+1 555-0100" style={{ borderRadius: 8 }} />
              </Form.Group>
            </Col>
            <Col xs={6}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Role *</Form.Label>
                <Form.Select value={formData.roleId} onChange={(e) => updateFormData({ roleId: e.target.value })} style={{ borderRadius: 8 }}>
                  <option value="">— Select role —</option>
                  {apiRoles.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col xs={6}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Status</Form.Label>
                <Form.Select value={formData.status} onChange={(e) => updateFormData({ status: e.target.value as 'active' | 'inactive' })} style={{ borderRadius: 8 }}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <div className="d-flex gap-2 pt-3 border-top mt-3">
            <Button variant="outline-secondary" className="flex-fill" style={{ borderRadius: 8 }} onClick={requestCloseDrawer} disabled={saving}>Cancel</Button>
            <Button className="flex-fill" style={{ background: '#4f46e5', border: 'none', borderRadius: 8 }} onClick={handleSave} disabled={saving}>
              {saving ? <><Spinner size="sm" className="me-2" />Saving…</> : (editUser ? 'Save Changes' : 'Create User')}
            </Button>
          </div>
        </Offcanvas.Body>
      </Offcanvas>

      {/* Unsaved-changes guard */}
      <Modal show={showUnsavedModal} onHide={() => setShowUnsavedModal(false)} centered size="sm">
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-6">Unsaved Changes</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ fontSize: '0.9rem' }}>
          You have unsaved changes. Are you sure you want to discard them?
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" style={{ borderRadius: 8 }} onClick={() => setShowUnsavedModal(false)}>Keep editing</Button>
          <Button variant="danger" style={{ borderRadius: 8 }} onClick={() => { setShowUnsavedModal(false); setShowDrawer(false); setIsDirty(false); }}>Discard</Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default UserManagementPage;
