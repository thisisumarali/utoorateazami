"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

// Row of brand logos under the home banners. Brands, logos and order come from
// Admin → Brands; each logo opens the shop filtered to that brand.
export default function BrandStrip() {
  const [brands, setBrands] = useState(null);

  useEffect(() => {
    let isMounted = true;
    fetch("/api/brands", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted || !data?.dbConnected) return;
        setBrands((data.brands || []).filter((b) => (b.product_count ?? 0) > 0));
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  if (!brands || brands.length === 0) return null;

  return (
    <section aria-label="Shop by brand" className="border-b border-stone-100 bg-white">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8">
        <ul className="flex gap-3 sm:gap-6 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-1 sm:flex-wrap sm:justify-center sm:overflow-visible">
          {brands.map((brand) => (
            <li key={brand.id} className="snap-start shrink-0">
              <Link
                href={`/shop?brand=${encodeURIComponent(brand.id)}`}
                className="group flex flex-col items-center gap-2 w-24 sm:w-32 lg:w-28 rounded-lg p-2 transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC8242]"
              >
                <div className="relative w-20 h-14 sm:w-28 sm:h-20 flex items-center justify-center">
                  {brand.image ? (
                    <Image
                      src={brand.image}
                      alt=""
                      fill
                      sizes="(min-width: 640px) 112px, 80px"
                      className="object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <span className="font-serif-luxury text-sm sm:text-base font-semibold tracking-wider uppercase text-stone-800 text-center leading-tight">
                      {brand.name}
                    </span>
                  )}
                </div>
                <span className="text-[11px] sm:text-xs text-stone-600 group-hover:text-[#BC8242] text-center leading-tight transition-colors">
                  {brand.name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
