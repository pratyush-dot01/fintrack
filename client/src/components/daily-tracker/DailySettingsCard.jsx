import { useState, useEffect, useCallback } from 'react'
import {
  Bell,
  BellOff,
  Globe,
  Save,
  Send,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react'
import { updateDailySettings } from '../../api/dailyTracker'
import {
  getNotificationStatus,
  sendTestNotification,
} from '../../api/notifications'
import {
  isPushSupported,
  getExistingPushSubscription,
  subscribeBrowserToPush,
  unsubscribeBrowserFromPush,
} from '../../utils/pushNotifications'

export default function DailySettingsCard({ settings, onSaved, onError, onSuccess }) {
  const [form, setForm] = useState({
    monthlyTarget: settings?.monthlyTarget ?? 0,
    reminderEnabled: settings?.reminderEnabled ?? false,
    reminderTime: settings?.reminderTime ?? '21:00',
    timezone: settings?.timezone ?? 'UTC',
  })
  const [saving, setSaving] = useState(false)

  // Web Push state
  const pushSupported = isPushSupported()
  const [permission, setPermission] = useState(() =>
    pushSupported ? Notification.permission : 'unsupported'
  )
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [deviceCount, setDeviceCount] = useState(0)
  const [serverConfigured, setServerConfigured] = useState(true)
  const [pushBusy, setPushBusy] = useState(false)

  const refreshPushState = useCallback(async () => {
    if (!pushSupported) {
      setPermission('unsupported')
      setIsSubscribed(false)
      return
    }
    setPermission(Notification.permission)
    try {
      const [sub, statusRes] = await Promise.all([
        getExistingPushSubscription(),
        getNotificationStatus(),
      ])
      setIsSubscribed(Boolean(sub))
      setDeviceCount(statusRes.data.subscriptionCount || 0)
      setServerConfigured(statusRes.data.configured !== false)
    } catch {
      // Non-fatal: keep current UI state
    }
  }, [pushSupported])

  useEffect(() => {
    if (settings) {
      setForm({
        monthlyTarget: settings.monthlyTarget ?? 0,
        reminderEnabled: Boolean(settings.reminderEnabled),
        reminderTime: settings.reminderTime || '21:00',
        timezone: settings.timezone || 'UTC',
      })
    }
  }, [settings])

  useEffect(() => {
    refreshPushState()
  }, [refreshPushState])

  const detectBrowserTimezone = () => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (tz) setForm((f) => ({ ...f, timezone: tz }))
  }

  const handleEnablePush = async () => {
    setPushBusy(true)
    try {
      await subscribeBrowserToPush()
      if (!form.reminderEnabled) {
        await updateDailySettings({
          reminderEnabled: true,
          reminderTime: form.reminderTime,
          timezone: form.timezone,
        })
        setForm((f) => ({ ...f, reminderEnabled: true }))
      }
      await refreshPushState()
      onSuccess?.('Browser push notifications enabled for this device.')
      onSaved?.()
    } catch (err) {
      setPermission(pushSupported ? Notification.permission : 'unsupported')
      onError?.(err.response?.data?.message || err.message || 'Failed to enable push notifications.')
    } finally {
      setPushBusy(false)
    }
  }

  const handleDisablePush = async () => {
    setPushBusy(true)
    try {
      await unsubscribeBrowserFromPush()
      await refreshPushState()
      onSuccess?.('Unsubscribed this device from push notifications.')
    } catch (err) {
      onError?.(err.response?.data?.message || 'Failed to unsubscribe device.')
    } finally {
      setPushBusy(false)
    }
  }

  const handleSendTest = async () => {
    setPushBusy(true)
    try {
      const res = await sendTestNotification()
      onSuccess?.(`Test notification sent to ${res.data.sent} device(s).`)
    } catch (err) {
      onError?.(err.response?.data?.message || 'Failed to send test notification.')
    } finally {
      setPushBusy(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const numericTarget = Number(form.monthlyTarget)
    if (Number.isNaN(numericTarget) || numericTarget < 0) {
      onError?.('Monthly spending target must be a non-negative number.')
      return
    }

    setSaving(true)
    try {
      await updateDailySettings({
        monthlyTarget: numericTarget,
        reminderEnabled: form.reminderEnabled,
        reminderTime: form.reminderTime,
        timezone: form.timezone,
      })
      onSaved?.()
    } catch (err) {
      onError?.(err.response?.data?.message || 'Failed to save settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-gray-900">Target &amp; Reminder Settings</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Configure your monthly spending target and nightly Web Push reminders
          </p>
        </div>
        <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
          <Bell className="w-4 h-4" />
        </div>
      </div>

      {/* Browser Push Status & Controls */}
      <div className="bg-gray-50 rounded-xl p-4 space-y-3 border border-gray-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {!pushSupported ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-200 text-gray-600">
                Unsupported Browser
              </span>
            ) : permission === 'denied' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-600">
                <ShieldAlert className="w-3.5 h-3.5" /> Permission Denied
              </span>
            ) : isSubscribed ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" /> Subscribed on this device
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                Not Subscribed
              </span>
            )}
          </div>
          <span className="text-xs text-gray-400">
            {deviceCount} active device{deviceCount === 1 ? '' : 's'}
          </span>
        </div>

        {!pushSupported ? (
          <p className="text-xs text-gray-500">
            This browser does not support Service Workers or the Push API.
          </p>
        ) : !serverConfigured ? (
          <p className="text-xs text-amber-700">
            Push notifications are not configured on the server (missing VAPID keys).
          </p>
        ) : permission === 'denied' ? (
          <p className="text-xs text-rose-600">
            Notifications are blocked for this site. Please allow notifications in your browser&apos;s site settings and reload.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {!isSubscribed ? (
              <button
                type="button"
                onClick={handleEnablePush}
                disabled={pushBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
              >
                <Bell className="w-3.5 h-3.5" />
                {pushBusy ? 'Enabling…' : 'Enable Push Notifications'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSendTest}
                  disabled={pushBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold disabled:opacity-60 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Test Notification
                </button>
                <button
                  type="button"
                  onClick={handleDisablePush}
                  disabled={pushBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-600 hover:bg-gray-100 text-xs font-semibold disabled:opacity-60 transition-colors"
                >
                  <BellOff className="w-3.5 h-3.5" />
                  Unsubscribe Device
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Monthly Spending Target (₹)
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={form.monthlyTarget}
            onChange={(e) => setForm((f) => ({ ...f, monthlyTarget: e.target.value }))}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            placeholder="e.g. 15000"
          />
        </div>

        <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
          <div>
            <p className="text-sm font-medium text-gray-800">Nightly Check-In Reminder</p>
            <p className="text-xs text-gray-400">
              Sends one reminder at your local time if you haven&apos;t checked in yet
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={form.reminderEnabled}
              onChange={(e) => setForm((f) => ({ ...f, reminderEnabled: e.target.checked }))}
              className="sr-only peer"
            />
            <div className="w-10 h-6 bg-gray-200 rounded-full peer peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-4" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Preferred Reminder Time
            </label>
            <input
              type="time"
              value={form.reminderTime}
              onChange={(e) => setForm((f) => ({ ...f, reminderTime: e.target.value }))}
              disabled={!form.reminderEnabled}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:bg-gray-50 disabled:text-gray-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700">Timezone</label>
              <button
                type="button"
                onClick={detectBrowserTimezone}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Use browser
              </button>
            </div>
            <div className="relative">
              <Globe className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={form.timezone}
                onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
                placeholder="e.g. Asia/Kolkata"
                className="w-full border border-gray-200 rounded-xl pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving Preferences…' : 'Save Settings'}
        </button>
      </form>
    </div>
  )
}
