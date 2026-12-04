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
  Crown,
  ShieldCheck,
  Layers,
  UserRound,
  LogOut,
  ChevronDown,
  Mail,
  LockKeyhole,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { appConfig } from "@/lib/app-config";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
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
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} required {...props} />
    </div>
  );
}
function Message({ error, children }) {
  return children ? (
    <p
      role={error ? "alert" : "status"}
      className={`text-sm leading-relaxed ${error ? "text-destructive" : "text-muted-foreground"}`}
    >
      {children}
    </p>
  ) : null;
}

function Profile() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            aria-label="Open profile menu"
            disabled={busy}
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs text-foreground">
              {user.email?.slice(0, 1).toUpperCase() || <UserRound />}
            </span>
            <span className="hidden sm:inline">Profile</span>
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>
            <span className="block">Signed in as</span>
            <span className="block max-w-64 truncate font-normal text-muted-foreground">
              {user.email}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setOpen(true)}>
            <UserRound />
            Account
          </DropdownMenuItem>
          <DropdownMenuItem disabled={busy} onSelect={logout}>
            <LogOut />
            Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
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
  const { isSignedIn } = useAuth();
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const titles = {
      "/": "Home",
      [paths.private]: "Workspace",
      [paths.verify]: "Verify email",
      [paths.forgot]: "Reset password",
      [paths.signin]: "Sign in",
    };
    const path = location.pathname.replace(/\/$/, "") || "/";
    document.title = `${titles[path] || "Page not found"} · ${appConfig.name}`;
  }, [location.pathname]);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-3">
        Skip to content
      </a>
      <header className="border-b">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2 font-semibold tracking-tight"
          >
            <img src={appConfig.logoUrl} alt="" className="size-9 shrink-0" />
            <span className="max-w-24 truncate sm:max-w-none">
              {appConfig.name}
            </span>
          </Link>
          <nav
            aria-label="Main navigation"
            className="flex shrink-0 items-center gap-2"
          >
            <ThemeToggle />
            <Button asChild variant="ghost" className="hidden sm:inline-flex">
              <Link to="/">Home</Link>
            </Button>
            {isSignedIn ? (
              <>
                <Button
                  asChild
                  variant="ghost"
                  className="hidden sm:inline-flex"
                >
                  <Link to={paths.private}>Workspace</Link>
                </Button>
                <Profile />
              </>
            ) : (
              <Button asChild>
                <Link to={paths.signin}>Sign in</Link>
              </Button>
            )}
          </nav>
        </div>
      </header>
      <main id="main" className="flex flex-1 flex-col">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path={paths.signin} element={<AuthPage mode="signin" />} />
          <Route path={paths.verify} element={<AuthPage mode="verify" />} />
          <Route path={paths.forgot} element={<AuthPage mode="forgot" />} />
          <Route path={paths.private} element={<Private />} />
          <Route
            path="*"
            element={
              <div className="m-auto space-y-4 p-6 text-center">
                <h1 className="text-3xl font-semibold">Page not found</h1>
                <Button asChild>
                  <Link to="/">Back to home</Link>
                </Button>
              </div>
            }
          />
        </Routes>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-6 py-6 text-sm text-muted-foreground">
          <span>{appConfig.name}</span>
          <span>A simple place to start something great.</span>
        </div>
      </footer>
    </div>
  );
}

function Landing() {
  const { isSignedIn } = useAuth();
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-24">
      <section className="max-w-3xl">
        <span className="rounded-full border bg-muted px-3 py-1 text-sm font-medium">
          Your next idea starts here
        </span>
        <h1 className="mt-7 text-5xl font-semibold leading-[1.08] tracking-tight sm:text-7xl">
          A strong foundation.
          <br />
          <span className="text-muted-foreground">Make it your own.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
          {appConfig.description}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to={isSignedIn ? paths.private : paths.signin}>
              {isSignedIn ? "Open workspace" : "Get started"}
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to={paths.verify}>Verify your email</Link>
          </Button>
        </div>
      </section>
      <section
        aria-label="Features"
        className="mt-20 grid gap-5 md:grid-cols-3"
      >
        {[
          [
            ShieldCheck,
            "One account. All yours.",
            "Sign in with your King Auth account and keep your identity in one place.",
          ],
          [
            Layers,
            "Space to make progress.",
            "A private workspace that is ready for your ideas and your next steps.",
          ],
          [
            Crown,
            "Built to become yours.",
            "A clean, flexible foundation that grows with your project.",
          ],
        ].map(([Icon, title, description]) => (
          <Card key={title}>
            <CardHeader>
              <Icon className="mb-3 size-6 text-muted-foreground" />
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>
    </div>
  );
}

function AuthPage({ mode }) {
  return <AuthForm key={mode} mode={mode} />;
}
function AuthForm({ mode }) {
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
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const reset = mode === "forgot" && stage === "reset";
  const title =
    mode === "signin"
      ? "Welcome back"
      : mode === "verify"
        ? "Verify your email"
        : reset
          ? "Choose a new password"
          : "Forgot your password?";
  const description =
    mode === "signin"
      ? "Sign in to your workspace with King Auth."
      : mode === "verify"
        ? "Enter the six-digit code sent to your email address."
        : reset
          ? "Enter your email code and a new password."
          : "We’ll send you a code to reset your password.";
  async function perform(event, action = "submit") {
    event.preventDefault();
    const form = event.currentTarget.closest("form") || event.currentTarget;
    if (
      action === "resend"
        ? !form.elements.email.reportValidity()
        : !form.reportValidity()
    )
      return;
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
            rememberMe: remember,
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
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-16">
      <span className="mb-6 flex size-12 items-center justify-center rounded-xl bg-muted text-foreground">
        {mode === "verify" ? <Mail /> : <LockKeyhole />}
      </span>
      <Card>
        <CardHeader>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          {stage !== "done" && (
            <form onSubmit={perform} className="space-y-5">
              <fieldset
                disabled={busy || (mode === "signin" && isLoading)}
                className="space-y-5"
              >
                <Field
                  name="email"
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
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
                {mode === "signin" && (
                  <Button
                    type="button"
                    variant="outline"
                    aria-pressed={remember}
                    className="w-full"
                    onClick={() => setRemember(!remember)}
                  >
                    {remember
                      ? "Remember this device: on"
                      : "Remember this device: off"}
                  </Button>
                )}
                <Button type="submit" className="w-full">
                  {busy
                    ? "Working…"
                    : mode === "signin"
                      ? "Sign in"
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
          <div className="mt-6 flex flex-wrap justify-center gap-x-3 gap-y-1">
            {mode !== "signin" && (
              <Button asChild variant="link" size="sm">
                <Link to={paths.signin}>Back to sign in</Link>
              </Button>
            )}
            {mode === "signin" && (
              <>
                <Button asChild variant="link" size="sm">
                  <Link to={paths.forgot}>Forgot password?</Link>
                </Button>
                <Button asChild variant="link" size="sm">
                  <Link to={paths.verify}>Verify email</Link>
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Powered by King Auth
      </p>
    </div>
  );
}

function Private() {
  const { user, isSignedIn, isLoading, error, refresh } = useAuth();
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
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-16">
      <p className="mb-3 text-sm font-medium text-muted-foreground">
        YOUR WORKSPACE
      </p>
      <h1 className="text-4xl font-semibold tracking-tight">
        Welcome, {user.name || user.email.split("@")[0]}.
      </h1>
      <p className="mt-4 text-muted-foreground">
        You’re signed in. This is your space to build what comes next.
      </p>
      <Card className="mt-10">
        <CardHeader>
          <ShieldCheck className="mb-3 size-7 text-muted-foreground" />
          <CardTitle>You’re all set</CardTitle>
          <CardDescription>
            Your King Auth account is connected. Open your profile in the top
            right to view your account or log out.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            Your project starts here.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <AuthProvider
      apiUrl={appConfig.auth.url}
      appName={appConfig.name}
      appPath={appConfig.basePath}
    >
      <ThemeProvider>
        <Layout />
      </ThemeProvider>
    </AuthProvider>
  </BrowserRouter>,
);
