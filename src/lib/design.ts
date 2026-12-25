export type Design = "b" | "c";
export const DESIGN: Design = process.env.NEXT_PUBLIC_DESIGN === "b" ? "b" : "c";
