import type { UploadableFile } from '@/types/api';

export interface ChatDoctor {
  doctorId: string;
  name: string;
  details: string | null;
  lastVisit: string | null;
  lastMessage: string | null;
  lastMessageMine?: boolean;
  lastMessageAt: string | null;
  unread: number;
}

export interface ChatReplyTo {
  id: string;
  sender: 'patient' | 'doctor';
  body: string | null;
  file: { name: string; type: string } | null;
  deleted?: boolean;
}

export interface ChatMeeting {
  id: string;
  startsAt: string;
  endsAt: string;
  status: 'scheduled' | 'cancelled';
  joinOpensAt: string;
  joinClosesAt: string;
}

export interface MeetingLink {
  url: string;
  startsAt: string;
  endsAt: string;
  joinClosesAt: string;
}

export interface MeetingTimeInput {
  startsAt: string;
  durationMinutes: number;
}

export interface ChatMessage {
  id: string;
  sender: 'patient' | 'doctor';
  body: string | null;
  file: { name: string; type: string; size: number; durationMs?: number | null } | null;
  replyTo?: ChatReplyTo | null;
  planId?: string | null;
  kind?: 'record_upload' | 'meeting' | null;
  meeting?: ChatMeeting | null;
  deleted?: boolean;
  fromAdmin?: boolean;
  createdAt: string;
}

export interface ChatPage {
  items: ChatMessage[];
  hasMore: boolean;
}

export interface SendChatMessageInput {
  doctorId: string;
  body: string;
  file: UploadableFile | null;
  replyToId?: string | null;
  durationMs?: number | null;
}

export interface PushTokenInput {
  token: string;
  platform: string;
}

export interface ChatRealtime {
  url: string;
  key: string;
  topic: string;
}
