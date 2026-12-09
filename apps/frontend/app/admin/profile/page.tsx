'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '../../lib/auth-context';
import { CheckCircle2, KeyRound } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://api.atbltd.health/api';

export default function ProfilePage() {
  const { token, user } = useAuth();
  const [mobileNumber, setMobileNumber] = useState('');
  const [secondaryMobileNumber, setSecondaryMobileNumber] = useState('');
  const [primaryMobileActive, setPrimaryMobileActive] = useState(true);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
    }
    if (!token) return;
    fetch(`${API_BASE}/auth/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          if (data.fullName) setFullName(data.fullName);
          if (data.mobileNumber) setMobileNumber(data.mobileNumber);
          if (data.secondaryMobileNumber) setSecondaryMobileNumber(data.secondaryMobileNumber);
          if (typeof data.primaryMobileActive === 'boolean') {
            setPrimaryMobileActive(data.primaryMobileActive);
          }
          if (data.email) setEmail(data.email);
        }
      })
      .catch(() => {});
  }, [user, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsSaving(true);

    try {
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mobileNumber,
          secondaryMobileNumber: secondaryMobileNumber.trim() || null,
          primaryMobileActive,
          email: email || undefined,
          fullName,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Update failed');

      setSuccess('Profile updated successfully');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters long');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match');
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Password change failed');

      setPwSuccess('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setPwError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-brand-blue">Profile Settings</h1>

      {success && (
        <div className="p-3.5 rounded-md bg-green-50 border border-green-200 text-green-700 text-sm flex items-center gap-2">
          <CheckCircle2 size={15} /> {success}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-gray-200 rounded-md p-6 space-y-4"
      >
        <div>
          <label className="block text-gray-600 text-xs font-semibold mb-1.5">Full Name</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3 py-2.5 rounded-md border border-gray-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-gray-600 text-xs font-semibold mb-1.5">
            Primary Mobile Number *
          </label>
          <input
            required
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full px-3 py-2.5 rounded-md border border-gray-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-gray-600 text-xs font-semibold mb-1.5">
            Second Mobile Number (Optional)
          </label>
          <input
            value={secondaryMobileNumber}
            onChange={(e) => setSecondaryMobileNumber(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full px-3 py-2.5 rounded-md border border-gray-300 text-sm"
          />
        </div>
        <div className="flex items-center justify-between p-3 rounded-md bg-gray-50 border border-gray-200">
          <div>
            <p className="text-xs font-semibold text-gray-800">Primary Mobile Status</p>
            <p className="text-[11px] text-gray-500">
              {primaryMobileActive
                ? 'Primary mobile is active for login & OTP.'
                : 'Primary mobile is deactivated; secondary mobile is active.'}
            </p>
          </div>
          <button
            type="button"
            disabled={!secondaryMobileNumber.trim() && primaryMobileActive}
            onClick={() => setPrimaryMobileActive(!primaryMobileActive)}
            className={`px-3 py-1.5 rounded text-xs font-medium transition-colors disabled:opacity-40 ${
              primaryMobileActive
                ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                : 'bg-green-50 text-green-700 border border-green-200 hover:bg-green-100'
            }`}
          >
            {primaryMobileActive ? 'Deactivate Primary' : 'Activate Primary'}
          </button>
        </div>
        <div>
          <label className="block text-gray-600 text-xs font-semibold mb-1.5">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2.5 rounded-md border border-gray-300 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={isSaving}
          className="px-5 py-2.5 rounded-md bg-brand-red text-white text-sm font-medium disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Update Profile'}
        </button>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handlePasswordChange}
        className="bg-white border border-gray-200 rounded-md p-6 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
          <KeyRound size={18} className="text-brand-blue" />
          <h2 className="text-lg font-semibold text-brand-blue">Change Password</h2>
        </div>

        {pwSuccess && (
          <div className="p-3 rounded-md bg-green-50 border border-green-200 text-green-700 text-sm flex items-center gap-2">
            <CheckCircle2 size={15} /> {pwSuccess}
          </div>
        )}
        {pwError && (
          <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
            {pwError}
          </div>
        )}

        <div>
          <label className="block text-gray-600 text-xs font-semibold mb-1.5">
            Current Password *
          </label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2.5 rounded-md border border-gray-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-gray-600 text-xs font-semibold mb-1.5">
            New Password *
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2.5 rounded-md border border-gray-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-gray-600 text-xs font-semibold mb-1.5">
            Confirm New Password *
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-3 py-2.5 rounded-md border border-gray-300 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={isChangingPassword}
          className="px-5 py-2.5 rounded-md bg-brand-blue text-white text-sm font-medium disabled:opacity-50"
        >
          {isChangingPassword ? 'Updating...' : 'Change Password'}
        </button>
      </form>
    </div>
  );
}
