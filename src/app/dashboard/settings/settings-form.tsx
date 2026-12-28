"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { Field, inputClass } from "@/components/form/fields";
import { PasswordInput } from "@/components/form/password-input";
import { updateOwnProfile, changeOwnPassword, changeOwnUsername } from "./actions";
import { RANKS, resolveRank } from "@/lib/grading";
import { type MembershipCategory } from "@/lib/validation/academic";
import { Select } from "@/components/portal/select";
import { Button } from "@/components/portal/button";

export function SettingsForm({
  email,
  isCoach,
  fullName: initialFullName,
  initialDepartment,
  initialFaculty,
  initialLevelYear,
  initialUsername,
  hasPendingRequest,
  initialPhone,
  initialAddress,
  initialBeltGrade,
  initialMembershipCategory,
  initialMatricOrStaffNo,
  initialGraduationYear,
  initialInstitution,
  initialOccupation,
}: {
  email: string;
  isCoach: boolean;
  fullName: string;
  initialDepartment: string;
  initialFaculty: string;
  initialLevelYear: string;
  initialUsername: string;
  hasPendingRequest: boolean;
  initialPhone: string;
  initialAddress: string;
  initialBeltGrade: string;
  initialMembershipCategory: MembershipCategory;
  initialMatricOrStaffNo: string;
  initialGraduationYear: string;
  initialInstitution: string;
  initialOccupation: string;
}) {
  const router = useRouter();
  const fullName = initialFullName;
  const [department, setDepartment] = useState(initialDepartment);
  const [faculty, setFaculty] = useState(initialFaculty);
  const [membershipCategory, setMembershipCategory] = useState<MembershipCategory>(initialMembershipCategory);
  const [matricOrStaffNo, setMatricOrStaffNo] = useState(initialMatricOrStaffNo);
  const [graduationYear, setGraduationYear] = useState(initialGraduationYear);
  const [institution, setInstitution] = useState(initialInstitution);
  const [occupation, setOccupation] = useState(initialOccupation);
  const [changeReason, setChangeReason] = useState("");
  const [academicConfirmed, setAcademicConfirmed] = useState(false);
  const [levelYear, setLevelYear] = useState(initialLevelYear);
  const academicChanged = department !== initialDepartment || faculty !== initialFaculty || membershipCategory !== initialMembershipCategory || matricOrStaffNo !== initialMatricOrStaffNo || graduationYear !== initialGraduationYear || institution !== initialInstitution || occupation !== initialOccupation || levelYear !== initialLevelYear;
  const [usernameDraft, setUsernameDraft] = useState<string | null>(null);
  const username = usernameDraft ?? initialUsername;
  const [usernameSaving, setUsernameSaving] = useState(false);
  const [usernameSaved, setUsernameSaved] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [phone, setPhone] = useState(initialPhone);
  const [address, setAddress] = useState(initialAddress);
  const [beltGrade, setBeltGrade] = useState(initialBeltGrade);
  const resolvedBelt = resolveRank(beltGrade).rank;
  // The specific geup being worn, so 7th can be told from 8th within a yellow belt.
  const pickedBelt = beltGrade && !resolveRank(beltGrade).inferred && resolvedBelt.belt !== "Black Belt" ? `${resolvedBelt.belt} ${resolvedBelt.grade}` : "";
  const coachBeltValue = resolvedBelt.belt === "Black Belt" ? `${resolvedBelt.belt} ${resolvedBelt.grade}` : "";
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function onSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileError(null);
    setProfileSaved(false);

    try {
      const result = await updateOwnProfile({ levelYear, phone, address, beltGrade, department, faculty, membershipCategory, matricOrStaffNo, graduationYear, institution, occupation }, academicChanged ? { confirmed: academicConfirmed, reason: changeReason } : undefined);
      if (result.ok) { setProfileSaved(true); router.refresh(); }
      else setProfileError(result.error);
    } catch { setProfileError("Could not save your profile. Please try again."); }
    finally { setProfileSaving(false); }
  }

  async function onChangeUsername(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUsernameSaving(true);
    setUsernameError(null);
    setUsernameSaved(false);

    try {
      const nextUsername = username.trim().toLowerCase();
      const result = await changeOwnUsername(nextUsername);
      if (result.ok) {
        setUsernameDraft(null);
        setUsernameSaved(true);
        router.refresh();
      } else {
        setUsernameError(result.error);
      }
    } catch {
      setUsernameError("Could not change your username. Please try again.");
    } finally {
      setUsernameSaving(false);
    }
  }

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setPasswordSaving(true);
    const result = await changeOwnPassword(currentPassword, newPassword);
    setPasswordSaving(false);

    if (result.ok) {
      setPasswordSaved(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await signOut({ callbackUrl: "/login" });
    } else {
      setPasswordError(result.error);
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={onChangeUsername} className="ui-card space-y-4 p-4 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight text-brand-black">Change Username</h2>
        <Field label="Username" error={usernameError ?? undefined}>
          <input
            value={username}
            onChange={(event) => {
              setUsernameDraft(event.target.value);
              setUsernameSaved(false);
              setUsernameError(null);
            }}
            disabled={usernameSaving}
            required
            maxLength={30}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="e.g. jane_athlete"
            className={inputClass}
          />
        </Field>
        <p className="text-xs text-zinc-500">Use 3–30 letters, numbers, or underscores.</p>
        {usernameSaved && <p role="status" className="text-sm text-green-700">Username change submitted for approval.</p>}
        <Button busy={usernameSaving}
          type="submit"
          disabled={usernameSaving || hasPendingRequest || username.trim().toLowerCase() === initialUsername}
          className="ui-btn-primary px-6 py-2.5 text-sm"
        >
          {usernameSaving ? "Submitting…" : hasPendingRequest ? "Awaiting approval" : "Request username change"}
        </Button>
      </form>

      <form onSubmit={onSaveProfile} className="ui-card space-y-4 p-4 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight text-brand-black">Profile</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full Name">
            <input value={fullName} readOnly aria-readonly="true" className={inputClass} />
          </Field>
          <Field label="Sign-in email">
            <input value={email} disabled className={`${inputClass} bg-zinc-50 text-zinc-500`} />
          </Field>
        </div>
        <p className="text-xs text-zinc-500">
          Profile changes take effect after approval from the Coach, General Secretary, President, and Admin.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Membership category"><Select value={membershipCategory} onChange={e=>{setMembershipCategory(e.target.value as MembershipCategory);setAcademicConfirmed(false);}} className={inputClass}><option value="undergraduate">Student — Undergraduate</option><option value="postgraduate">Student — Postgraduate</option><option value="alumni">Alumni</option><option value="non_student">Non-student</option><option value="staff">Staff</option></Select></Field>
          <Field label="Matriculation / Former matric / Staff number"><input value={matricOrStaffNo} onChange={e=>setMatricOrStaffNo(e.target.value)} maxLength={100} className={inputClass}/></Field>
          <Field label="Department / Course / Unit"><input value={department} onChange={e=>setDepartment(e.target.value)} maxLength={150} className={inputClass} /></Field>
          <Field label="Faculty"><input value={faculty} onChange={e=>setFaculty(e.target.value)} maxLength={150} className={inputClass} /></Field>
          <Field label="Level / Year"><input value={levelYear} onChange={(e) => setLevelYear(e.target.value)} maxLength={20} className={inputClass} /></Field>
          {membershipCategory==="alumni"&&<Field label="Graduation year"><input inputMode="numeric" value={graduationYear} onChange={e=>setGraduationYear(e.target.value)} maxLength={4} placeholder="e.g. 2026" className={inputClass}/></Field>}
          <Field label="Institution / Organisation"><input value={institution} onChange={e=>setInstitution(e.target.value)} maxLength={200} className={inputClass}/></Field>
          {(membershipCategory==="non_student"||membershipCategory==="alumni")&&<Field label="Occupation / Current activity"><input value={occupation} onChange={e=>setOccupation(e.target.value)} maxLength={150} className={inputClass}/></Field>}
        </div>
        {academicChanged&&<div className="space-y-3 rounded-lg border border-blue-100 bg-blue-50 p-4"><p className="text-sm">Provide the details relevant to your new category: students need matriculation number/course/faculty/level; alumni need former matriculation number/course/faculty/graduation year; staff need staff number/unit/institution; non-students need occupation or current activity.</p><Field label="Reason for the membership / academic change"><textarea value={changeReason} onChange={e=>setChangeReason(e.target.value)} minLength={10} maxLength={2000} required className={inputClass}/></Field><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={academicConfirmed} onChange={e=>setAcademicConfirmed(e.target.checked)} required className="mt-1"/><span>I confirm these details are accurate and understand that one authorized reviewer must approve them before they take effect.</span></label></div>}
        <Field label="Belt / Grade">
          <Select
            aria-label="Belt / Grade"
            value={isCoach ? coachBeltValue : pickedBelt}
            onChange={(e) => setBeltGrade(e.target.value)}
            className={inputClass}
          >
            {isCoach ? <>
              <option value="" disabled>Select Black Belt Dan</option>
              {RANKS.filter((r) => r.belt === "Black Belt").map((r) => <option key={r.id} value={`${r.belt} ${r.grade}`}>{r.belt}, {r.grade}</option>)}
            </> : <>
              <option value="">Unranked</option>
              {beltGrade && !pickedBelt && <option value={beltGrade}>{beltGrade}</option>}
              {RANKS.filter((r) => r.belt !== "Black Belt").map((r) => <option key={r.id} value={`${r.belt} ${r.grade}`}>{r.belt}, {r.grade}</option>)}
            </>}
          </Select>
        </Field>

        <Field label="Phone Number">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Residential Address">
          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            rows={2}
            className={inputClass}
          />
        </Field>
        {profileError && <p role="alert" className="text-sm text-brand-red">{profileError}</p>}
        {profileSaved && <p role="status" className="text-sm text-green-600">Profile change request submitted. Your approved details stay in place until review.</p>}

        <Button busy={profileSaving}
          type="submit"
          disabled={profileSaving || hasPendingRequest}
          className="ui-btn-primary w-full sm:w-auto px-6 py-2.5 text-sm"
        >
          {profileSaving ? "Submitting..." : hasPendingRequest ? "Awaiting approval" : "Request Profile Changes"}
        </Button>
      </form>

      <form
        onSubmit={onChangePassword}
        className="ui-card space-y-4 p-4 sm:p-6"
      >
        <h2 className="text-lg font-semibold tracking-tight text-brand-black">Change Password</h2>

        <Field label="Current Password">
          <PasswordInput
            value={currentPassword}
            onChange={setCurrentPassword}
            required
            autoComplete="current-password"
          />
        </Field>
        <Field label="New Password">
          <PasswordInput
            value={newPassword}
            onChange={setNewPassword}
            required
            minLength={8}
            autoComplete="new-password"
          />
        </Field>
        <Field label="Confirm New Password">
          <PasswordInput
            value={confirmPassword}
            onChange={setConfirmPassword}
            required
            minLength={8}
            autoComplete="new-password"
          />
        </Field>

        {passwordError && <p className="text-sm text-brand-red">{passwordError}</p>}
        {passwordSaved && <p className="text-sm text-green-600">Password updated.</p>}

        <Button
          type="submit"
          busy={passwordSaving}
          className="w-full sm:w-auto bg-brand-black px-6 py-2.5 text-sm text-white hover:bg-black"
        >
          {passwordSaving ? "Updating..." : "Update Password"}
        </Button>
      </form>
    </div>
  );
}
