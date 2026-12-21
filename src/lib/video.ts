export type VideoProvider = "youtube" | "drive" | "vimeo" | "direct";

export interface ParsedVideo {
  provider: VideoProvider;
  providerLabel: string;
  embedUrl: string;
  thumbnailUrl: string;
  isIframe: boolean;
}

export function parseVideoUrl(rawUrl: string, customThumbnail?: string): ParsedVideo {
  const url = (rawUrl || "").trim();
  const custom = (customThumbnail || "").trim();

  // YouTube (watch, youtu.be, shorts, embed)
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i
  );
  if (ytMatch) {
    const id = ytMatch[1];
    return {
      provider: "youtube",
      providerLabel: "YouTube",
      embedUrl: "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0",
      thumbnailUrl: custom || "https://img.youtube.com/vi/" + id + "/hqdefault.jpg",
      isIframe: true,
    };
  }

  // Google Drive (/file/d/<id>, open?id=<id>, uc?id=<id>)
  const driveMatch = url.match(
    /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([A-Za-z0-9_-]{10,})/i
  );
  if (driveMatch) {
    const id = driveMatch[1];
    return {
      provider: "drive",
      providerLabel: "Google Drive",
      embedUrl: "https://drive.google.com/file/d/" + id + "/preview",
      thumbnailUrl: custom || "https://drive.google.com/thumbnail?id=" + id + "&sz=w800",
      isIframe: true,
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch) {
    const id = vimeoMatch[1];
    return {
      provider: "vimeo",
      providerLabel: "Vimeo",
      embedUrl: "https://player.vimeo.com/video/" + id + "?autoplay=1",
      thumbnailUrl: custom,
      isIframe: true,
    };
  }

  // Direct MP4 / WebM / MOV
  return {
    provider: "direct",
    providerLabel: "Vidéo",
    embedUrl: url,
    thumbnailUrl: custom,
    isIframe: false,
  };
}
