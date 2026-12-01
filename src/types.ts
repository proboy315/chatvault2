export interface Photo {
  uri: string;
}

export interface Video {
  uri: string;
}

export interface AudioFile {
  uri: string;
}

export interface Reaction {
  reaction: string;
  actor: string;
}

export interface Share {
  link?: string;
  share_text?: string;
}

export interface Message {
  sender_name: string;
  timestamp_ms: number;
  content?: string;
  photos?: Photo[];
  videos?: Video[];
  audio_files?: AudioFile[];
  sticker?: { uri: string };
  share?: Share;
  reactions?: Reaction[];
  is_unsent?: boolean;
  call_duration?: number;
}

export interface AppSettings {
  theme: string;
  wallpaper: "hearts" | "sparkles" | "clean";
  fontSize: "small" | "normal" | "large";
  currentUser: string;
  passcode: string;
  enableBgVideo?: boolean;
  hideButtons?: boolean;
}

export interface Story {
  uri: string;
  timestamp_ms?: number;
  title?: string;
}
