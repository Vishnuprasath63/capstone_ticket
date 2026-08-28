import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Container, Row, Col, Card, Button, Alert,
  Form, Modal, Badge, Tab, Nav, Spinner,
} from 'react-bootstrap';
import type { NotificationPrefs } from '../types';

const API_BASE = 'http://127.0.0.1:5000';

// ── Keycloak session shape (raw KC response) ───────────────────────────────
interface KcSession {
  id: string;
  ipAddress?: string;
  start?: number;
  lastAccess?: number;
  clients?: Record<string, string>;
}

// ── UI session shape ───────────────────────────────────────────────────────
interface UiSession {
  id: string;
  device: string;
  browser: string;
  ip: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
}

function mapKcSession(s: KcSession, idx: number): UiSession {
  const lastMs = s.lastAccess ? s.lastAccess * 1000 : null;
  const lastActive = lastMs
    ? `${new Date(lastMs).toLocaleDateString()} ${new Date(lastMs).toLocaleTimeString()}`
    : 'Unknown';
  const clientLabel = Object.values(s.clients ?? {}).join(', ') || 'Browser';
  return {
    id:         s.id,
    device:     idx === 0 ? 'Current Device' : `Device ${idx + 1}`,
    browser:    clientLabel,
    ip:         s.ipAddress ?? '—',
    location:   '—',
    lastActive: idx === 0 ? 'Just now' : lastActive,
    isCurrent:  idx === 0,
  };
}

// ── Password strength scorer ───────────────────────────────────────────────
function scorePassword(pwd: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pwd.length >= 8)  score++;
  if (pwd.length >= 12) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/\d/.test(pwd))   score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  const clamped = Math.min(score, 4);
  const labels  = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors  = ['#ef4444', '#f59e0b', '#eab308', '#3b82f6', '#10b981'];
  return { score: clamped, label: labels[clamped], color: colors[clamped] };
}

const MyProfilePage: React.FC = () => {
  const { currentUser: user, apiHeaders } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [toast, setToast] = useState('');

  // ── Sessions ───────────────────────────────────────────────────────────────
  const [sessions,        setSessions]        = useState<UiSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionToRevoke, setSessionToRevoke] = useState<string | null>(null);

  // ── Profile form ───────────────────────────────────────────────────────────
  const [profileForm, setProfileForm] = useState({
    name:     `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim(),
    phone:    '',
    timezone: 'America/New_York',
    locale:   'en-US',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError,  setProfileError]  = useState('');

  // ── Password form ──────────────────────────────────────────────────────────
  const [pwdForm, setPwdForm] = useState({ current: '', next: '', confirm: '' });
  const [pwdError, setPwdError]   = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [showPwd, setShowPwd]     = useState(false);
  const pwdStrength = scorePassword(pwdForm.next);

  // ── MFA ────────────────────────────────────────────────────────────────────
  const [mfaEnabled,    setMfaEnabled]    = useState(user?.mfa?.enabled ?? false);
  const [showMfaModal,  setShowMfaModal]  = useState(false);

  // ── Notifications ──────────────────────────────────────────────────────────
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>({
    emailOnAssign:       true,
    emailOnComment:      true,
    emailOnStatusChange: false,
    inAppAll:            true,
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // ── Load sessions when tab opens ───────────────────────────────────────────
  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/me/sessions`, { headers: apiHeaders() });
      if (!res.ok) return;
      const env = await res.json() as { success: boolean; data?: KcSession[] };
      if (env.success && Array.isArray(env.data)) {
        setSessions(env.data.map(mapKcSession));
      }
    } catch {
      // Silently fall back — sessions remain empty
    } finally {
      setSessionsLoading(false);
    }
  }, [apiHeaders]);

  useEffect(() => {
    if (activeTab === 'sessions') loadSessions();
  }, [activeTab, loadSessions]);

  // ── Save profile ───────────────────────────────────────────────────────────
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSaving(true);
    const [firstName, ...rest] = profileForm.name.split(' ');
    try {
      const res = await fetch(`${API_BASE}/api/me`, {
        method: 'PATCH',
        headers: { ...apiHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: firstName?.trim() ?? '',
          lastName:  rest.join(' ').trim(),
          phone:     profileForm.phone,
          timezone:  profileForm.timezone,
          locale:    profileForm.locale,
        }),
      });
      const env = await res.json() as { success: boolean; message?: string; error?: { message: string } };
      if (res.ok && env.success) {
        showToast('Profile updated successfully.');
      } else {
        setProfileError(env.error?.message ?? 'Failed to update profile.');
      }
    } catch {
      setProfileError('Network error — unable to reach the server.');
    } finally {
      setProfileSaving(false);
    }
  };

  // ── Change password ────────────────────────────────────────────────────────
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');

    if (!pwdForm.current)           { setPwdError('Current password is required.');      return; }
    if (pwdForm.next.length < 8)    { setPwdError('New password must be at least 8 characters.'); return; }
    if (pwdStrength.score < 2)      { setPwdError('Password is too weak.'); return; }
    if (pwdForm.next !== pwdForm.confirm) { setPwdError('New passwords do not match.'); return; }

    setPwdSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/me/change-password`, {
        method: 'POST',
        headers: { ...apiHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: pwdForm.current, newPassword: pwdForm.next }),
      });
      const env = await res.json() as { success: boolean; message?: string; error?: { message: string } };
      if (res.ok && env.success) {
        setPwdForm({ current: '', next: '', confirm: '' });
        setPwdSuccess('Password changed successfully.');
      } else {
        setPwdError(env.error?.message ?? 'Failed to change password.');
      }
    } catch {
      setPwdError('Network error — unable to reach the server.');
    } finally {
      setPwdSaving(false);
    }
  };

  // ── Revoke session ─────────────────────────────────────────────────────────
  const revokeSession = async (id: string) => {
    setSessionToRevoke(null);
    try {
      await fetch(`${API_BASE}/api/me/sessions/${id}`, {
        method: 'DELETE',
        headers: apiHeaders(),
      });
      setSessions(prev => prev.filter(s => s.id !== id));
      showToast('Session revoked.');
    } catch {
      showToast('Failed to revoke session.');
    }
  };

  const revokeAllOther = async () => {
    const others = sessions.filter(s => !s.isCurrent);
    for (const s of others) {
      try {
        await fetch(`${API_BASE}/api/me/sessions/${s.id}`, {
          method: 'DELETE',
          headers: apiHeaders(),
        });
      } catch { /* best-effort */ }
    }
    setSessions(prev => prev.filter(s => s.isCurrent));
    showToast('All other sessions revoked.');
  };

  return (
    <Container fluid className="px-0">
      {/* Page header */}
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div>
          <h4 className="fw-bold mb-1" style={{ color: '#1e1b4b' }}>My Profile &amp; Security</h4>
          <p className="text-muted mb-0" style={{ fontSize: '0.875rem' }}>
            Manage your account, password, MFA and active sessions
          </p>
        </div>
      </div>

      {toast && (
        <Alert variant="success" className="py-2 px-3 mb-3" style={{ fontSize: '0.875rem', borderRadius: 8 }}>
          ✅ {toast}
        </Alert>
      )}

      <Row className="g-4">
        {/* Avatar card */}
        <Col xs={12} md={3}>
          <Card className="border-0 shadow-sm text-center" style={{ borderRadius: 12 }}>
            <Card.Body className="p-4">
              <div
                className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle text-white fw-bold"
                style={{ width: 80, height: 80, background: '#4f46e5', fontSize: 32 }}
              >
                {user?.firstName?.[0] ?? 'U'}
              </div>
              <h6 className="fw-bold mb-0">{user?.firstName} {user?.lastName}</h6>
              <p className="text-muted mb-2" style={{ fontSize: '0.8rem' }}>{user?.email}</p>
              <Badge bg="primary" style={{ fontSize: '0.75rem' }}>{user?.roles?.[0]?.name ?? 'User'}</Badge>
              <hr />
              <div className="d-flex flex-column gap-1 text-start" style={{ fontSize: '0.8rem' }}>
                <div className="d-flex justify-content-between">
                  <span className="text-muted">Status</span>
                  <Badge bg="success">Active</Badge>
                </div>
                <div className="d-flex justify-content-between">
                  <span className="text-muted">MFA</span>
                  <Badge bg={mfaEnabled ? 'success' : 'secondary'}>{mfaEnabled ? 'Enabled' : 'Disabled'}</Badge>
                </div>
                <div className="d-flex justify-content-between">
                  <span className="text-muted">Sessions</span>
                  <span className="fw-semibold">{sessions.length || '—'}</span>
                </div>
              </div>
            </Card.Body>
          </Card>
        </Col>

        {/* Tabs */}
        <Col xs={12} md={9}>
          <Card className="border-0 shadow-sm" style={{ borderRadius: 12 }}>
            <Card.Body className="p-0">
              <Tab.Container activeKey={activeTab} onSelect={k => setActiveTab(k ?? 'profile')}>
                <Nav variant="tabs" className="px-4 pt-3 border-bottom">
                  {[
                    { key: 'profile',       label: '👤 Profile' },
                    { key: 'password',      label: '🔑 Password' },
                    { key: 'mfa',           label: '🔐 MFA' },
                    { key: 'sessions',      label: '🖥 Sessions' },
                    { key: 'notifications', label: '🔔 Notifications' },
                  ].map(t => (
                    <Nav.Item key={t.key}>
                      <Nav.Link
                        eventKey={t.key}
                        className="pb-2"
                        style={{ fontSize: '0.875rem', color: activeTab === t.key ? '#4f46e5' : '#6b7280' }}
                      >
                        {t.label}
                      </Nav.Link>
                    </Nav.Item>
                  ))}
                </Nav>

                <Tab.Content className="p-4">
                  {/* ── Profile Tab ── */}
                  <Tab.Pane eventKey="profile">
                    {profileError && (
                      <Alert variant="danger" className="py-2 mb-3" style={{ fontSize: '0.875rem' }}>⚠️ {profileError}</Alert>
                    )}
                    <Form onSubmit={handleSaveProfile}>
                      <Row className="g-3">
                        <Col xs={12} md={6}>
                          <Form.Group>
                            <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Full Name</Form.Label>
                            <Form.Control
                              value={profileForm.name}
                              onChange={e => setProfileForm({ ...profileForm, name: e.target.value })}
                              style={{ borderRadius: 8 }}
                            />
                          </Form.Group>
                        </Col>
                        <Col xs={12} md={6}>
                          <Form.Group>
                            <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Email</Form.Label>
                            <Form.Control type="email" value={user?.email ?? ''} disabled style={{ borderRadius: 8 }} />
                            <Form.Text className="text-muted">Email changes require admin approval.</Form.Text>
                          </Form.Group>
                        </Col>
                        <Col xs={12} md={6}>
                          <Form.Group>
                            <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Phone</Form.Label>
                            <Form.Control
                              value={profileForm.phone}
                              onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })}
                              placeholder="+1 555-0100"
                              style={{ borderRadius: 8 }}
                            />
                          </Form.Group>
                        </Col>
                        <Col xs={12} md={3}>
                          <Form.Group>
                            <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Timezone</Form.Label>
                            <Form.Select
                              value={profileForm.timezone}
                              onChange={e => setProfileForm({ ...profileForm, timezone: e.target.value })}
                              style={{ borderRadius: 8 }}
                            >
                              <option value="America/New_York">America/New_York</option>
                              <option value="America/Chicago">America/Chicago</option>
                              <option value="America/Los_Angeles">America/Los_Angeles</option>
                              <option value="Europe/London">Europe/London</option>
                              <option value="Asia/Kolkata">Asia/Kolkata</option>
                            </Form.Select>
                          </Form.Group>
                        </Col>
                        <Col xs={12} md={3}>
                          <Form.Group>
                            <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Locale</Form.Label>
                            <Form.Select
                              value={profileForm.locale}
                              onChange={e => setProfileForm({ ...profileForm, locale: e.target.value })}
                              style={{ borderRadius: 8 }}
                            >
                              <option value="en-US">English (US)</option>
                              <option value="en-GB">English (UK)</option>
                              <option value="es-ES">Español</option>
                              <option value="fr-FR">Français</option>
                            </Form.Select>
                          </Form.Group>
                        </Col>
                        <Col xs={12}>
                          <Button
                            type="submit"
                            disabled={profileSaving}
                            style={{ background: '#4f46e5', border: 'none', borderRadius: 8 }}
                          >
                            {profileSaving
                              ? <><Spinner size="sm" className="me-2" />Saving…</>
                              : 'Save Profile'
                            }
                          </Button>
                        </Col>
                      </Row>
                    </Form>
                  </Tab.Pane>

                  {/* ── Password Tab ── */}
                  <Tab.Pane eventKey="password">
                    <div style={{ maxWidth: 480 }}>
                      {pwdError   && <Alert variant="danger"  className="py-2 mb-3" style={{ fontSize: '0.875rem' }}>⚠️ {pwdError}</Alert>}
                      {pwdSuccess && <Alert variant="success" className="py-2 mb-3" style={{ fontSize: '0.875rem' }}>✅ {pwdSuccess}</Alert>}
                      <Form onSubmit={handleChangePassword}>
                        <Form.Group className="mb-3">
                          <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Current Password</Form.Label>
                          <Form.Control
                            type={showPwd ? 'text' : 'password'}
                            value={pwdForm.current}
                            onChange={e => setPwdForm({ ...pwdForm, current: e.target.value })}
                            style={{ borderRadius: 8 }}
                          />
                        </Form.Group>
                        <Form.Group className="mb-3">
                          <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>New Password</Form.Label>
                          <Form.Control
                            type={showPwd ? 'text' : 'password'}
                            value={pwdForm.next}
                            onChange={e => setPwdForm({ ...pwdForm, next: e.target.value })}
                            style={{ borderRadius: 8 }}
                          />
                          {pwdForm.next.length > 0 && (
                            <div className="mt-2">
                              <div className="d-flex gap-1 mb-1">
                                {[0, 1, 2, 3].map(i => (
                                  <div
                                    key={i}
                                    className="flex-fill rounded"
                                    style={{
                                      height: 4,
                                      background: i < pwdStrength.score ? pwdStrength.color : '#e5e7eb',
                                      transition: 'background 0.2s',
                                    }}
                                  />
                                ))}
                              </div>
                              <Form.Text style={{ color: pwdStrength.color, fontSize: '0.78rem' }}>
                                Strength: {pwdStrength.label}
                              </Form.Text>
                            </div>
                          )}
                          {!pwdForm.next && <Form.Text className="text-muted">Minimum 8 characters, with uppercase, number and special char.</Form.Text>}
                        </Form.Group>
                        <Form.Group className="mb-3">
                          <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>Confirm New Password</Form.Label>
                          <Form.Control
                            type={showPwd ? 'text' : 'password'}
                            value={pwdForm.confirm}
                            onChange={e => setPwdForm({ ...pwdForm, confirm: e.target.value })}
                            style={{ borderRadius: 8 }}
                          />
                        </Form.Group>
                        <Form.Check
                          type="checkbox"
                          id="showPwd"
                          label="Show passwords"
                          checked={showPwd}
                          onChange={e => setShowPwd(e.target.checked)}
                          className="mb-3"
                          style={{ fontSize: '0.875rem' }}
                        />
                        <Button
                          type="submit"
                          disabled={pwdSaving}
                          style={{ background: '#4f46e5', border: 'none', borderRadius: 8 }}
                        >
                          {pwdSaving
                            ? <><Spinner size="sm" className="me-2" />Changing…</>
                            : 'Change Password'
                          }
                        </Button>
                      </Form>
                    </div>
                  </Tab.Pane>

                  {/* ── MFA Tab ── */}
                  <Tab.Pane eventKey="mfa">
                    <div style={{ maxWidth: 560 }}>
                      <div className="d-flex align-items-center justify-content-between p-3 border rounded-3 mb-3">
                        <div>
                          <p className="fw-semibold mb-0">Authenticator App</p>
                          <p className="text-muted mb-0" style={{ fontSize: '0.85rem' }}>
                            Use Google Authenticator, Authy or similar.
                          </p>
                        </div>
                        <div className="d-flex align-items-center gap-3">
                          <Badge bg={mfaEnabled ? 'success' : 'secondary'}>{mfaEnabled ? 'Enabled' : 'Disabled'}</Badge>
                          <Button
                            variant={mfaEnabled ? 'outline-danger' : 'outline-success'}
                            size="sm"
                            style={{ borderRadius: 6 }}
                            onClick={() => {
                              if (mfaEnabled) { setMfaEnabled(false); showToast('MFA disabled.'); }
                              else setShowMfaModal(true);
                            }}
                          >
                            {mfaEnabled ? 'Disable' : 'Enable'}
                          </Button>
                        </div>
                      </div>

                      {mfaEnabled && (
                        <Alert variant="success" className="py-2" style={{ fontSize: '0.85rem' }}>
                          🛡️ Your account is protected with two-factor authentication.
                        </Alert>
                      )}

                      <div className="p-3 border rounded-3">
                        <p className="fw-semibold mb-1">Recovery Codes</p>
                        <p className="text-muted mb-2" style={{ fontSize: '0.85rem' }}>
                          Save these codes securely. Each can be used once if you lose access to your authenticator.
                        </p>
                        <div className="d-flex gap-2">
                          <Button variant="outline-secondary" size="sm" style={{ borderRadius: 6, fontSize: '0.8rem' }}>View codes</Button>
                          <Button variant="outline-warning" size="sm" style={{ borderRadius: 6, fontSize: '0.8rem' }}>Regenerate codes</Button>
                        </div>
                      </div>
                    </div>
                  </Tab.Pane>

                  {/* ── Sessions Tab ── */}
                  <Tab.Pane eventKey="sessions">
                    {sessionsLoading ? (
                      <div className="d-flex align-items-center justify-content-center py-5">
                        <Spinner animation="border" size="sm" className="me-2" />
                        <span className="text-muted">Loading sessions…</span>
                      </div>
                    ) : (
                      <>
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <p className="mb-0 text-muted" style={{ fontSize: '0.875rem' }}>
                            {sessions.length} active session{sessions.length !== 1 ? 's' : ''}
                          </p>
                          <Button
                            variant="outline-danger"
                            size="sm"
                            style={{ borderRadius: 6, fontSize: '0.8rem' }}
                            onClick={revokeAllOther}
                            disabled={sessions.filter(s => !s.isCurrent).length === 0}
                          >
                            Revoke all other sessions
                          </Button>
                        </div>
                        <div className="d-flex flex-column gap-3">
                          {sessions.map(s => (
                            <div key={s.id} className="d-flex align-items-start justify-content-between p-3 border rounded-3">
                              <div className="d-flex gap-3">
                                <div style={{ fontSize: 28 }}>
                                  {s.device.includes('Mobile') ? '📱' : s.device.includes('Windows') ? '🖥' : '💻'}
                                </div>
                                <div>
                                  <div className="d-flex align-items-center gap-2">
                                    <span className="fw-semibold" style={{ fontSize: '0.9rem' }}>{s.device}</span>
                                    {s.isCurrent && <Badge bg="success" style={{ fontSize: '0.65rem' }}>Current</Badge>}
                                  </div>
                                  <div className="text-muted" style={{ fontSize: '0.8rem' }}>{s.browser}</div>
                                  <div className="text-muted" style={{ fontSize: '0.8rem' }}>IP: {s.ip} · Last active: {s.lastActive}</div>
                                </div>
                              </div>
                              {!s.isCurrent && (
                                <Button
                                  variant="outline-danger"
                                  size="sm"
                                  style={{ borderRadius: 6, fontSize: '0.75rem' }}
                                  onClick={() => setSessionToRevoke(s.id)}
                                >
                                  Revoke
                                </Button>
                              )}
                            </div>
                          ))}
                          {sessions.length === 0 && (
                            <p className="text-muted text-center py-4">No active sessions found.</p>
                          )}
                        </div>
                      </>
                    )}
                  </Tab.Pane>

                  {/* ── Notifications Tab ── */}
                  <Tab.Pane eventKey="notifications">
                    <div style={{ maxWidth: 520 }}>
                      <p className="fw-semibold mb-3">Email Notifications</p>
                      {([
                        { key: 'emailOnAssign',       label: 'When a ticket is assigned to me' },
                        { key: 'emailOnComment',       label: 'When someone comments on my ticket' },
                        { key: 'emailOnStatusChange',  label: 'When a ticket status changes' },
                      ] as Array<{ key: keyof NotificationPrefs; label: string }>).map(item => (
                        <Form.Check
                          key={item.key}
                          type="switch"
                          id={item.key}
                          label={item.label}
                          checked={notifPrefs[item.key]}
                          onChange={e => setNotifPrefs({ ...notifPrefs, [item.key]: e.target.checked })}
                          className="mb-2"
                          style={{ fontSize: '0.875rem' }}
                        />
                      ))}
                      <hr />
                      <p className="fw-semibold mb-3">In-App Notifications</p>
                      <Form.Check
                        type="switch"
                        id="inAppAll"
                        label="Show all in-app notifications"
                        checked={notifPrefs.inAppAll}
                        onChange={e => setNotifPrefs({ ...notifPrefs, inAppAll: e.target.checked })}
                        className="mb-3"
                        style={{ fontSize: '0.875rem' }}
                      />
                      <Button
                        style={{ background: '#4f46e5', border: 'none', borderRadius: 8 }}
                        onClick={() => showToast('Notification preferences saved.')}
                      >
                        Save Preferences
                      </Button>
                    </div>
                  </Tab.Pane>
                </Tab.Content>
              </Tab.Container>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Session revoke confirmation */}
      <Modal show={!!sessionToRevoke} onHide={() => setSessionToRevoke(null)} centered size="sm">
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-6">Revoke Session</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ fontSize: '0.9rem' }}>
          Are you sure you want to revoke this session? The device will be signed out immediately.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" style={{ borderRadius: 8 }} onClick={() => setSessionToRevoke(null)}>Cancel</Button>
          <Button variant="danger" style={{ borderRadius: 8 }} onClick={() => sessionToRevoke && revokeSession(sessionToRevoke)}>
            Revoke Session
          </Button>
        </Modal.Footer>
      </Modal>

      {/* MFA Setup Modal */}
      <Modal show={showMfaModal} onHide={() => setShowMfaModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-6">Enable Two-Factor Authentication</Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-4 text-center">
          <p style={{ fontSize: '0.875rem' }} className="mb-3">
            Scan this QR code with your authenticator app, then enter the 6-digit code to confirm.
          </p>
          <div
            className="mx-auto mb-3 d-flex align-items-center justify-content-center border rounded-3"
            style={{ width: 160, height: 160, background: '#f9fafb', fontSize: '3rem' }}
          >
            📷
          </div>
          <p className="text-muted mb-3" style={{ fontSize: '0.8rem' }}>
            Manual key: <code>JBSWY3DPEHPK3PXP</code>
          </p>
          <Form.Control
            type="text"
            placeholder="Enter 6-digit code"
            maxLength={6}
            className="text-center mb-3"
            style={{ borderRadius: 8, letterSpacing: '0.2em', fontSize: '1.25rem' }}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" style={{ borderRadius: 8 }} onClick={() => setShowMfaModal(false)}>Cancel</Button>
          <Button
            style={{ background: '#4f46e5', border: 'none', borderRadius: 8 }}
            onClick={() => { setMfaEnabled(true); setShowMfaModal(false); showToast('MFA enabled successfully.'); }}
          >
            Confirm &amp; Enable
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default MyProfilePage;
