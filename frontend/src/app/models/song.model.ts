import { UserRole } from './user.model';

export interface SongAuthor {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  roles?: UserRole[];
  photo?: string;
}

export interface SongListItem {
  id: string;
  title: string;
  audio: string | null;
  hasAudio: boolean;
  addedBy: SongAuthor | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SongDetail extends SongListItem {
  lyrics: string;
}

export interface SongListResponse {
  songs: SongListItem[];
}

export interface SongDetailResponse {
  song: SongDetail;
}

export interface SongActionResponse {
  message: string;
  song: SongDetail;
}

export const SONG_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.webm', '.flac'];
