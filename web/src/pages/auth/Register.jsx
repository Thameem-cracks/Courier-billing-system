import { useState } from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  Truck,
  User,
  UserPlus,
} from "lucide-react";

import toast from "react-hot-toast";

import { useAuth } from "../../context/AuthContext";

export default function Register() {
  const navigate = useNavigate();

  const { register } = useAuth();

  const [formData, setFormData] =
    useState({
      name: "",
      email: "",
      mobile: "",
      password: "",
      confirmPassword: "",
    });

  const [showPassword, setShowPassword] =
    useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  const [submitting, setSubmitting] =
    useState(false);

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
      !formData.name.trim() ||
      !formData.email.trim() ||
      !formData.mobile.trim() ||
      !formData.password ||
      !formData.confirmPassword
    ) {
      toast.error(
        "Please fill all required fields."
      );

      return;
    }

    if (
      formData.password !==
      formData.confirmPassword
    ) {
      toast.error(
        "Passwords do not match."
      );

      return;
    }

    try {
      setSubmitting(true);

      const response = await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        mobile: formData.mobile.trim(),
        password: formData.password,
        confirmPassword:
          formData.confirmPassword,
      });

      toast.success(
        response.message ||
          "Registration successful."
      );

      navigate("/login", {
        replace: true,
        state: {
          registered: true,
        },
      });
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to register.";

      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputWrapper =
    "flex items-center rounded-xl border border-slate-300 bg-white px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-50";

  const inputClass =
    "w-full bg-transparent px-3 py-3.5 text-sm outline-none";

  return (
    <div className="min-h-screen bg-slate-100">

      <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-5 py-10">

        <div className="grid w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl lg:grid-cols-[0.85fr_1.15fr]">

          <div className="relative hidden overflow-hidden bg-slate-950 p-12 lg:flex lg:flex-col lg:justify-between">

            <div className="absolute -left-24 top-16 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl" />

            <div className="relative z-10">

              <div className="flex items-center gap-4">

                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white">
                  <Truck size={30} />
                </div>

                <div>
                  <h1 className="text-xl font-bold text-white">
                    Courier Billing
                  </h1>

                  <p className="text-sm text-slate-400">
                    Management System
                  </p>
                </div>

              </div>

            </div>

            <div className="relative z-10">

              <h2 className="text-4xl font-bold leading-tight text-white">
                Create your account.
              </h2>

              <p className="mt-5 leading-7 text-slate-400">
                Once registration is completed, your
                account will be submitted to the
                administrator for approval.
              </p>

              <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">

                <p className="font-semibold text-white">
                  Approval Required
                </p>

                <p className="mt-2 text-sm leading-6 text-slate-400">
                  You cannot access the booking system
                  until an administrator approves and
                  activates your account.
                </p>

              </div>

            </div>

          </div>

          <div className="p-6 sm:p-10 lg:p-12">

            <div className="mx-auto max-w-xl">

              <div>
                <h1 className="text-3xl font-bold text-slate-900">
                  User Registration
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                  Enter your details to request access.
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className="mt-8 space-y-5"
              >

                <div>

                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Full Name
                  </label>

                  <div className={inputWrapper}>

                    <User
                      size={19}
                      className="text-slate-400"
                    />

                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Enter full name"
                      autoComplete="name"
                      className={inputClass}
                    />

                  </div>

                </div>

                <div>

                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Email Address
                  </label>

                  <div className={inputWrapper}>

                    <Mail
                      size={19}
                      className="text-slate-400"
                    />

                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="Enter email address"
                      autoComplete="email"
                      className={inputClass}
                    />

                  </div>

                </div>

                <div>

                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Mobile Number
                  </label>

                  <div className={inputWrapper}>

                    <Phone
                      size={19}
                      className="text-slate-400"
                    />

                    <input
                      type="tel"
                      name="mobile"
                      value={formData.mobile}
                      onChange={handleChange}
                      placeholder="10-digit mobile number"
                      maxLength={10}
                      autoComplete="tel"
                      className={inputClass}
                    />

                  </div>

                </div>

                <div className="grid gap-5 sm:grid-cols-2">

                  <div>

                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Password
                    </label>

                    <div className={inputWrapper}>

                      <LockKeyhole
                        size={19}
                        className="shrink-0 text-slate-400"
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
                        placeholder="Minimum 8 characters"
                        autoComplete="new-password"
                        className={inputClass}
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowPassword(
                            (current) =>
                              !current
                          )
                        }
                        className="p-1 text-slate-400"
                      >
                        {showPassword ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>

                    </div>

                  </div>

                  <div>

                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Confirm Password
                    </label>

                    <div className={inputWrapper}>

                      <LockKeyhole
                        size={19}
                        className="shrink-0 text-slate-400"
                      />

                      <input
                        type={
                          showConfirmPassword
                            ? "text"
                            : "password"
                        }
                        name="confirmPassword"
                        value={
                          formData.confirmPassword
                        }
                        onChange={handleChange}
                        placeholder="Confirm password"
                        autoComplete="new-password"
                        className={inputClass}
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword(
                            (current) =>
                              !current
                          )
                        }
                        className="p-1 text-slate-400"
                      >
                        {showConfirmPassword ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>

                    </div>

                  </div>

                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3.5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >

                  <UserPlus size={19} />

                  {submitting
                    ? "Submitting..."
                    : "Create Account"}

                </button>

              </form>

              <div className="mt-7 border-t border-slate-200 pt-6 text-center">

                <p className="text-sm text-slate-500">
                  Already registered?{" "}
                  <Link
                    to="/login"
                    className="font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Sign In
                  </Link>
                </p>

              </div>

            </div>

          </div>

        </div>

      </div>

    </div>
  );
}