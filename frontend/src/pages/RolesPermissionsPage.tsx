import React, { useState, useEffect, useCallback } from 'react';
import {
  Container, Row, Col, Card, Button, Badge,
  Form, Modal, Alert, ListGroup, Tab, Nav, Spinner,
} from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';

const API_BASE = 'http://127.0.0.1:5000';

// ── Backend types ──────────────────────────────────────────────────────────
type ApiAction    = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'EXPORT' | 'APPROVE';
type ApiDataScope = 'OWN' | 'TEAM' | 'DEPARTMENT' | 'ALL';

interface ApiPermission {
  module: string;
  actions: ApiAction[];
  dataScope: ApiDataScope;
}

interface ApiRole {
  _id: string;
  name: string;
  code: string;
  description?: string;
  permissions: ApiPermission[];
  isSystemRole: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
}

// ── UI types (maps to backend shape) ──────────────────────────────────────
const MODULES = ['Tickets', 'Users', 'Roles', 'Reports', 'Knowledge Base', 'Admin Settings', 'Audit Logs'];
const ACTIONS: ApiAction[] = ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXPORT'];
const DATA_SCOPES: ApiDataScope[] = ['ALL', 'DEPARTMENT', 'TEAM', 'OWN'];

// Mock audit log — backend doesn't expose an audit API yet
const MOCK_AUDIT = [
  { id: 'a-1', action: 'Role permissions updated', by: 'Alice Admin', at: '2 hours ago' },
  { id: 'a-2', action: 'Role created', by: 'Alice Admin', at: '1 day ago' },
];

type FormData = {
  name: string;
  code: string;
  description: string;
  dataScope: ApiDataScope;
  permissions: ApiPermission[];
};

function buildEmptyForm(): FormData {
  return {
    name: '', code: '', description: '',
    dataScope: 'TEAM',
    permissions: MODULES.map((m) => ({ module: m, actions: [], dataScope: 'TEAM' })),
  };
}

function toCodeSuggestion(name: string): string {
  return name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}

const RolesPermissionsPage: React.FC = () => {
  const { apiHeaders } = useAuth();

  // ── Data state ────────────────────────────────────────────────────────────
  const [roles,        setRoles]        = useState<ApiRole[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [apiError,     setApiError]     = useState('');
  const [selectedRole, setSelectedRole] = useState<ApiRole | null>(null);

  // ── UI state ──────────────────────────────────────────────────────────────
  const [activeDetailTab,      setActiveDetailTab]      = useState('permissions');
  const [showModal,            setShowModal]            = useState(false);
  const [showDeactivateModal,  setShowDeactivateModal]  = useState(false);
  const [roleToDeactivate,     setRoleToDeactivate]     = useState<ApiRole | null>(null);
  const [editRole,             setEditRole]             = useState<ApiRole | null>(null);
  const [formData,             setFormData]             = useState<FormData>(buildEmptyForm);
  const [formError,            setFormError]            = useState('');
  const [saveError,            setSaveError]            = useState('');
  const [saving,               setSaving]               = useState(false);
  const [toast,                setToast]                = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // ── Load roles ────────────────────────────────────────────────────────────
  const loadRoles = useCallback(async () => {
    setLoading(true);
    setApiError('');
    try {
      const res = await fetch(`${API_BASE}/api/roles`, { headers: apiHeaders() });
      if (!res.ok) { setApiError('Failed to load roles.'); return; }
      const env = await res.json() as { success: boolean; data?: ApiRole[] };
      if (env.success && env.data) {
        setRoles(env.data);
        setSelectedRole((prev) => {
          if (!prev) return env.data![0] ?? null;
          return env.data!.find((r) => r._id === prev._id) ?? env.data![0] ?? null;
        });
      }
    } catch {
      setApiError('Network error — unable to reach the server.');
    } finally {
      setLoading(false);
    }
  }, [apiHeaders]);

  useEffect(() => { loadRoles(); }, [loadRoles]);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const getActions = (role: ApiRole, module: string): ApiAction[] =>
    role.permissions.find((p) => p.module === module)?.actions ?? [];

  const openCreate = () => {
    setEditRole(null);
    setFormData(buildEmptyForm());
    setFormError('');
    setSaveError('');
    setShowModal(true);
  };

  const openEdit = (role: ApiRole) => {
    if (role.isSystemRole) { showToast('System roles cannot be edited.'); return; }
    setEditRole(role);
    setFormData({
      name:        role.name,
      code:        role.code,
      description: role.description ?? '',
      dataScope:   (role.permissions[0]?.dataScope ?? 'TEAM') as ApiDataScope,
      permissions: MODULES.map((m) => ({
        module:    m,
        actions:   [...(role.permissions.find((p) => p.module === m)?.actions ?? [])],
        dataScope: (role.permissions.find((p) => p.module === m)?.dataScope ?? 'TEAM') as ApiDataScope,
      })),
    });
    setFormError('');
    setSaveError('');
    setShowModal(true);
  };

  const toggleFormAction = (module: string, action: ApiAction) => {
    setFormData((prev) => ({
      ...prev,
      permissions: prev.permissions.map((p) => {
        if (p.module !== module) return p;
        const has = p.actions.includes(action);
        return {
          ...p,
          actions: has ? p.actions.filter((a) => a !== action) : [...p.actions, action],
        };
      }),
    }));
  };

  // ── Save (create / update) ────────────────────────────────────────────────
  const handleSave = async () => {
    setFormError('');
    setSaveError('');
    if (!formData.name.trim()) { setFormError('Role name is required.'); return; }
    if (!formData.code.trim()) { setFormError('Role code is required.'); return; }

    setSaving(true);
    const headers = { ...apiHeaders(), 'Content-Type': 'application/json' };

    // Build permissions: apply the global dataScope to each module
    const permissionsPayload: ApiPermission[] = formData.permissions
      .filter((p) => p.actions.length > 0)
      .map((p) => ({ ...p, dataScope: formData.dataScope }));

    try {
      if (editRole) {
        const res = await fetch(`${API_BASE}/api/roles/${editRole._id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            name:        formData.name.trim(),
            description: formData.description.trim(),
            permissions: permissionsPayload,
          }),
        });
        const env = await res.json() as { success: boolean; error?: { message: string } };
        if (!res.ok || !env.success) {
          setSaveError(env.error?.message ?? 'Failed to update role.');
          return;
        }
        showToast('Role updated successfully.');
      } else {
        const res = await fetch(`${API_BASE}/api/roles`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name:        formData.name.trim(),
            code:        formData.code.trim().toUpperCase(),
            description: formData.description.trim(),
            permissions: permissionsPayload,
          }),
        });
        const env = await res.json() as { success: boolean; error?: { message: string } };
        if (!res.ok || !env.success) {
          setSaveError(env.error?.message ?? 'Failed to create role.');
          return;
        }
        showToast('Role created successfully.');
      }
      setShowModal(false);
      await loadRoles();
    } catch {
      setSaveError('Network error — unable to reach the server.');
    } finally {
      setSaving(false);
    }
  };

  // ── Remove (soft-delete via status = INACTIVE) ────────────────────────────
  const requestDeactivate = (role: ApiRole) => {
    if (role.isSystemRole) { showToast('System roles cannot be removed.'); return; }
    setRoleToDeactivate(role);
    setShowDeactivateModal(true);
  };

  const confirmDeactivate = async () => {
    if (!roleToDeactivate) return;
    const headers = { ...apiHeaders(), 'Content-Type': 'application/json' };
    try {
      await fetch(`${API_BASE}/api/roles/${roleToDeactivate._id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'INACTIVE' }),
      });
      showToast(`Role "${roleToDeactivate.name}" has been deactivated.`);
      setShowDeactivateModal(false);
      setRoleToDeactivate(null);
      await loadRoles();
    } catch {
      showToast('Failed to deactivate role.');
    }
  };

  // ── Clone ─────────────────────────────────────────────────────────────────
  const cloneRole = (role: ApiRole) => {
    setEditRole(null);
    setFormData({
      name:        `${role.name} (Copy)`,
      code:        toCodeSuggestion(`${role.name} COPY`),
      description: role.description ?? '',
      dataScope:   (role.permissions[0]?.dataScope ?? 'TEAM') as ApiDataScope,
      permissions: MODULES.map((m) => ({
        module:    m,
        actions:   [...(role.permissions.find((p) => p.module === m)?.actions ?? [])],
        dataScope: (role.permissions.find((p) => p.module === m)?.dataScope ?? 'TEAM') as ApiDataScope,
      })),
    });
    setFormError('');
    setSaveError('');
    setShowModal(true);
    showToast('Editing a clone — save to create the new role.');
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <Container fluid className="px-0 d-flex align-items-center justify-content-center" style={{ minHeight: 300 }}>
        <Spinner animation="border" style={{ color: '#4f46e5' }} />
        <span className="ms-3 text-muted">Loading roles…</span>
      </Container>
    );
  }

  return (
    <Container fluid className="px-0">
      {/* Page header */}
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div>
          <h4 className="fw-bold mb-1" style={{ color: '#1e1b4b' }}>Roles &amp; Permissions</h4>
          <p className="text-muted mb-0" style={{ fontSize: '0.875rem' }}>
            Configure role and permission policies
          </p>
        </div>
        <Button
          onClick={openCreate}
          style={{ background: '#4f46e5', border: 'none', borderRadius: 8 }}
          className="d-flex align-items-center gap-2"
        >
          <span>＋</span> New Role
        </Button>
      </div>

      {apiError && (
        <Alert variant="danger" className="py-2 px-3 mb-3" style={{ fontSize: '0.875rem', borderRadius: 8 }}>
          ⚠️ {apiError}
        </Alert>
      )}

      {toast && (
        <Alert variant="success" className="py-2 px-3 mb-3" style={{ fontSize: '0.875rem', borderRadius: 8 }}>
          ✅ {toast}
        </Alert>
      )}

      <Row className="g-4">
        {/* Role list */}
        <Col xs={12} md={4}>
          <Card className="border-0 shadow-sm h-100" style={{ borderRadius: 12 }}>
            <Card.Header className="bg-white border-bottom py-3">
              <span className="fw-semibold" style={{ fontSize: '0.9rem' }}>All Roles ({roles.length})</span>
            </Card.Header>
            <ListGroup variant="flush">
              {roles.map((role) => (
                <ListGroup.Item
                  key={role._id}
                  action
                  active={selectedRole?._id === role._id}
                  onClick={() => setSelectedRole(role)}
                  className="d-flex align-items-start gap-3 py-3"
                  style={{
                    cursor: 'pointer',
                    background: selectedRole?._id === role._id ? '#eef2ff' : 'white',
                    borderLeft: selectedRole?._id === role._id ? '3px solid #4f46e5' : '3px solid transparent',
                    color: 'inherit',
                    fontSize: '0.875rem',
                  }}
                >
                  <div className="flex-grow-1">
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <span className="fw-semibold">{role.name}</span>
                      {role.isSystemRole && <Badge bg="dark" style={{ fontSize: '0.65rem' }}>system</Badge>}
                      {role.status === 'INACTIVE' && <Badge bg="secondary" style={{ fontSize: '0.65rem' }}>inactive</Badge>}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.78rem' }}>{role.description ?? ''}</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem', marginTop: 2 }}>Code: <code>{role.code}</code></div>
                  </div>
                </ListGroup.Item>
              ))}
              {roles.length === 0 && (
                <ListGroup.Item className="text-muted text-center py-5" style={{ fontSize: '0.875rem' }}>
                  No roles found.
                </ListGroup.Item>
              )}
            </ListGroup>
          </Card>
        </Col>

        {/* Permission matrix */}
        <Col xs={12} md={8}>
          {selectedRole ? (
            <Card className="border-0 shadow-sm" style={{ borderRadius: 12 }}>
              <Card.Header className="bg-white border-bottom py-3 d-flex align-items-center justify-content-between">
                <div>
                  <span className="fw-semibold" style={{ fontSize: '0.9rem' }}>{selectedRole.name}</span>
                  <Badge bg="secondary" className="ms-2" style={{ fontSize: '0.7rem' }}>
                    {(selectedRole.permissions[0]?.dataScope ?? 'N/A').toLowerCase()}
                  </Badge>
                  {selectedRole.isSystemRole && (
                    <Badge bg="dark" className="ms-2" style={{ fontSize: '0.7rem' }}>system</Badge>
                  )}
                </div>
                <div className="d-flex gap-2">
                  <Button variant="outline-secondary" size="sm" style={{ borderRadius: 6, fontSize: '0.75rem' }} onClick={() => cloneRole(selectedRole)}>Clone</Button>
                  {!selectedRole.isSystemRole && (
                    <>
                      <Button variant="outline-primary" size="sm" style={{ borderRadius: 6, fontSize: '0.75rem' }} onClick={() => openEdit(selectedRole)}>Edit</Button>
                      <Button variant="outline-danger" size="sm" style={{ borderRadius: 6, fontSize: '0.75rem' }} onClick={() => requestDeactivate(selectedRole)}>Deactivate</Button>
                    </>
                  )}
                </div>
              </Card.Header>
              <Card.Body className="p-0">
                <Tab.Container activeKey={activeDetailTab} onSelect={k => setActiveDetailTab(k ?? 'permissions')}>
                  <Nav variant="tabs" className="px-3 pt-2 border-bottom bg-white" style={{ fontSize: '0.82rem' }}>
                    {[
                      { key: 'permissions', label: 'Permission Matrix' },
                      { key: 'fields', label: 'Field Restrictions' },
                      { key: 'audit', label: 'Audit Log' },
                    ].map(t => (
                      <Nav.Item key={t.key}>
                        <Nav.Link eventKey={t.key} className="py-2 px-3">{t.label}</Nav.Link>
                      </Nav.Item>
                    ))}
                  </Nav>
                  <Tab.Content>
                    {/* Permission matrix tab */}
                    <Tab.Pane eventKey="permissions">
                      <div className="table-responsive">
                        <table className="table table-sm mb-0" style={{ fontSize: '0.8rem' }}>
                          <thead style={{ background: '#f9fafb' }}>
                            <tr>
                              <th className="px-4 py-3 fw-semibold text-muted" style={{ position: 'sticky', left: 0, background: '#f9fafb' }}>Module</th>
                              {ACTIONS.map((a) => (
                                <th key={a} className="py-3 fw-semibold text-muted text-center" style={{ textTransform: 'capitalize' }}>
                                  {a.charAt(0) + a.slice(1).toLowerCase()}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {MODULES.map((mod) => {
                              const actions = getActions(selectedRole, mod);
                              return (
                                <tr key={mod}>
                                  <td className="px-4 py-2 fw-semibold align-middle" style={{ position: 'sticky', left: 0, background: '#fff' }}>{mod}</td>
                                  {ACTIONS.map((action) => (
                                    <td key={action} className="py-2 text-center align-middle">
                                      {actions.includes(action) ? (
                                        <span style={{ color: '#10b981', fontSize: '1.1rem' }}>✓</span>
                                      ) : (
                                        <span style={{ color: '#d1d5db', fontSize: '1.1rem' }}>—</span>
                                      )}
                                    </td>
                                  ))}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </Tab.Pane>

                    {/* Field-level restrictions tab */}
                    <Tab.Pane eventKey="fields">
                      <div className="p-4">
                        <p className="fw-semibold mb-1" style={{ fontSize: '0.875rem' }}>Field-Level Restrictions</p>
                        <p className="text-muted mb-3" style={{ fontSize: '0.82rem' }}>
                          Control which individual fields this role can view or edit within each module.
                        </p>
                        {[
                          { module: 'Tickets', fields: ['Priority', 'Assigned Agent', 'Internal Notes', 'SLA Policy'] },
                          { module: 'Users', fields: ['Password Hash', 'MFA Secret', 'IP Address', 'Login History'] },
                        ].map(({ module, fields }) => (
                          <div key={module} className="mb-4">
                            <p className="fw-semibold mb-2" style={{ fontSize: '0.82rem', color: '#374151' }}>{module}</p>
                            <div className="d-flex flex-column gap-2">
                              {fields.map(field => (
                                <div key={field} className="d-flex align-items-center justify-content-between p-2 border rounded-2" style={{ fontSize: '0.82rem' }}>
                                  <span>{field}</span>
                                  <div className="d-flex gap-3">
                                    <Form.Check type="checkbox" id={`${module}-${field}-view`} label="View" defaultChecked={selectedRole.isSystemRole} style={{ fontSize: '0.8rem' }} />
                                    <Form.Check type="checkbox" id={`${module}-${field}-edit`} label="Edit" defaultChecked={selectedRole.permissions[0]?.dataScope === 'ALL'} style={{ fontSize: '0.8rem' }} />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Tab.Pane>

                    {/* Audit log tab */}
                    <Tab.Pane eventKey="audit">
                      <div className="p-3">
                        <p className="fw-semibold mb-3" style={{ fontSize: '0.875rem' }}>Recent Changes</p>
                        {MOCK_AUDIT.map(entry => (
                          <div key={entry.id} className="d-flex align-items-start gap-3 pb-3 mb-3 border-bottom" style={{ fontSize: '0.82rem' }}>
                            <div className="rounded-circle bg-primary bg-opacity-10 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 32, height: 32, fontSize: 14 }}>
                              🔐
                            </div>
                            <div>
                              <div className="fw-semibold" style={{ color: '#1f2328' }}>{entry.action}</div>
                              <div className="text-muted">{entry.by} · {entry.at}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </Tab.Pane>
                  </Tab.Content>
                </Tab.Container>
              </Card.Body>
            </Card>
          ) : (
            <Card className="border-0 shadow-sm d-flex align-items-center justify-content-center" style={{ borderRadius: 12, minHeight: 200 }}>
              <p className="text-muted">Select a role to view its permissions.</p>
            </Card>
          )}
        </Col>
      </Row>

      {/* Deactivate confirmation */}
      <Modal show={showDeactivateModal} onHide={() => setShowDeactivateModal(false)} centered size="sm">
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-6">Deactivate Role</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ fontSize: '0.9rem' }}>
          Are you sure you want to deactivate <strong>{roleToDeactivate?.name}</strong>?
          Users assigned this role will lose its permissions.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" style={{ borderRadius: 8 }} onClick={() => setShowDeactivateModal(false)}>Cancel</Button>
          <Button variant="danger" style={{ borderRadius: 8 }} onClick={confirmDeactivate}>Deactivate</Button>
        </Modal.Footer>
      </Modal>

      {/* Create / Edit Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-6">{editRole ? 'Edit Role' : 'Create New Role'}</Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-4">
          {formError  && <Alert variant="danger"  className="py-2 px-3 mb-3" style={{ fontSize: '0.875rem' }}>⚠️ {formError}</Alert>}
          {saveError  && <Alert variant="danger"  className="py-2 px-3 mb-3" style={{ fontSize: '0.875rem' }}>🔴 {saveError}</Alert>}
          <Row className="g-3 mb-4">
            <Col xs={12} md={4}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Role Name *</Form.Label>
                <Form.Control
                  value={formData.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      name,
                      // Auto-suggest code from name only when creating a new role
                      code: editRole ? prev.code : toCodeSuggestion(name),
                    }));
                  }}
                  placeholder="e.g. Senior Agent"
                  style={{ borderRadius: 8 }}
                />
              </Form.Group>
            </Col>
            <Col xs={12} md={4}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Role Code *</Form.Label>
                <Form.Control
                  value={formData.code}
                  onChange={(e) => setFormData((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
                  placeholder="SENIOR_AGENT"
                  disabled={!!editRole}
                  style={{ borderRadius: 8, fontFamily: 'monospace' }}
                />
                {editRole && <Form.Text className="text-muted">Code cannot be changed.</Form.Text>}
              </Form.Group>
            </Col>
            <Col xs={12} md={4}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Data Scope</Form.Label>
                <Form.Select
                  value={formData.dataScope}
                  onChange={(e) => setFormData((prev) => ({ ...prev, dataScope: e.target.value as ApiDataScope }))}
                  style={{ borderRadius: 8 }}
                >
                  {DATA_SCOPES.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0) + s.slice(1).toLowerCase()}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col xs={12}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe this role…"
                  style={{ borderRadius: 8 }}
                />
              </Form.Group>
            </Col>
          </Row>

          <p className="fw-semibold mb-2" style={{ fontSize: '0.875rem' }}>Permission Matrix</p>
          <div className="table-responsive border rounded-3">
            <table className="table table-sm mb-0" style={{ fontSize: '0.8rem' }}>
              <thead style={{ background: '#f9fafb' }}>
                <tr>
                  <th className="px-3 py-2 fw-semibold text-muted">Module</th>
                  {ACTIONS.map((a) => (
                    <th key={a} className="py-2 fw-semibold text-muted text-center" style={{ textTransform: 'capitalize' }}>
                      {a.charAt(0) + a.slice(1).toLowerCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MODULES.map((mod) => {
                  const modPerms = formData.permissions.find((p) => p.module === mod);
                  return (
                    <tr key={mod}>
                      <td className="px-3 py-2 fw-semibold align-middle">{mod}</td>
                      {ACTIONS.map((action) => (
                        <td key={action} className="py-2 text-center align-middle">
                          <Form.Check
                            type="checkbox"
                            checked={modPerms?.actions.includes(action) ?? false}
                            onChange={() => toggleFormAction(mod, action)}
                            aria-label={`${mod} - ${action}`}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" style={{ borderRadius: 8 }} onClick={() => setShowModal(false)} disabled={saving}>Cancel</Button>
          <Button style={{ background: '#4f46e5', border: 'none', borderRadius: 8 }} onClick={handleSave} disabled={saving}>
            {saving ? <><Spinner size="sm" className="me-2" />Saving…</> : (editRole ? 'Save Changes' : 'Create Role')}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default RolesPermissionsPage;
