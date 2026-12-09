"use client";

import { useEffect, useState } from "react";
import { useAuth } from "../../lib/auth-context";
import { membershipApi } from "../../lib/api";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Shield,
  Calendar,
  Loader2,
} from "lucide-react";

export default function ProfilePage() {
  const { token } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mobileNumber, setMobileNumber] = useState('');
  const [secondaryMobileNumber, setSecondaryMobileNumber] = useState('');
  const [primaryMobileActive, setPrimaryMobileActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://api.atbltd.health/api';

  useEffect(() => {
    let cancelled = false;
    if (token) {
      membershipApi
        .getDashboard(token)
        .then((data: any) => {
          if (!cancelled) {
            setProfile(data.profile);
            setMobileNumber(data.profile?.mobileNumber || '');
            setSecondaryMobileNumber(data.profile?.secondaryMobileNumber || '');
            setPrimaryMobileActive(data.profile?.primaryMobileActive !== false);
          }
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    } else {
      setIsLoading(false);
    }
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleMobileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaveMsg('');
    setSaveErr('');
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
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Update failed');
      setSaveMsg('Mobile settings updated successfully');
    } catch (err: unknown) {
      setSaveErr(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={28} className="animate-spin text-neutral-400" />
      </div>
    );
  }

  const fields = [
    { icon: User, label: "Full Name", value: profile?.fullName },
    { icon: Phone, label: "Mobile Number", value: profile?.mobileNumber },
    { icon: Mail, label: "Email", value: profile?.email || "Not provided" },
    {
      icon: MapPin,
      label: "Address",
      value: profile?.permanentAddress || "Not provided",
    },
    {
      icon: Shield,
      label: "KYC Status",
      value: profile?.isKycVerified ? "Verified" : "Pending",
    },
    {
      icon: Calendar,
      label: "Member Since",
      value: profile?.createdAt
        ? new Date(profile.createdAt).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })
        : "—",
    },
  ];

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold text-white">My Profile</h1>
        <p className="text-neutral-400 text-sm mt-0.5">
          Manage your personal information
        </p>
      </div>
      <div className="bg-[#0c1425] border border-white/[0.06] rounded-xl divide-y divide-white/[0.04]">
        {fields.map((field) => (
          <div key={field.label} className="flex items-center gap-4 px-6 py-4">
            <field.icon size={18} className="text-neutral-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-neutral-400 text-xs font-medium uppercase tracking-wider">
                {field.label}
              </p>
              <p className="text-white text-sm mt-0.5 truncate">
                {field.value}
              </p>
            </div>
          </div>
        ))}
      </div>
      <form
        onSubmit={handleMobileSave}
        className="bg-[#0c1425] border border-white/[0.06] rounded-xl p-6 space-y-4"
      >
        <h2 className="text-white text-sm font-semibold">Mobile Number Settings</h2>
        {saveMsg && <p className="text-xs text-green-400">{saveMsg}</p>}
        {saveErr && <p className="text-xs text-red-400">{saveErr}</p>}
        <div>
          <label className="block text-neutral-400 text-xs font-medium mb-1">
            Primary Mobile Number
          </label>
          <input
            required
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white text-sm"
          />
        </div>
        <div>
          <label className="block text-neutral-400 text-xs font-medium mb-1">
            Second Mobile Number (Optional)
          </label>
          <input
            value={secondaryMobileNumber}
            onChange={(e) => setSecondaryMobileNumber(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white text-sm"
          />
        </div>
        <div className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10">
          <div>
            <p className="text-xs font-medium text-white">Primary Mobile Status</p>
            <p className="text-[11px] text-neutral-400">
              {primaryMobileActive
                ? 'Primary mobile is active'
                : 'Primary mobile is deactivated; secondary is active'}
            </p>
          </div>
          <button
            type="button"
            disabled={!secondaryMobileNumber.trim() && primaryMobileActive}
            onClick={() => setPrimaryMobileActive(!primaryMobileActive)}
            className="px-3 py-1.5 rounded text-xs font-medium bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
          >
            {primaryMobileActive ? 'Deactivate Primary' : 'Activate Primary'}
          </button>
        </div>
        <button
          type="submit"
          disabled={isSaving}
          className="px-4 py-2 rounded-lg bg-[#D32F2F] text-white text-sm font-medium disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save Mobile Settings'}
        </button>
      </form>

      <p className="text-neutral-600 text-xs text-center">
        To update other information, please contact STBL support at 01774-538889.
      </p>
    </div>
  );
}
