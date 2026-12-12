'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { userAuth as auth, userDb as db } from '@/app/lib/firebase';
import Cookies from 'js-cookie';
import { isDemoDomain, isValidityExpired } from '@/app/lib/guestUser';
import { APP_DEPLOYMENT_DOMAINS, normalizeDomainHost } from '@/app/lib/constant';
import {
  Box,
  Button,
  TextField,
  Typography,
  InputAdornment,
  IconButton,
  Snackbar,
  Alert,
  Paper,
  Fade,
  Avatar,
  Divider,
} from '@mui/material';

import {
  Visibility,
  VisibilityOff,
  Email as EmailIcon,
  Lock as LockIcon,
  Login as LoginIcon,
} from '@mui/icons-material';
import { useCustomTheme } from '@/app/lib/context/themeContext';
import Link from 'next/link';

export default function LoginPage() {
  const router = useRouter();
  const { theme } = useCustomTheme();
  const isDark = theme?.mode === 'dark';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [wrongDomainInfo, setWrongDomainInfo] = useState<{
    host: string;
    loginUrl: string;
  } | null>(null);

  const [snack, setSnack] = useState<{
    message: string;
    type: 'success' | 'error';
    open: boolean;
  }>({
    message: '',
    type: 'success',
    open: false,
  });

  const handleLogin = async (e?: React.FormEvent<HTMLFormElement>) => {
    if (e) e.preventDefault();

    if (!email || !password) {
      return setSnack({
        message: 'Please enter email and password.',
        type: 'error',
        open: true,
      });
    }

    setLoading(true);
    setWrongDomainInfo(null);

    try {
      const userCred = await signInWithEmailAndPassword(auth, email, password);
      const user = userCred.user;

      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        throw new Error('User data not found.');
      }

      const userData = userDoc.data();
      const isDemo = isDemoDomain();

      // Enforce domain binding: user must sign in on the same domain they signed up on
      const currentHost =
        typeof window !== 'undefined' ? normalizeDomainHost(window.location.hostname) : '';
      const registeredHost = normalizeDomainHost(userData.signupDomain);
      const isLocal = currentHost === 'localhost' || currentHost === '127.0.0.1';

      if (!isLocal && registeredHost && currentHost && registeredHost !== currentHost) {
        await signOut(auth);
        const matchedShard = APP_DEPLOYMENT_DOMAINS.find(
          (d) => normalizeDomainHost(d.url) === registeredHost
        );
        const baseUrl = matchedShard
          ? matchedShard.url.replace(/\/+$/, '')
          : `https://${registeredHost}`;
        setWrongDomainInfo({
          host: registeredHost,
          loginUrl: `${baseUrl}/user/login`,
        });
        throw new Error(`Your account belongs to ${registeredHost}. Please sign in there.`);
      }

      if (userData.role !== 'master') {
        // 1. Pending check (Bypassed if visiting on demo domain https://myorbitdemo.netlify.app/)
        if (userData.status === 'pending') {
          if (isDemo) {
            // Auto-approve user status on demo domain and set demo flags
            const demoUpdates: Record<string, unknown> = {
              status: 'active',
              accountStatus: 'active',
              isDemoUser: true,
              accountType: 'demo',
              isPermanent: false,
            };
            await updateDoc(doc(db, 'users', user.uid), demoUpdates);
            userData.status = 'active';
            userData.isDemoUser = true;
            userData.accountType = 'demo';
            userData.isPermanent = false;
          } else {
            await signOut(auth);
            throw new Error('Your account is pending approval by the master user.');
          }
        }

        if (userData.status === 'rejected') {
          await signOut(auth);
          throw new Error('Your account registration request has been rejected.');
        }

        // 2. Validity check
        if (userData.validity && isValidityExpired(userData.validity)) {
          // Disable account if validity is expired
          await updateDoc(doc(db, 'users', user.uid), { accountStatus: 'disabled' });
          await signOut(auth);
          throw new Error('Your 7-day trial validity has expired. Your account has been disabled. Please contact the master user to extend validity.');
        }

        // 3. Account status check
        if (userData.accountStatus === 'disabled') {
          await signOut(auth);
          throw new Error('Your account has been disabled by the administrator. Please contact the master user.');
        }
      }

      Cookies.set('uid', user.uid, { expires: 7, path: '/' });
      Cookies.set('role', userData.role, { expires: 7, path: '/' });

      setSnack({ message: 'Login successful.', type: 'success', open: true });

      // Clear any guest user data
      Cookies.remove('guest_uid');

      setTimeout(() => {
        router.push('/');
      }, 1000);
    } catch (err: unknown) {
      console.error(err);
      const firebaseErr = err as { code?: string; message?: string };
      let message = firebaseErr?.message || 'Login failed. Please try again.';

      if (firebaseErr?.code === 'auth/invalid-credential')
        message = 'Invalid email or password.';
      if (firebaseErr?.code === 'auth/network-request-failed')
        message = 'Network error. Check your connection.';
      if (firebaseErr?.code === 'auth/too-many-requests')
        message = 'Too many attempts. Try again later.';

      setSnack({ message, type: 'error', open: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: isDark
          ? 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)'
          : 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
        p: 2,
      }}
    >
      <Fade in timeout={800}>
        <Paper
          elevation={0}
          sx={{
            maxWidth: 440,
            width: '100%',
            p: { xs: 3, md: 5 },
            borderRadius: 6,
            bgcolor: isDark ? 'rgba(30, 41, 59, 0.8)' : 'rgba(255, 255, 255, 0.9)',
            backdropFilter: 'blur(12px)',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.2)'}`,
            boxShadow: isDark 
              ? '0 25px 50px -12px rgba(0, 0, 0, 0.5)' 
              : '0 25px 50px -12px rgba(0, 0, 0, 0.1)',
          }}
        >
          <Box display="flex" flexDirection="column" alignItems="center" mb={4}>
            <Avatar 
              sx={{ 
                width: 64, 
                height: 64, 
                mb: 2, 
                background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                boxShadow: '0 8px 16px rgba(99, 102, 241, 0.3)'
              }}
            >
              <LoginIcon fontSize="large" />
            </Avatar>
            <Typography variant="h4" fontWeight="900" sx={{ 
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              mb: 1
            }}>
              Welcome Back
            </Typography>
            <Typography variant="body2" color="text.secondary" fontWeight="500">
              Enter your credentials to access your account
            </Typography>
          </Box>

          {wrongDomainInfo && (
            <Alert severity="warning" sx={{ mb: 3, borderRadius: 3, fontWeight: 600 }}>
              Your account belongs to <strong>{wrongDomainInfo.host}</strong>. Please sign in on
              that server to access your data.
              <Box mt={1.5}>
                <Button
                  component="a"
                  href={wrongDomainInfo.loginUrl}
                  variant="contained"
                  size="small"
                  fullWidth
                  sx={{
                    borderRadius: 2,
                    fontWeight: 700,
                    textTransform: 'none',
                    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                  }}
                >
                  Go to {wrongDomainInfo.host} →
                </Button>
              </Box>
            </Alert>
          )}

          <form onSubmit={handleLogin}>
            <TextField
              fullWidth
              label="Email Address"
              variant="outlined"
              margin="normal"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <EmailIcon sx={{ color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                sx: { borderRadius: 3 }
              }}
            />

            <TextField
              fullWidth
              label="Password"
              variant="outlined"
              margin="normal"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <LockIcon sx={{ color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={() => setShowPassword((p) => !p)} edge="end">
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
                sx: { borderRadius: 3 }
              }}
            />

            <Button
              variant="contained"
              fullWidth
              type="submit"
              disabled={loading}
              sx={{ 
                mt: 4, 
                mb: 3, 
                py: 1.5, 
                borderRadius: 3,
                fontWeight: 800,
                fontSize: '1rem',
                textTransform: 'none',
                background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                boxShadow: '0 8px 16px rgba(99, 102, 241, 0.3)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                  boxShadow: '0 12px 20px rgba(99, 102, 241, 0.4)',
                }
              }}
            >
              {loading ? 'Authenticating...' : 'Sign In'}
            </Button>
          </form>

          <Divider sx={{ my: 3 }}>
            <Typography variant="body2" color="text.secondary" fontWeight="500">
              OR
            </Typography>
          </Divider>

          <Box textAlign="center">
            <Typography variant="body2" color="text.secondary" fontWeight="500">
              Don&apos;t have an account?{' '}
              <Link href="/user/signup" style={{ textDecoration: 'none' }}>
                <Typography component="span" color="primary" fontWeight="700" sx={{ '&:hover': { textDecoration: 'underline' } }}>
                  Create one now
                </Typography>
              </Link>
            </Typography>
          </Box>
        </Paper>
      </Fade>

      <Snackbar
        open={snack.open}
        autoHideDuration={4000}
        onClose={() => setSnack((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snack.type} variant="filled" sx={{ borderRadius: 3, fontWeight: 600 }}>
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
