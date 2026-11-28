/**
 * Brands setup & assignment.
 *
 *   node scripts/setup-brands.js
 *
 * - Creates the `brands` table and `products.brand` / `products.brand_name` columns if missing
 * - Upserts the default brands (Utoor e Azami, Ahmed Al Maghribi, Lattafa)
 * - Assigns a brand to every product:
 *     * products listed below get that brand (re-applied on every run)
 *     * any other product without a brand defaults to Ahmed Al Maghribi
 *       (the imported "-primary.png" catalogue is the AAM range)
 *
 * Safe to re-run. Brands edited in the admin panel are only overwritten for the
 * product IDs explicitly listed here.
 */
const { Client } = require("pg");
const fs = require("fs");
const path = require("path");

const envPath = path.resolve(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, "utf8")
    .split("\n")
    .forEach((line) => {
      const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = (m[2] || "").trim().replace(/^['"](.*)['"]$/, "$1");
      }
    });
}

const BRANDS = [
  {
    id: "utoorateazami",
    name: "Utoor e Azami",
    title: "Artisanal Pure Attars & Connoisseur Blends",
    image: "/logo.png",
    description:
      "Our signature house fragrances, handcrafted artisanal perfume oils, and exclusive private reserve attars.",
    sort_order: 1,
  },
  {
    id: "ahmed-al-maghribi",
    name: "Ahmed Al Maghribi",
    title: "Authentic Dubai & GCC Luxury Fragrance House",
    image: "https://res.cloudinary.com/oelbtnhb/image/upload/v1792251470/utoorateazami/products/bin-shaikh-flacon.jpg",
    description:
      "Prestigious oriental and French-Arabian perfumery crafted in the UAE, renowned for Bin Shaikh, Bidun Esam, and Oud & Roses.",
    sort_order: 2,
  },
  {
    id: "latafa",
    name: "Lattafa",
    title: "Renowned Middle Eastern Perfumery Creations",
    image: "https://res.cloudinary.com/oelbtnhb/image/upload/v1791214144/utoorateazami/scfdne5tygsvvsftg6gd.jpg",
    description: "World-famous Arabian perfumes embodying opulent Dubai luxury.",
    sort_order: 3,
  },
  {
    id: "afnan",
    name: "Afnan",
    title: "Contemporary Arabian Perfumery from the UAE",
    image: "/images/coming-soon-perfume.jpg",
    description: "Modern French-Arabian fragrances from the house of Afnan Perfumes, Dubai.",
    sort_order: 4,
  },
];

// House creations: "Inspired by ..." oils, Azami's specials, and the attars sold in 3/6/12ml sizes.
const UTOOR_PRODUCTS = [
  "502-sauvage", "agar-oud", "aqua-dgp", "aura-men", "aventus-creed", "azamis-signature",
  "baccarat-rouge", "blue-ocean", "boom-shell", "crystal-bloom", "floreya", "grace-luxe",
  "haider", "ismah", "issey-miyake", "janan", "janan-sport", "leather-tuscan", "marjaan",
  "motia", "o-leather", "ocean-blue", "office-perfume", "oud-al-azami", "oud-al-sheikha",
  "oud-for-greatness", "oud-roses-ahmed", "oud-ul-khalifa", "rakaan", "reef-33", "royal-mist",
  "silver-oud", "silver-reign", "tasawwur", "wahmi", "ward-e-taif", "white-oud",
  // 3ml / 6ml / 12ml attar range
  "sauvage", "dunhill-desire", "jood-al-layl", "mizyaan", "mukhallat-ul-oud", "musk-al-misri",
  "oud-ispahan", "qibla-tul-wafa", "ruh-e-khus", "shamama-amber-3ml", "silk-musk-super",
  "so-oudh", "wisaal-oud", "ameer-al-oud-3ml",
];

const AAM_PRODUCTS = ["oud-afghano"];
const LATAFA_PRODUCTS = [];
const AFNAN_PRODUCTS = [];

const DEFAULT_BRAND = "ahmed-al-maghribi";

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  await client.query(`
    CREATE TABLE IF NOT EXISTS brands (
      id VARCHAR(100) PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      slug VARCHAR(150),
      title VARCHAR(255),
      image TEXT,
      banner_image TEXT,
      description TEXT,
      sort_order INT DEFAULT 1,
      show_in_nav VARCHAR(10) DEFAULT 'Yes',
      status VARCHAR(20) DEFAULT 'Active',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    ALTER TABLE products ADD COLUMN IF NOT EXISTS brand VARCHAR(100);
    ALTER TABLE products ADD COLUMN IF NOT EXISTS brand_name VARCHAR(150);
    CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand);
  `);

  for (const b of BRANDS) {
    await client.query(
      `INSERT INTO brands (id, name, slug, title, image, description, sort_order, show_in_nav, status)
       VALUES ($1, $2, $1, $3, $4, $5, $6, 'Yes', 'Active')
       ON CONFLICT (id) DO NOTHING;`,
      [b.id, b.name, b.title, b.image, b.description, b.sort_order]
    );
  }

  const assign = async (brandId, ids) => {
    const res = await client.query(
      `UPDATE products SET brand = $1, updated_at = NOW() WHERE id = ANY($2::varchar[]) AND brand IS DISTINCT FROM $1;`,
      [brandId, ids]
    );
    return res.rowCount;
  };

  const u = await assign("utoorateazami", UTOOR_PRODUCTS);
  const l = await assign("latafa", LATAFA_PRODUCTS);
  await assign("ahmed-al-maghribi", AAM_PRODUCTS);
  await assign("afnan", AFNAN_PRODUCTS);
  const d = await client.query(
    `UPDATE products SET brand = $1, updated_at = NOW()
     WHERE brand IS NULL OR brand = '' OR brand NOT IN (SELECT id FROM brands);`,
    [DEFAULT_BRAND]
  );

  // Keep denormalised brand_name in sync
  await client.query(
    `UPDATE products p SET brand_name = b.name FROM brands b WHERE b.id = p.brand AND p.brand_name IS DISTINCT FROM b.name;`
  );

  console.log(`Updated: ${u} -> Utoor e Azami, ${l} -> Lattafa, ${d.rowCount} defaulted -> Ahmed Al Maghribi`);

  const summary = await client.query(
    `SELECT b.name, COUNT(p.id)::int AS products FROM brands b LEFT JOIN products p ON p.brand = b.id GROUP BY b.id, b.name, b.sort_order ORDER BY b.sort_order;`
  );
  console.table(summary.rows);

  await client.end();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
