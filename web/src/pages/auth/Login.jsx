import { useState } from "react";

import {
  Link,
  Navigate,
  useNavigate,
} from "react-router-dom";

import {
  Eye,
  EyeOff,
  LockKeyhole,
  LogIn,
  Mail,
  Truck,
} from "lucide-react";

import toast from "react-hot-toast";

import { useAuth } from "../../context/AuthContext";

export default function Login() {
  const navigate = useNavigate();

  const {
    login,
    user,
  } = useAuth();

  const [formData, setFormData] = useState({
    login: "",
    password: "",
  });

  const [showPassword, setShowPassword] =
    useState(false);

  const [submitting, setSubmitting] =
    useState(false);

  if (user) {
    return (
      <Navigate
        to="/"
        replace
      />
    );
  }

  const handleChange = (event) => {
    const {
      name,
      value,
    } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (
      !formData.login.trim() ||
      !formData.password
    ) {
      toast.error(
        "Enter your email/mobile and password."
      );

      return;
    }

    try {
      setSubmitting(true);

      await login({
        login: formData.login.trim(),
        password: formData.password,
      });

      toast.success(
        "Login successful."
      );

      navigate("/", {
        replace: true,
      });
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to login.";

      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 lg:grid lg:grid-cols-2">

      {/* LEFT */}

      <div className="relative hidden overflow-hidden bg-slate-950 lg:flex lg:flex-col lg:justify-between">

        <div className="absolute -left-32 top-20 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />

        <div className="absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative z-10 p-12">

          <div className="flex items-center gap-4">

            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg">
              <Truck size={30} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-white">
                Courier Billing
              </h1>

              <p className="text-sm text-slate-400">
                Management System
              </p>
            </div>

          </div>

        </div>

        <div className="relative z-10 max-w-2xl px-12 pb-20">

          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-blue-400">
            Courier Operations
          </p>

          <h2 className="mt-5 text-5xl font-bold leading-tight text-white">
            Booking, billing and courier management in one place.
          </h2>

          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-400">
            Manage walk-in bookings, credit clients,
            airwaybills, courier tariffs, MIS reconciliation
            and invoicing from a single platform.
          </p>

        </div>

      </div>

      {/* RIGHT */}

      <div className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">

        <div className="w-full max-w-md">

          <div className="mb-8 flex items-center gap-3 lg:hidden">

            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Truck size={25} />
            </div>

            <div>
              <p className="font-bold text-slate-900">
                Courier Billing
              </p>

              <p className="text-xs text-slate-500">
                Management System
              </p>
            </div>

          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-9">

            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                Welcome Back
              </h1>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Sign in using your registered email address
                or mobile number.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="mt-8 space-y-5"
            >

              <div>

                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Email / Mobile Number
                </label>

                <div className="flex items-center rounded-xl border border-slate-300 bg-white px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-50">

                  <Mail
                    size={19}
                    className="text-slate-400"
                  />

                  <input
                    type="text"
                    name="login"
                    value={formData.login}
                    onChange={handleChange}
                    placeholder="Email or mobile number"
                    autoComplete="username"
                    className="w-full bg-transparent px-3 py-3.5 text-sm outline-none"
                  />

                </div>

              </div>

              <div>

                <div className="mb-2 flex items-center justify-between">

                  <label className="text-sm font-semibold text-slate-700">
                    Password
                  </label>

                </div>

                <div className="flex items-center rounded-xl border border-slate-300 bg-white px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-50">

                  <LockKeyhole
                    size={19}
                    className="text-slate-400"
                  />

                  <input
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    className="w-full bg-transparent px-3 py-3.5 text-sm outline-none"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        (current) => !current
                      )
                    }
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}
                  </button>

                </div>

              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3.5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >

                <LogIn size={19} />

                {submitting
                  ? "Signing In..."
                  : "Sign In"}

              </button>

            </form>

            <div className="mt-7 border-t border-slate-200 pt-6 text-center">

              <p className="text-sm text-slate-500">
                Don't have an account?{" "}
                <Link
                  to="/register"
                  className="font-semibold text-blue-600 hover:text-blue-700"
                >
                  Register
                </Link>
              </p>

            </div>

          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            Access is available only to approved users.
          </p>

        </div>

      </div>

    </div>
  );
}