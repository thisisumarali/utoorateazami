import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { deleteCloudinaryImage } from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Brand images can point at product photos, so only delete ones uploaded to the brands folder
const isOwnBrandUpload = (url) =>
  typeof url === "string" && url.includes("res.cloudinary.com") && url.includes("/brands/");

export async function GET(request, { params }) {
  const { id } = await params;
  try {
    const res = await query(
      `SELECT b.*, (SELECT COUNT(*)::int FROM products p WHERE p.brand = b.id) AS product_count
       FROM brands b WHERE b.id = $1 LIMIT 1;`,
      [id]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Brand not found" }, { status: 404 });
    }
    return NextResponse.json({ brand: res.rows[0] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { name, slug, description, image, banner_image, sort_order, show_in_nav, status } = body;

    const check = await query("SELECT * FROM brands WHERE id = $1;", [id]);
    if (check.rows.length === 0) {
      return NextResponse.json({ error: "Brand not found" }, { status: 404 });
    }
    const current = check.rows[0];

    const cleanName = name !== undefined ? name.trim() : current.name;
    const newId = slug !== undefined ? slugify(slug) || id : id;
    const brandDesc = description !== undefined ? description.trim() : current.description;
    const brandImage = image !== undefined ? image.trim() : current.image;
    const brandBanner = banner_image !== undefined ? banner_image.trim() : current.banner_image;
    const brandSort = sort_order !== undefined ? parseInt(sort_order, 10) || 1 : current.sort_order;
    const brandNav = show_in_nav !== undefined ? show_in_nav : current.show_in_nav;
    const brandStatus = status !== undefined ? status : current.status;

    if (newId !== id) {
      const conflict = await query("SELECT id FROM brands WHERE id = $1;", [newId]);
      if (conflict.rows.length > 0) {
        return NextResponse.json(
          { error: `Slug "${newId}" is already in use by another brand.` },
          { status: 409 }
        );
      }
    }

    if (brandImage !== current.image && isOwnBrandUpload(current.image)) {
      deleteCloudinaryImage(current.image).catch(() => {});
    }
    if (brandBanner !== current.banner_image && isOwnBrandUpload(current.banner_image)) {
      deleteCloudinaryImage(current.banner_image).catch(() => {});
    }

    await query(
      `UPDATE brands
       SET id = $1, slug = $1, name = $2, title = $3, description = $3, image = $4,
           banner_image = $5, sort_order = $6, show_in_nav = $7, status = $8, updated_at = NOW()
       WHERE id = $9;`,
      [newId, cleanName, brandDesc, brandImage, brandBanner, brandSort, brandNav, brandStatus, id]
    );

    // Re-point products and keep the denormalised name in sync
    await query("UPDATE products SET brand = $1, brand_name = $2 WHERE brand = $3;", [newId, cleanName, id]);

    await query(
      `INSERT INTO utoor_activity_logs (action, details, admin_email) VALUES ($1, $2, $3);`,
      ["BRAND_UPDATED", `Updated brand "${cleanName}" (${newId})`, "salman@utoorate.com"]
    ).catch(() => {});

    const updated = await query("SELECT * FROM brands WHERE id = $1;", [newId]);
    return NextResponse.json({ success: true, brand: updated.rows[0] });
  } catch (err) {
    console.error("Update brand error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { id } = await params;
  try {
    const res = await query("DELETE FROM brands WHERE id = $1 RETURNING name, image, banner_image;", [id]);
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Brand not found" }, { status: 404 });
    }

    // Products are kept, they just become unbranded
    await query("UPDATE products SET brand = NULL, brand_name = NULL WHERE brand = $1;", [id]);

    const brand = res.rows[0];
    for (const img of [brand.image, brand.banner_image]) {
      if (isOwnBrandUpload(img)) deleteCloudinaryImage(img).catch(() => {});
    }

    await query(
      `INSERT INTO utoor_activity_logs (action, details, admin_email) VALUES ($1, $2, $3);`,
      ["BRAND_DELETED", `Deleted brand "${brand.name}" (${id})`, "salman@utoorate.com"]
    ).catch(() => {});

    return NextResponse.json({ success: true, message: `Brand ${brand.name} deleted` });
  } catch (err) {
    console.error("Delete brand error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
