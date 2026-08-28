import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Container, Col, Form, Button, Alert, Card, InputGroup } from 'react-bootstrap';

// ---------------------------------------------------------------------------
// Multi-tenant configuration
// When MULTI_TENANT = true, the tenant/company selector is shown.
// In production this list would be fetched from an API discovery endpoint.
// ---------------------------------------------------------------------------
const MULTI_TENANT = true;

const TENANTS = [
  { id: 'acme',  name: 'Acme Corp' },
  { id: 'beta',  name: 'Beta Inc' },
  { id: 'gamma', name: 'Gamma LLC' },
];

// Simulated locked accounts for demo purposes
const LOCKED_ACCOUNTS = ['locked@example.com'];

const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  // Form state
  const [tenant, setTenant]           = useState('');
  const [identifier, setIdentifier]   = useState('');   // email OR username
  const [password, setPassword]       = useState('');
  const [rememberMe, setRememberMe]   = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // UI state
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [errorType, setErrorType]     = useState<'invalid' | 'locked' | 'network' | 'sso' | ''>('');

  // ── Validation & submit ──────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorType('');

    if (MULTI_TENANT && !tenant) {
      setError('Please select your company / workspace.');
      return;
    }
    if (!identifier.trim()) {
      setError('Email or username is required.');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    // Locked-account guard
    if (LOCKED_ACCOUNTS.includes(identifier.toLowerCase())) {
      setErrorType('locked');
      setError(
        'Your account has been locked after too many failed attempts. ' +
        'Please contact your administrator or reset your password.',
      );
      return;
    }

    setLoading(true);
    let result: 'ok' | 'mfa_required' | 'error';
    try {
      result = await login(identifier, password);
    } catch {
      setLoading(false);
      setErrorType('network');
      setError('Network error — unable to reach the server. Please check your connection and try again.');
      return;
    }
    setLoading(false);

    if (result === 'mfa_required') navigate('/mfa');
    else if (result === 'ok')      navigate('/users/list');
    else {
      setErrorType('invalid');
      setError('Invalid email/username or password. Please try again.');
    }
  };

  // ── SSO handler (placeholder — not configured in this environment) ─────────
  const handleSSO = (provider: 'google' | 'microsoft') => {
    setErrorType('sso');
    setError(
      `${provider === 'google' ? 'Google' : 'Microsoft'} SSO is not configured in this environment. ` +
      'Please sign in with your email and password instead.',
    );
  };

  // ── Forgot password ─────────────────────────────────────────────────────
  const handleForgotPassword = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate('/forgot-password');
  };

  // ── Alert variant helper ─────────────────────────────────────────────────
  const alertVariant =
    errorType === 'locked'  ? 'warning'   :
    errorType === 'network' ? 'secondary' :
    errorType === 'sso'     ? 'info'      : 'danger';

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <Container fluid className="min-vh-100 d-flex p-0">

      {/* ── LEFT: Brand panel (hidden on mobile) ──────────────────────── */}
      <Col
        md={5}
        className="d-none d-md-flex flex-column justify-content-center p-5 text-white"
        style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #4f46e5 100%)' }}
      >
        {/* Logo + product name */}
        <div className="d-flex align-items-center gap-2 mb-4">
          <div
            style={{
              width: 48, height: 48, borderRadius: 12,
              background: 'rgba(255,255,255,0.18)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 24,
            }}
          >
            🎫
          </div>
          <span className="fw-bold fs-3 letter-spacing-1">TicketFlow</span>
        </div>

        {/* Tagline */}
        <h2 className="fw-bold display-6 lh-sm mb-3">
          Resolve faster,<br />together.
        </h2>
        <p className="opacity-75 mb-4" style={{ maxWidth: 340 }}>
          The unified platform for support teams to manage, track and resolve
          tickets at scale — across every channel.
        </p>

        {/* Feature highlights */}
        <ul className="list-unstyled d-flex flex-column gap-2 mb-5">
          {[
            'Role-based access control',
            'Real-time collaboration',
            'SLA tracking &amp; alerts',
            'Omni-channel support',
            'Multi-tenant workspace isolation',
          ].map(f => (
            <li key={f} className="d-flex align-items-center gap-2" style={{ fontSize: '0.95rem' }}>
              <span style={{ color: '#a5f3fc', fontWeight: 700 }}>✓</span>
              <span dangerouslySetInnerHTML={{ __html: f }} />
            </li>
          ))}
        </ul>

        {/* Footer note */}
        <p className="opacity-50 mb-0" style={{ fontSize: '0.78rem' }}>
          © {new Date().getFullYear()} TicketFlow. Secure, enterprise-grade.
        </p>
      </Col>

      {/* ── RIGHT: Login form panel ────────────────────────────────────── */}
      <Col
        md={7}
        className="d-flex align-items-center justify-content-center p-4"
        style={{ background: '#f8f9fb' }}
      >
        <Card className="shadow-sm border-0 w-100" style={{ maxWidth: 480 }}>
          <Card.Body className="p-4 p-md-5">

            {/* Mobile-only brand mark */}
            <div className="d-flex d-md-none align-items-center gap-2 mb-4">
              <div
                style={{
                  width: 36, height: 36, borderRadius: 8,
                  background: '#4f46e5',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 18,
                }}
              >
                🎫
              </div>
              <span className="fw-bold fs-5 text-dark">TicketFlow</span>
            </div>

            {/* Heading */}
            <h1 className="h3 fw-bold mb-1 text-dark">Sign in to TicketFlow</h1>
            <p className="text-muted mb-4" style={{ fontSize: '0.9rem' }}>
              Welcome back! Enter your credentials to continue.
            </p>

            {/* Error / status alert */}
            {error && (
              <Alert
                variant={alertVariant}
                className="py-2 mb-4"
                role="alert"
                aria-live="assertive"
              >
                {errorType === 'locked'  && <strong>Account locked.&nbsp;</strong>}
                {errorType === 'network' && <strong>Connection error.&nbsp;</strong>}
                {errorType === 'invalid' && <strong>Sign-in failed.&nbsp;</strong>}
                {errorType === 'sso'     && <strong>SSO unavailable.&nbsp;</strong>}
                {error}
              </Alert>
            )}

            <Form onSubmit={handleSubmit} noValidate>

              {/* ── 1. Tenant / Company selector (multi-tenant only) ─── */}
              {MULTI_TENANT && (
                <Form.Group className="mb-3" controlId="tenant">
                  <Form.Label className="fw-semibold">
                    Company / Workspace
                    <span
                      className="ms-1 text-muted"
                      title="Select the organisation workspace you belong to."
                      style={{ cursor: 'help', fontSize: '0.8rem' }}
                    >
                      ⓘ
                    </span>
                  </Form.Label>
                  <Form.Select
                    value={tenant}
                    onChange={e => setTenant(e.target.value)}
                    disabled={loading}
                    aria-label="Select your company or workspace"
                    aria-required="true"
                    style={{ borderRadius: 8 }}
                  >
                    <option value="">— Select your company —</option>
                    {TENANTS.map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </Form.Select>
                  <Form.Text className="text-muted" style={{ fontSize: '0.78rem' }}>
                    Not sure which to pick? Contact your IT administrator.
                  </Form.Text>
                </Form.Group>
              )}

              {/* ── 2. Email / Username ──────────────────────────────── */}
              <Form.Group className="mb-3" controlId="identifier">
                <Form.Label className="fw-semibold">Email or Username</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="you@company.com or your username"
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  disabled={loading}
                  autoComplete="username"
                  aria-required="true"
                  style={{ borderRadius: 8 }}
                />
              </Form.Group>

              {/* ── 3. Password + forgot-password link ──────────────── */}
              <Form.Group className="mb-3" controlId="password">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <Form.Label className="mb-0 fw-semibold">Password</Form.Label>
                  <Button
                    variant="link"
                    size="sm"
                    className="p-0 text-decoration-none"
                    style={{ fontSize: '0.85rem', color: '#4f46e5' }}
                    onClick={handleForgotPassword}
                    tabIndex={0}
                    type="button"
                  >
                    Forgot password?
                  </Button>
                </div>
                <InputGroup>
                  <Form.Control
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    disabled={loading}
                    autoComplete="current-password"
                    aria-required="true"
                    style={{ borderRadius: '8px 0 0 8px' }}
                  />
                  <Button
                    variant="outline-secondary"
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{ borderRadius: '0 8px 8px 0' }}
                  >
                    {showPassword ? '🙈' : '👁'}
                  </Button>
                </InputGroup>
              </Form.Group>

              {/* ── 4. Remember me ──────────────────────────────────── */}
              <Form.Check
                type="checkbox"
                id="rememberMe"
                label="Remember me for 30 days"
                checked={rememberMe}
                onChange={e => setRememberMe(e.target.checked)}
                className="mb-4"
                style={{ fontSize: '0.9rem' }}
              />

              {/* ── 5. Sign-in action ────────────────────────────────── */}
              <Button
                type="submit"
                className="w-100 mb-3 fw-semibold"
                disabled={loading}
                style={{
                  background: '#4f46e5',
                  borderColor: '#4f46e5',
                  borderRadius: 8,
                  padding: '10px 0',
                  fontSize: '1rem',
                }}
              >
                {loading ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                      aria-hidden="true"
                    />
                    Signing in…
                  </>
                ) : (
                  'Sign in'
                )}
              </Button>
            </Form>

            {/* ── 6. SSO divider ──────────────────────────────────────── */}
            <div className="position-relative text-center my-3">
              <hr className="my-0" style={{ borderColor: '#dee2e6' }} />
              <span
                className="position-absolute top-50 start-50 translate-middle px-3 bg-white text-muted"
                style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}
              >
                or continue with SSO
              </span>
            </div>

            {/* ── 7. SSO buttons ──────────────────────────────────────── */}
            <div className="d-flex gap-2 mb-4">
              {/* Google SSO */}
              <Button
                variant="outline-secondary"
                className="flex-fill d-flex align-items-center justify-content-center gap-2"
                type="button"
                onClick={() => handleSSO('google')}
                style={{ borderRadius: 8, fontSize: '0.9rem' }}
              >
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z"
                  />
                </svg>
                Google
              </Button>

              {/* Microsoft SSO */}
              <Button
                variant="outline-secondary"
                className="flex-fill d-flex align-items-center justify-content-center gap-2"
                type="button"
                onClick={() => handleSSO('microsoft')}
                style={{ borderRadius: 8, fontSize: '0.9rem' }}
              >
                <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
                  <path fill="#f35325" d="M1 1h9v9H1z" />
                  <path fill="#81bc06" d="M11 1h9v9h-9z" />
                  <path fill="#05a6f0" d="M1 11h9v9H1z" />
                  <path fill="#ffba08" d="M11 11h9v9h-9z" />
                </svg>
                Microsoft
              </Button>
            </div>

            {/* ── Demo credentials hint ─────────────────────────────── */}
            <Alert variant="info" className="py-2 mb-0" style={{ fontSize: '0.78rem' }}>
              <strong>Demo credentials:</strong><br />
              <code>admin@acme.com</code> / <code>Password1!</code>
              <br /><span className="text-muted">(the email seeded via <code>npm run seed</code>)</span>
            </Alert>

          </Card.Body>
        </Card>
      </Col>
    </Container>
  );
};

export default LoginPage;
