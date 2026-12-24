import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Account, AuthProvider, useAuth } from "@jacobuid/king-auth";
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  UserRound,
  LogOut,
  Settings,
  LockKeyhole,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardHeader,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { appConfig } from "@/lib/app-config";
import { ThemeProvider } from "@/components/theme-provider";
import { ProfileSelection } from "@/components/profile-selection";
import { RestoreProfile } from "@/components/restore-profile";
import { forgetProfile, rememberProfile } from "@/lib/remembered-profile";
import { SiteHome } from "@/components/site-home";
import { OptionsDrawer } from "@/components/options-drawer";
import { ToastProvider } from "@/components/ui/toast";
import { useFormValidation } from "@/hooks/use-form-validation";
import { ThemeToggle } from "@/components/theme-toggle";
import "@fontsource/bebas-neue/latin-400.css";
import "@fontsource-variable/inter";
import "./style.css";

const paths = {
  signin: "/page/signin",
  verify: "/page/verify-email",
  forgot: "/page/forgot-password",
  private: "/page/private",
};
const passwordPattern =
  "(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[\\p{P}\\p{S}]).{8,128}";
const passwordHelp =
  "Use 8–128 characters with uppercase, lowercase, a number, and a special character.";

function Field({ name, label, type = "text", ...props }) {
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  const Icon = name === "email" ? UserRound : LockKeyhole;
  return (
    <div className="login-field">
      <Label htmlFor={name} className="sr-only">{label}</Label>
      <Input
        icon={Icon}
        id={name}
        name={name}
        type={password && visible ? "text" : type}
        placeholder={label}
        className={`login-field__input ${password ? "login-field__input--password" : ""}`}
        required
        {...props}
      />
      {password && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="login-field__toggle"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          aria-controls={name}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </Button>
      )}
    </div>
  );
}
function Message({ error, children }) {
  return children ? (
    <p
      role={error ? "alert" : "status"}
      className={`text-sm leading-relaxed ${error ? "text-destructive" : "text-success"}`}
    >
      {children}
    </p>
  ) : null;
}

function Profile() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await signOut();
      forgetProfile(user.id);
      navigate("/", { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="relative">
      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="profiles__settings"
            aria-label="Open profile menu"
            disabled={busy}
          >
            <Settings aria-hidden="true" />
          </Button>
        </SheetTrigger>
        <SheetContent>
          <SheetTitle className="app-dialog__title">Settings</SheetTitle>
          <SheetDescription className="sr-only">
            Manage your profile, account, and appearance.
          </SheetDescription>
          <div className="space-y-1">
            <span className="block">Signed in as</span>
            <span className="block max-w-64 truncate font-normal text-muted-foreground">
              {user.email}
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-border pb-3">
            <span>Appearance</span><ThemeToggle />
          </div>
          <Button variant="ghost" className="justify-start"
            disabled={Boolean(location.state?.changingProfile)}
            onClick={() => {
              setSettingsOpen(false);
              navigate(paths.private, {
                state: {
                  changingProfile: true,
                  returnTo: location.pathname + location.search + location.hash,
                  returnState: location.state,
                },
              });
            }}
          >
            <UserRound />
            Change profile
          </Button>
          <Button variant="ghost" className="justify-start" onClick={() => {
            setSettingsOpen(false);
            setOpen(true);
          }}>
            <UserRound />
            Account
          </Button>
          <Button variant="ghost" className="justify-start" disabled={busy} onClick={async () => {
            await logout();
            setSettingsOpen(false);
          }}>
            <LogOut />
            Logout
          </Button>
        </SheetContent>
      </Sheet>
      <div className="absolute right-0 top-12 w-64">
        <Message error>{error}</Message>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogTitle>Your account</DialogTitle>
          <DialogDescription>
            Manage your email, password, and signed-in devices with King Auth.
          </DialogDescription>
          {open && <Account className="king-account" gravatar={false} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Layout() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const titles = {
      "/": "Sign in",
      [paths.private]: "Profiles",
      "/page/home": "Home",
      "/page/workouts": "Workouts",
      [paths.verify]: "Verify email",
      [paths.forgot]: "Reset password",
      [paths.signin]: "Sign in",
    };
    const path = location.pathname.replace(/\/$/, "") || "/";
    const title = path.startsWith("/page/workouts/") ? "Exercise details" : titles[path];
    document.title = `${title || "Page not found"} · ${appConfig.name}`;
  }, [location.pathname]);
  const path = location.pathname.replace(/\/$/, "");
  if (![paths.private, "/page/home", "/page/workouts"].includes(path) &&
    !/^\/page\/workouts\/[a-z0-9-]+$/.test(path)) {
    return <PublicAuth />;
  }
  return <Private />;
}

function PublicAuth() {
  const base = import.meta.env.BASE_URL;
  return (
    <div
      className="login-page"
      style={{
        "--login-mobile-background": `url("${base}images/bg-login-mobile.png")`,
        "--login-tablet-background": `url("${base}images/bg-login-tablet.png")`,
      }}
    >
      <a href="#main" className="login-page__skip sr-only focus:not-sr-only">
        Skip to sign in
      </a>
      <main id="main" className="login-page__main">
        <Link to="/" className="login-page__brand" aria-label={`${appConfig.name} home`}>
          <img src={appConfig.logoUrl} alt={appConfig.name} />
        </Link>
        <Routes>
          <Route path="/" element={<AuthPage mode="signin" />} />
          <Route path={paths.signin} element={<AuthPage mode="signin" />} />
          <Route path={paths.verify} element={<AuthPage mode="verify" />} />
          <Route path={paths.forgot} element={<AuthPage mode="forgot" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function AuthPage({ mode }) {
  return <AuthForm key={mode} mode={mode} />;
}
function AuthForm({ mode }) {
  const validate = useFormValidation();
  const {
    call,
    isSignedIn,
    isLoading,
    error: sessionError,
    refresh,
  } = useAuth();
  const navigate = useNavigate();
  const [stage, setStage] = useState("start");
  const [email, setEmail] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const reset = mode === "forgot" && stage === "reset";
  const title =
    mode === "signin"
      ? "Sign-in"
      : mode === "verify"
        ? "Verify your email"
        : reset
          ? "Choose a new password"
          : "Forgot your password?";
  const description =
    mode === "signin"
      ? "Sign in to your King Auth account."
      : mode === "verify"
        ? "Enter the six-digit code sent to your email address."
        : reset
          ? "Enter your email code and a new password."
          : "We’ll send you a code to reset your password.";
  async function perform(event, action = "submit") {
    event.preventDefault();
    const form = event.currentTarget.closest("form") || event.currentTarget;
    const options = action === "resend" ? { fields: [form.elements.email] } : {};
    if (!validate(form, options)) return;
    const data = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (action === "resend") {
        await call(
          mode === "signin"
            ? "sign-in-code/send"
            : mode === "forgot"
              ? "email-otp/request-password-reset"
              : "email-otp/send-verification-otp",
          {
            email: data.email.trim(),
            ...(mode === "verify" ? { type: "email-verification" } : {}),
          },
        );
        setMessage(
          "If this address is eligible, a code is on its way. Wait one minute before resending.",
        );
      } else if (mode === "signin") {
        try {
          await call("sign-in/email", {
            email: data.email.trim(),
            password: data.password,
            rememberMe,
            ...(needsCode ? { loginCode: data.loginCode } : {}),
          });
          navigate(paths.private, { replace: true });
        } catch (e) {
          if (e.code === "EMAIL_CODE_REQUIRED") {
            setNeedsCode(true);
            await call("sign-in-code/send", { email: data.email.trim() });
          }
          throw e;
        }
      } else if (mode === "verify") {
        const result = await call("email-otp/verify-email", {
          email: data.email.trim(),
          otp: data.otp,
        });
        setStage("done");
        form.reset();
        setMessage(
          result?.user?.approvalStatus === "pending"
            ? "Email verified. Your account is awaiting owner approval. You can sign in once approved."
            : "Email verified. You can now sign in.",
        );
      } else if (!reset) {
        await call("email-otp/request-password-reset", {
          email: data.email.trim(),
        });
        setEmail(data.email.trim());
        setStage("reset");
        setMessage("If an account matches, a reset code is on its way.");
      } else {
        if (data.password !== data.confirmPassword)
          throw new Error("Passwords must match.");
        await call("email-otp/reset-password", {
          email: data.email.trim(),
          otp: data.otp,
          password: data.password,
        });
        form.reset();
        setStage("done");
        setMessage(
          "Password reset. You can now sign in with your new password.",
        );
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (mode === "signin" && isSignedIn)
    return <Navigate to={paths.private} replace />;
  return (
    <div className="login-panel">
      <Card className="login-panel__body">
        <CardHeader className="login-panel__header">
          <div className="login-panel__title-row">
            <h1 className="login-panel__title">{title}</h1>
            <span className="login-panel__slash" aria-hidden="true" />
          </div>
          <CardDescription className="login-panel__description">
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent className="login-panel__content">
          {mode === "signin" && isLoading && (
            <p role="status" className="mb-4 text-sm text-muted-foreground">
              Checking your session…
            </p>
          )}
          {stage !== "done" && (
            <form noValidate onSubmit={perform} className="space-y-5">
              <fieldset
                disabled={busy || (mode === "signin" && isLoading)}
                className="space-y-5"
              >
                <Field
                  name="email"
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  placeholder="Email address"
                  defaultValue={email}
                />
                {(mode === "verify" || reset) && (
                  <Field
                    name="otp"
                    label="Verification code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="000000"
                  />
                )}
                {(mode === "signin" || reset) && (
                  <Field
                    name="password"
                    label={reset ? "New password" : "Password"}
                    type="password"
                    autoComplete={reset ? "new-password" : "current-password"}
                    minLength={reset ? 8 : 1}
                    maxLength={128}
                    pattern={reset ? passwordPattern : undefined}
                    title={reset ? passwordHelp : undefined}
                  />
                )}
                {reset && (
                  <>
                    <Field
                      name="confirmPassword"
                      label="Confirm new password"
                      type="password"
                      autoComplete="new-password"
                      maxLength={128}
                    />
                    <p className="text-sm text-muted-foreground">
                      {passwordHelp}
                    </p>
                  </>
                )}
                {needsCode && (
                  <Field
                    name="loginCode"
                    label="Sign-in code sent to your email"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                  />
                )}
                {mode === "signin" && <div className="flex items-center gap-3">
                  <Checkbox id="remember-session" checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(checked === true)} />
                  <Label htmlFor="remember-session" className="text-sm leading-normal">
                    Stay signed in for up to 3 years
                  </Label>
                </div>}
                <Button
                  type="submit"
                  variant={mode === "signin" ? "primary-solid" : "default"}
                  className={`login-panel__submit w-full ${
                    mode === "signin" ? "login-panel__submit--signin" : ""
                  }`}
                >
                  {busy
                    ? "Working…"
                    : mode === "signin"
                      ? "Log In"
                      : mode === "verify"
                        ? "Verify email"
                        : reset
                          ? "Reset password"
                          : "Send reset code"}
                </Button>
              </fieldset>
              {(mode === "verify" || reset || needsCode) && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={busy}
                  onClick={(e) => perform(e, "resend")}
                >
                  Resend code
                </Button>
              )}
            </form>
          )}
          <Message error>{error}</Message>
          <Message>{message}</Message>
          {mode === "signin" &&
            sessionError &&
            sessionError.status !== 401 &&
            !isLoading && (
              <div className="mt-4">
                <Message error>{sessionError.message}</Message>
                <Button
                  variant="outline"
                  onClick={() => refresh().catch((e) => setError(e.message))}
                >
                  Retry session check
                </Button>
              </div>
            )}
          {mode === "signin" && (
            <div className="login-panel__divider" aria-hidden="true"><span>or</span></div>
          )}
          <div className="login-panel__links">
            {mode !== "signin" && (
              <Button asChild variant="link" size="sm">
                <Link to={paths.signin}>Back to sign in</Link>
              </Button>
            )}
            {mode === "signin" && (
              <>
                <Button asChild variant="link" size="sm">
                  <Link to={paths.forgot}>Forgot Password?</Link>
                </Button>
                <Button asChild variant="link" size="sm">
                  <Link to={paths.verify}>Verify Email</Link>
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Private() {
  const { user, isSignedIn, isLoading, error, refresh } = useAuth();
  const location = useLocation();
  const selectedProfileId = location.state?.profile?.id;
  useEffect(() => {
    if (isSignedIn && !isLoading && !error && user?.id && selectedProfileId) {
      rememberProfile(user.id, selectedProfileId);
    }
  }, [isSignedIn, isLoading, error, user?.id, selectedProfileId]);
  if (isLoading)
    return (
      <p role="status" className="m-auto p-6">
        Checking your session…
      </p>
    );
  if (error && error.status !== 401)
    return (
      <div className="m-auto space-y-4 p-6 text-center">
        <Message error>{error.message}</Message>
        <Button onClick={() => refresh().catch(() => {})}>Retry</Button>
        <Button asChild variant="outline">
          <Link to={paths.signin}>Sign in</Link>
        </Button>
      </div>
    );
  if (!isSignedIn) return <Navigate to={paths.signin} replace />;
  const path = location.pathname.replace(/\/$/, "");
  const workoutDetail = path.match(/^\/page\/workouts\/([a-z0-9-]+)$/);
  if (path === "/page/home" || path === "/page/workouts" || workoutDetail) {
    if (!location.state?.profile) return <RestoreProfile key={user.id} user={user}
      destination={location.pathname + location.search + location.hash}
      fallback={<Navigate to={paths.private} replace />} />;
    return <SiteHome
      profile={location.state.profile}
      exerciseId={workoutDetail?.[1]}
      accountControl={<Profile />}
      moreControl={<OptionsDrawer />}
    />;
  }
  const selection = <ProfileSelection key={user.id} user={user} accountControl={<Profile />} />;
  return location.state?.changingProfile ? selection
    : <RestoreProfile key={user.id} user={user} fallback={selection} />;
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <AuthProvider
      apiUrl={appConfig.auth.url}
      appName={appConfig.name}
      appPath={appConfig.basePath}
    >
      <ThemeProvider>
        <ToastProvider>
          <Layout />
        </ToastProvider>
      </ThemeProvider>
    </AuthProvider>
  </BrowserRouter>,
);
