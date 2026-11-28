import { NextResponse } from "next/server";
import { query, testDbConnection } from "@/lib/db";
import { DEFAULT_BRANDS } from "@/data/storeData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const noCacheHeaders = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
};

const fallback = () =>
  DEFAULT_BRANDS.map((b) => ({ ...b, product_count: 0, show_in_nav: "Yes", status: "Active" }));

export async function GET() {
  const dbStatus = await testDbConnection();
  if (!dbStatus.connected) {
    return NextResponse.json(
      { dbConnected: false, brands: fallback(), source: "fallback" },
      { headers: noCacheHeaders }
    );
  }

  try {
    const res = await query(`
      SELECT
        b.id, b.name, b.title, b.description, b.image, b.banner_image,
        b.sort_order, b.show_in_nav, b.status,
        COUNT(p.id) FILTER (WHERE p.is_hidden IS NOT TRUE)::int AS product_count
      FROM brands b
      LEFT JOIN products p ON p.brand = b.id
      WHERE b.status = 'Active' OR b.status IS NULL
      GROUP BY b.id
      ORDER BY b.sort_order ASC, b.name ASC;
    `);
    return NextResponse.json(
      { dbConnected: true, brands: res.rows, source: "postgres" },
      { headers: noCacheHeaders }
    );
  } catch (err) {
    console.error("Public brands API error:", err);
    return NextResponse.json(
      { dbConnected: false, brands: fallback(), error: err.message },
      { headers: noCacheHeaders }
    );
  }
}
