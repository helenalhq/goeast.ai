import type { Metadata } from "next";

const origin = "https://www.goeast.ai";
export const TRAVEL_SOCIAL_IMAGE = origin + "/travel-share";
export const TRAVEL_SOCIAL_ALT = "GoEast · Plan your China trip";

export function travelSocial(path: string, title: string, description: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      url: origin + path, type: "website", siteName: "GoEast.ai", title, description,
      images: [{ url: TRAVEL_SOCIAL_IMAGE, width: 1200, height: 630, alt: TRAVEL_SOCIAL_ALT }],
    },
    twitter: { card: "summary_large_image", title, description, images: [TRAVEL_SOCIAL_IMAGE] },
  };
}
