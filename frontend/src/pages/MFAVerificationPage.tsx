import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, Alert, Form } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';

const RESEND_SECONDS = 30;
const RESEND_MAX = 3; // resend limit per spec

const MFAVerificationPage: React.FC = () => {
  const { verifyMFA, mfaPending, logout } = useAuth();
  const navigate = useNavigate();

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorType, setErrorType] = useState<'invalid' | 'expired' | 'consumed' | 'limit' | ''>('');
  const [mode, setMode] = useState<'otp' | 'recovery'>('otp');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [resendTimer, setResendTimer] = useState(RESEND_SECONDS);
  const [resendCount, setResendCount] = useState(0);
  const [trustDevice, setTrustDevice] = useState(false);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!mfaPending) navigate('/login');
  }, [mfaPending, navigate]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...otp];
    next[index] = value.slice(-1);
    setOtp(next);
    if (value && index < 5) inputsRef.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(''));
      inputsRef.current[5]?.focus();
    }
    e.preventDefault();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorType('');
    const code = mode === 'otp' ? otp.join('') : recoveryCode.trim();
    if (code.length < 6) { setError('Please enter a valid 6-character code.'); return; }

    setLoading(true);
    const ok = await verifyMFA(code);
    setLoading(false);

    if (ok) {
      // trustDevice would be sent to the API in production
      navigate('/tickets');
    } else {
      if (mode === 'otp') {
        // Simulate expired OTP for demo when code is '000000'
        const type = code === '000000' ? 'expired' : 'invalid';
        setErrorType(type);
        setError(type === 'expired' ? 'This OTP has expired. Please request a new code.' : 'Invalid OTP. Please check the code and try again.');
      } else {
        setErrorType('consumed');
        setError('Recovery code not recognised or already used. Each recovery code can only be used once.');
      }
      setOtp(['', '', '', '', '', '']);
      setTimeout(() => inputsRef.current[0]?.focus(), 0);
    }
  };

  const handleResend = () => {
    if (resendCount >= RESEND_MAX) return;
    setResendCount((c) => c + 1);
    setResendTimer(RESEND_SECONDS);
    setError('');
    setErrorType('');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center p-3"
      style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #4f46e5 100%)' }}
    >
      <Card style={{ width: '100%', maxWidth: 420 }} className="shadow-lg border-0 rounded-4">
        <Card.Body className="p-4 p-md-5">
          {/* Icon */}
          <div
            className="mx-auto mb-4 d-flex align-items-center justify-content-center rounded-circle"
            style={{ width: 64, height: 64, background: '#eef2ff', fontSize: 28 }}
          >
            🔐
          </div>

          <h2 className="fw-bold text-center mb-1" style={{ color: '#1e1b4b' }}>
            Two-Factor Authentication
          </h2>
          <p className="text-muted text-center mb-4" style={{ fontSize: '0.9rem' }}>
            {mode === 'otp'
              ? 'Enter the 6-digit code from your authenticator app.'
              : 'Enter one of your saved recovery codes.'}
          </p>

          {error && (
            <Alert
              variant={errorType === 'expired' ? 'warning' : errorType === 'consumed' ? 'info' : 'danger'}
              className="py-2 px-3 mb-3"
              style={{ fontSize: '0.875rem' }}
              role="alert"
              aria-live="assertive"
            >
              ⚠️ {error}
            </Alert>
          )}

          <Form onSubmit={handleVerify} noValidate>
            {mode === 'otp' ? (
              <div className="d-flex justify-content-center gap-2 mb-4" onPaste={handlePaste}>
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => { inputsRef.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    disabled={loading}
                    autoFocus={i === 0}
                    aria-label={`OTP digit ${i + 1}`}
                    style={{
                      width: 52, height: 56,
                      textAlign: 'center',
                      fontSize: '1.5rem',
                      fontWeight: 600,
                      border: '2px solid #d1d5db',
                      borderRadius: 10,
                      outline: 'none',
                      transition: 'border-color 0.15s',
                      color: '#1e1b4b',
                    }}
                    onFocus={(e) => (e.target.style.borderColor = '#4f46e5')}
                    onBlur={(e) => (e.target.style.borderColor = '#d1d5db')}
                  />
                ))}
              </div>
            ) : (
              <Form.Group className="mb-4">
                <Form.Label className="fw-semibold" style={{ fontSize: '0.875rem' }}>
                  Recovery code
                </Form.Label>
                <Form.Control
                  type="text"
                  placeholder="XXXX-XXXX-XXXX"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  disabled={loading}
                  autoFocus
                  size="lg"
                  style={{ borderRadius: 8, textAlign: 'center', letterSpacing: '0.1em' }}
                />
              </Form.Group>
            )}

            {/* Trust device checkbox */}
            <Form.Check
              type="checkbox"
              id="trustDevice"
              label="Trust this device for 30 days"
              checked={trustDevice}
              onChange={e => setTrustDevice(e.target.checked)}
              className="mb-3"
              style={{ fontSize: '0.85rem' }}
            />

            <Button
              type="submit"
              disabled={loading || (mode === 'otp' && otp.join('').length < 6)}
              className="w-100 fw-semibold"
              size="lg"
              style={{ background: '#4f46e5', border: 'none', borderRadius: 8 }}
            >
              {loading ? (
                <span>
                  <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                  Verifying…
                </span>
              ) : 'Verify'}
            </Button>
          </Form>

          {/* Actions */}
          <div className="d-flex flex-column align-items-center gap-2 mt-4" style={{ fontSize: '0.85rem' }}>
            {mode === 'otp' && (
              <>
                <Button
                  variant="link"
                  size="sm"
                  className="text-decoration-none p-0"
                  style={{ color: (resendTimer > 0 || resendCount >= RESEND_MAX) ? '#9ca3af' : '#4f46e5' }}
                  onClick={handleResend}
                  disabled={resendTimer > 0 || resendCount >= RESEND_MAX}
                  type="button"
                >
                  {resendCount >= RESEND_MAX
                    ? 'Resend limit reached — contact support'
                    : resendTimer > 0
                      ? `Resend code in ${resendTimer}s`
                      : `Resend code (${RESEND_MAX - resendCount} left)`}
                </Button>
              </>
            )}
            <Button
              variant="link"
              size="sm"
              className="text-decoration-none p-0"
              style={{ color: '#4f46e5' }}
              onClick={() => { setMode(mode === 'otp' ? 'recovery' : 'otp'); setError(''); }}
              type="button"
            >
              {mode === 'otp' ? 'Use a recovery code instead' : '← Back to authenticator app'}
            </Button>
            <Button
              variant="link"
              size="sm"
              className="text-decoration-none p-0 text-danger"
              onClick={handleLogout}
              type="button"
            >
              Cancel &amp; sign out
            </Button>
          </div>

          <Alert variant="info" className="mt-3 py-2 px-3 text-center" style={{ fontSize: '0.78rem', borderRadius: 8 }}>
            Demo OTP: <code>123456</code>
          </Alert>
        </Card.Body>
      </Card>
    </div>
  );
};

export default MFAVerificationPage;
