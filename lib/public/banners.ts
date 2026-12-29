import { getBanners } from "@/services/banner.service";

/**
 * Public-safe Hero/Banner DTO.
 */
export type PublicHeroBanner = {
  id: number;
  name: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  ctaUrl: string | null;
};

/**
 * Returns the highest-priority active banner for the selected city.
 *
 * When cityId is null, banners from all cities are eligible.
 * Sorting order is ascending, with the newest ID first for ties.
 */
export async function getHeroBanner(
  cityId: number | null
): Promise<PublicHeroBanner | null> {
  const banners = await getBanners();

  const active = banners
    .filter(
      (banner) =>
        banner.status === "active" &&
        (cityId === null || banner.city_id === cityId)
    )
    .sort(
      (a, b) =>
        a.sorting_order - b.sorting_order || b.id - a.id
    );

  const banner = active[0];

  if (!banner) {
    return null;
  }

  return {
    id: banner.id,
    name: banner.banner_name,
    imageUrl: banner.banner_image,
    mobileImageUrl: banner.mobile_banner_image,
    ctaUrl: banner.banner_url,
  };
}