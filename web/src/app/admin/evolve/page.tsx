"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Save,
  Lock,
  Unlock,
  Calendar,
  ExternalLink,
} from "lucide-react";
import { useAdmin } from "@/components/admin/AdminProvider";

export default function AdminEvolveEntriesPage() {
  const {
    liveEvolveRegs,
    registrationAvailability,
    handleUpdateRegistrationAvailability,
  } = useAdmin();

  const [isOpen, setIsOpen] = useState(true);
  const [closedMessage, setClosedMessage] = useState("");
  const [deadline, setDeadline] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (registrationAvailability) {
      setIsOpen(registrationAvailability.open);
      setClosedMessage(
        registrationAvailability.message ||
          "Registration for Evolve 8.0 is currently closed. For enquiries or late registration assistance, please contact Kingshouse Learning Centre."
      );
      setDeadline(registrationAvailability.deadline || "");
    }
  }, [registrationAvailability]);

  const handleSaveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    setSavedSuccess(false);
    try {
      await handleUpdateRegistrationAvailability({
        open: isOpen,
        message: closedMessage.trim(),
        deadline: deadline.trim(),
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update availability"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (targetState: boolean) => {
    setIsOpen(targetState);
    setSaving(true);
    setErrorMsg("");
    setSavedSuccess(false);
    try {
      await handleUpdateRegistrationAvailability({
        open: targetState,
        message: closedMessage.trim(),
        deadline: deadline.trim(),
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (err: unknown) {
      setIsOpen(!targetState);
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update availability"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Registration Availability & Control Card */}
      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-[#0d002b]">
                Registration Availability Control
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                  isOpen
                    ? "bg-[#9dff13]/25 text-[#0d002b]"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {isOpen ? (
                  <>
                    <Unlock className="h-3 w-3 text-[#3b00b3]" />
                    <span>PUBLIC REGISTRATION OPEN</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3 text-red-600" />
                    <span>PUBLIC REGISTRATION CLOSED</span>
                  </>
                )}
              </span>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              Control whether schools and coordinators can submit new entries on{" "}
              <code>/evolve#register</code>. When closed, public submissions are
              locked and your custom announcement is displayed.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleToggle(!isOpen)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all ${
                isOpen
                  ? "bg-red-50 text-red-700 border border-red-200 hover:bg-red-600 hover:text-white"
                  : "bg-[#100038] text-[#9dff13] hover:bg-[#3b00b3] hover:text-white"
              }`}
            >
              {isOpen ? (
                <>
                  <Lock className="h-4 w-4" />
                  <span>Lock / Close Registration</span>
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4" />
                  <span>Re-open Registration</span>
                </>
              )}
            </button>

            <Link
              href="/evolve#register"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <span>View Public Form</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {savedSuccess && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-extrabold text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Registration availability settings successfully updated and
              persisted in Neon Postgres.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs font-extrabold text-red-800 border border-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSaveAvailability} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600">
                Notice Displayed When Closed / Full
              </label>
              <textarea
                rows={2}
                value={closedMessage}
                onChange={(e) => setClosedMessage(e.target.value)}
                placeholder="Registration for Evolve 8.0 is currently closed. For enquiries or late registration assistance, please contact Kingshouse Learning Centre."
                className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-xs text-gray-800 placeholder-gray-400 focus:border-[#3b00b3] focus:outline-none focus:ring-1 focus:ring-[#3b00b3]"
              />
              <p className="mt-1 text-[11px] text-gray-400">
                This notice appears on <code>/evolve#register</code> when
                registration is closed, along with Kingshouse support hotlines.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600">
                Official Deadline / Window
              </label>
              <div className="mt-1 relative">
                <input
                  type="text"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  placeholder="e.g. 20 Nov 2026, 11:59 PM"
                  className="w-full rounded-xl border border-gray-200 p-3 text-xs text-gray-800 placeholder-gray-400 focus:border-[#3b00b3] focus:outline-none focus:ring-1 focus:ring-[#3b00b3]"
                />
              </div>
              <p className="mt-1 text-[11px] text-gray-400">
                Optional badge shown to visitors on the registration card.
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3b00b3] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#100038] disabled:opacity-50 transition-colors shadow-sm"
            >
              <Save className="h-4 w-4" />
              <span>
                {saving ? "Saving Changes..." : "Save Availability Settings"}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* 2. Registered Schools & Entries Table */}
      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#0d002b]">
              Evolve 8.0 Registered Schools &amp; Teams ({liveEvolveRegs.length})
            </h2>
            <p className="text-xs text-gray-500">
              Live <code>/evolve</code> school registrations persisted in Neon
              Postgres. Import test pupils into the Student Roster with one click.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/students"
              className="rounded-xl bg-[#100038] px-4 py-2.5 text-xs font-extrabold text-[#9dff13] hover:bg-[#3b00b3] hover:text-white"
            >
              Generate Exam Slips →
            </Link>
          </div>
        </div>

        {liveEvolveRegs.length > 0 ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] uppercase text-gray-400">
                  <th className="py-3 px-3">Ref</th>
                  <th className="py-3 px-3">School</th>
                  <th className="py-3 px-3">Track</th>
                  <th className="py-3 px-3">Path &amp; Theme</th>
                  <th className="py-3 px-3">Coordinator</th>
                  <th className="py-3 px-3 text-right">Registrar Portal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {liveEvolveRegs.map((reg) => (
                  <tr key={reg.id}>
                    <td className="py-3 px-3 font-extrabold text-[#3b00b3]">
                      {reg.referenceId}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-bold">{reg.schoolName}</p>
                      <p className="text-xs text-gray-500">
                        {reg.schoolLocation}
                      </p>
                    </td>
                    <td className="py-3 px-3 uppercase text-xs font-bold">
                      {reg.track}
                    </td>
                    <td className="py-3 px-3 text-xs text-gray-600">
                      {reg.projectPath || "Online Test"}{" "}
                      {reg.projectTheme ? `· ${reg.projectTheme}` : ""}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <p className="font-bold">{reg.coordinatorName}</p>
                      <p className="text-gray-500">{reg.phone}</p>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Link
                        href={`/evolve/projects?ref=${encodeURIComponent(
                          reg.referenceId
                        )}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#3b00b3]/25 bg-[#faf6ff] px-3 py-1.5 text-xs font-extrabold text-[#3b00b3] hover:bg-[#3b00b3] hover:text-white transition-colors"
                      >
                        <span>Phase 2 Videos ↗</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl bg-[#faf9ff] p-6 text-center">
            <p className="text-sm font-extrabold text-[#0d002b]">
              No live school registrations submitted yet
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Schools registering on <code>/evolve#register</code> will stream
              here automatically.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
