import { NextResponse } from "next/server";
import { query, testDbConnection } from "@/lib/db";
import { DEFAULT_BRANDS } from "@/data/storeData";

export const dynamic = "force-dynamic";

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export async function GET() {
  const dbStatus = await testDbConnection();
  if (!dbStatus.connected) {
    return NextResponse.json({ dbConnected: false, brands: DEFAULT_BRANDS, hint: dbStatus.hint });
  }

  try {
    const res = await query(`
      SELECT b.*,
        (SELECT COUNT(*)::int FROM products p WHERE p.brand = b.id) AS product_count
      FROM brands b
      ORDER BY b.sort_order ASC, b.name ASC;
    `);
    return NextResponse.json({ dbConnected: true, brands: res.rows });
  } catch (err) {
    console.error("Brands fetch error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, slug, description, image, banner_image, sort_order, show_in_nav, status } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Brand name is required" }, { status: 400 });
    }

    const cleanName = name.trim();
    const id = slugify(slug?.trim() || cleanName) || `brand-${Date.now()}`;
    const brandDesc = description?.trim() || cleanName;

    const res = await query(
      `INSERT INTO brands (
        id, name, slug, title, description, image, banner_image,
        sort_order, show_in_nav, status, created_at, updated_at
      ) VALUES ($1, $2, $1, $3, $3, $4, $5, $6, $7, $8, NOW(), NOW())
      RETURNING *;`,
      [
        id,
        cleanName,
        brandDesc,
        image?.trim() || "/images/coming-soon-perfume.jpg",
        banner_image?.trim() || null,
        parseInt(sort_order, 10) || 1,
        show_in_nav === "No" ? "No" : "Yes",
        status === "Inactive" ? "Inactive" : "Active",
      ]
    );

    await query(
      `INSERT INTO utoor_activity_logs (action, details, admin_email) VALUES ($1, $2, $3);`,
      ["BRAND_CREATED", `Created brand "${cleanName}" (${id})`, "salman@utoorate.com"]
    ).catch(() => {});

    return NextResponse.json({ success: true, brand: res.rows[0] });
  } catch (err) {
    console.error("Create brand error:", err);
    if (err.code === "23505") {
      return NextResponse.json({ error: "A brand with this slug already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
