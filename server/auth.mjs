// Accounts: email + password, a 6-digit email code on sign-up and on every new device, password reset by code.
import { betterAuth } from 'better-auth';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { APIError } from 'better-auth/api';
import { getPool } from './db.mjs';
import { sendMail } from './mail.mjs';

const DAY = 86400;
// Same rule as the form: 8+ characters with a number and a symbol. Checked again here because forms can be skipped.
const strong = (v) => typeof v === 'string' && v.length >= 8 && /\d/.test(v) && /[^A-Za-z0-9]/.test(v);

let auth;
export function getAuth() {
  if (auth) return auth;
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('BETTER_AUTH_SECRET must be set (32 characters or more)');
  auth = betterAuth({
    appName: 'AllinaX',
    secret,
    // Live: always the real address, never whatever host a request claims. Previews and local: the address being used.
    baseURL: process.env.BETTER_AUTH_URL || (process.env.VERCEL_ENV === 'production' ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined),
    basePath: '/api/auth',
    database: getPool(),
    telemetry: { enabled: false },
    emailAndPassword: {
      enabled: true, requireEmailVerification: true, minPasswordLength: 8, maxPasswordLength: 128, revokeSessionsOnPasswordReset: true,
      onExistingUserSignUp: async ({ user }) => sendMail({ to: user.email, subject: 'You already have an AllinaX account', heading: 'You already have an account', text: 'Someone, probably you, tried to sign up with this email. Sign in instead, or choose "Forgot password?" to set a new one. If it was not you, ignore this email.' }),
    },
    emailVerification: { autoSignInAfterVerification: true },
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    rateLimit: {
      enabled: !(process.env.RATE_LIMIT === 'off' && !process.env.VERCEL), storage: 'database', window: 60, max: 100,
      customRules: { '/sign-in/email': { window: 60, max: 8 }, '/sign-up/email': { window: 60, max: 5 }, '/change-password': { window: 60, max: 5 }, '/get-session': false },
    },
    advanced: { ipAddress: { ipAddressHeaders: ['x-vercel-forwarded-for', 'x-forwarded-for'] } },
    databaseHooks: {
      // Two-step codes are on for everyone, as in the design (sign in, then a code). A trusted device skips it for 30 days.
      user: { create: { before: async (user) => ({ data: { ...user, name: String(user.name || '').trim().slice(0, 120), twoFactorEnabled: true } }) } },
    },
    hooks: {
      before: async (ctx) => {
        const pw = ctx.path === '/sign-up/email' || ctx.path === '/email-otp/reset-password' ? ctx.body?.password : ctx.path === '/change-password' ? ctx.body?.newPassword : null;
        if (pw != null && !strong(pw)) throw new APIError('BAD_REQUEST', { code: 'WEAK_PASSWORD', message: 'Use 8 or more characters with a number and a symbol.' });
      },
    },
    plugins: [
      twoFactor({
        totpOptions: { disable: true },
        otpOptions: { storeOTP: 'hashed', period: 10, allowedAttempts: 5, sendOTP: ({ user, otp }) => sendMail({ to: user.email, subject: `${otp} is your AllinaX sign-in code`, heading: 'Your sign-in code', text: 'Enter this code to finish signing in. It works for 10 minutes. If you did not try to sign in, change your password.', code: otp }) },
      }),
      emailOTP({
        otpLength: 6, expiresIn: 600, allowedAttempts: 5, storeOTP: 'hashed', sendVerificationOnSignUp: true, disableSignUp: true,
        sendVerificationOTP: ({ email, otp, type }) => type === 'forget-password'
          ? sendMail({ to: email, subject: `${otp} is your AllinaX reset code`, heading: 'Reset your password', text: 'Enter this code to choose a new password. It works for 10 minutes. If you did not ask for this, ignore this email.', code: otp })
          : sendMail({ to: email, subject: `${otp} is your AllinaX code`, heading: 'Confirm your email', text: 'Enter this code to finish creating your account. It works for 10 minutes.', code: otp }),
      }),
    ],
  });
  return auth;
}
export function resetAuth() { auth = null; }
