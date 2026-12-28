export type Language = 'en' | 'vi';

export type AppointmentCategory = 'meeting' | 'work' | 'personal' | 'health' | 'other';

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled';

export type ReminderChannel = 'push' | 'email' | 'both';

export type ReminderStatus = 'pending' | 'sent' | 'failed';

export type ReminderOffsetMinutes = 15 | 60 | 1440;

export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly';

export type RecurrenceEndType = 'never' | 'after_count' | 'on_date';

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  interval: number; // e.g., every 1 day/week/month
  end_type: RecurrenceEndType;
  count?: number; // used when end_type === 'after_count'
  end_date?: string; // ISO date string YYYY-MM-DD when end_type === 'on_date'
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  timezone: string;
  created_at: string;
  avatar_initials?: string;
}

export interface Reminder {
  id: string;
  appointment_id: string;
  offset_minutes: ReminderOffsetMinutes;
  remind_at: string; // ISO string
  channel: ReminderChannel;
  status: ReminderStatus;
}

export interface Appointment {
  id: string;
  user_id: string;
  series_id?: string;
  title: string;
  description: string;
  location: string;
  start_time: string; // ISO string
  end_time: string;   // ISO string
  category: AppointmentCategory;
  status: AppointmentStatus;
  recurrence: RecurrenceRule;
  reminders: Reminder[];
  created_at: string;
  updated_at: string;
  overlaps?: Appointment[];
  created_count?: number;
}

export interface NotificationSettings {
  id: string;
  user_id: string;
  morning_summary_time: string; // HH:mm, e.g. "07:00"
  morning_summary_enabled: boolean;
  push_enabled: boolean;
  email_enabled: boolean;
}

export interface RegisteredDevice {
  id: string;
  name: string;
  platform: 'web' | 'mobile';
  token_preview: string;
  registered_at: string;
}

export interface InAppNotification {
  id: string;
  title_en: string;
  title_vi: string;
  body_en: string;
  body_vi: string;
  type: 'morning_digest' | 'reminder' | 'system';
  created_at: string;
  read: boolean;
  appointment_id?: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token?: string;
  user: User;
}

export interface AppointmentFormPayload {
  title: string;
  description: string;
  location: string;
  start_time: string;
  end_time: string;
  category: AppointmentCategory;
  status: AppointmentStatus;
  recurrence: RecurrenceRule;
  reminder_offsets: ReminderOffsetMinutes[];
  reminder_channel: ReminderChannel;
}
