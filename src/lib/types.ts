export const STATUSES = ["idea", "production", "post", "scheduled", "released"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  idea: "Idea", production: "In production", post: "In post", scheduled: "Scheduled", released: "Released",
};
export type ReleaseType = "film" | "song";

/** "slow-static" and "night-bus" have their title printed on them; the others are blank. */
export const ART_IDS = ["vinyl", "reel", "cassette", "slow-static", "night-bus"] as const;
export type ArtId = (typeof ART_IDS)[number];
export type Cover = { kind: "art"; id: ArtId } | { kind: "image"; url: string } | { kind: "none" };

export type Release = {
  id: string;
  title: string;
  type: ReleaseType;
  kind: string;
  date: string | null; // YYYY-MM-DD
  status: Status;
  progress: number; // 0 to 100
  cover: Cover;
  playerUrl: string;
  credits: { role: string; name: string }[];
  links: { label: string; url: string }[];
  views: number | null;
  updatedAt: string;
  sample: boolean;
};

export type Patch = { status?: Status; progress?: number; views?: number };
