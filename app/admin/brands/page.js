"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Plus, Trash2, Edit2, X, Search, Award, AlertCircle, Package } from "lucide-react";
import ImageUpload from "@/components/admin/ImageUpload";

const emptyForm = {
  name: "",
  slug: "",
  description: "",
  image: "",
  banner_image: "",
  sort_order: 1,
  show_in_nav: "Yes",
  status: "Active",
};

const slugify = (val) =>
  val
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const inputClass =
  "w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800/20";

export default function AdminBrandsPage() {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingBrand, setEditingBrand] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState(emptyForm);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  const fetchBrands = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/brands");
      const data = await res.json();
      setBrands(data.brands || []);
    } catch (e) {
      console.error("Failed to fetch brands", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBrands();
  }, []);

  const handleNameChange = (val) => {
    setForm((prev) => {
      const updated = { ...prev, name: val };
      if (!slugManuallyEdited && !editingBrand) updated.slug = slugify(val);
      return updated;
    });
  };

  const handleOpenAdd = () => {
    setEditingBrand(null);
    setSlugManuallyEdited(false);
    setErrorMessage("");
    setForm({ ...emptyForm, sort_order: (brands.length || 0) + 1 });
    setShowModal(true);
  };

  const handleOpenEdit = (brand) => {
    setEditingBrand(brand);
    setSlugManuallyEdited(true);
    setErrorMessage("");
    setForm({
      name: brand.name || "",
      slug: brand.id || "",
      description: brand.description || brand.title || "",
      image: brand.image || "",
      banner_image: brand.banner_image || "",
      sort_order: brand.sort_order ?? 1,
      show_in_nav: brand.show_in_nav || "Yes",
      status: brand.status || "Active",
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage("");

    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        description: form.description.trim(),
        image: (form.image || "").trim(),
        banner_image: (form.banner_image || "").trim(),
        sort_order: parseInt(form.sort_order, 10) || 1,
        show_in_nav: form.show_in_nav,
        status: form.status,
      };

      if (!payload.name) throw new Error("Brand name is required");

      const res = await fetch(
        editingBrand ? `/api/admin/brands/${editingBrand.id}` : "/api/admin/brands",
        {
          method: editingBrand ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save brand");

      setShowModal(false);
      fetchBrands();
    } catch (err) {
      setErrorMessage(err.message || "An error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name, prodCount) => {
    const msg =
      prodCount > 0
        ? `Delete brand "${name}"?\n\n${prodCount} products will be kept but left without a brand.`
        : `Delete brand "${name}"?`;
    if (!confirm(msg)) return;

    try {
      const res = await fetch(`/api/admin/brands/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete brand");
      fetchBrands();
    } catch (err) {
      alert(err.message || "Failed to delete brand");
    }
  };

  const filteredBrands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return brands
      .filter((b) => {
        if (statusFilter !== "all" && b.status !== statusFilter) return false;
        if (!q) return true;
        return (
          b.name?.toLowerCase().includes(q) ||
          b.id?.toLowerCase().includes(q) ||
          (b.description || b.title || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.sort_order || 1) - (b.sort_order || 1) || a.name.localeCompare(b.name));
  }, [brands, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Brands</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage fragrance houses used for the storefront brand filter
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#800020] hover:bg-[#68001a] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add Brand</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-9 space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-600">Search</label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search brands..."
                className="w-full pl-9 pr-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800/20 transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-600">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800/20 transition"
            >
              <option value="all">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {/* Brands Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/50 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4 w-16">LOGO</th>
                <th className="py-3 px-4">NAME & DESCRIPTION</th>
                <th className="py-3 px-4">SLUG</th>
                <th className="py-3 px-4 text-center">PRODUCTS</th>
                <th className="py-3 px-4 text-center">SORT</th>
                <th className="py-3 px-4 text-center">STATUS</th>
                <th className="py-3 px-4 text-right pr-6">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span>Loading brands...</span>
                  </td>
                </tr>
              ) : filteredBrands.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-500">
                    <Award className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-700">No brands found</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {searchQuery
                        ? "Try clearing your search query or filters"
                        : "Click 'Add Brand' above to create your first brand."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredBrands.map((brand) => (
                  <tr key={brand.id} className="hover:bg-slate-50/80 transition-colors bg-white font-medium">
                    <td className="py-2.5 px-4">
                      <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 shadow-2xs">
                        <img
                          src={brand.image || "/images/coming-soon-perfume.jpg"}
                          alt={brand.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.src = "/images/coming-soon-perfume.jpg";
                          }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900 text-[13px]">{brand.name}</div>
                      {(brand.description || brand.title) && (
                        <div className="text-[11px] text-slate-400 truncate max-w-xs font-normal">
                          {brand.description || brand.title}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 text-[11px]">{brand.id}</td>
                    <td className="py-2.5 px-4 text-center">
                      <Link
                        href={`/shop?brand=${encodeURIComponent(brand.id)}`}
                        target="_blank"
                        title="View on storefront"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-full"
                      >
                        <Package className="w-3 h-3 text-slate-400" />
                        {brand.product_count ?? 0}
                      </Link>
                    </td>
                    <td className="py-2.5 px-4 text-center text-slate-600 font-mono text-[11px]">
                      {brand.sort_order || 1}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          brand.status === "Active"
                            ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                            : "bg-slate-100 text-slate-500 border border-slate-200"
                        }`}
                      >
                        {brand.status || "Active"}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right pr-6">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(brand)}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                          title="Edit Brand"
                        >
                          <Edit2 className="w-3.5 h-3.5 stroke-[1.8]" />
                        </button>
                        <button
                          onClick={() => handleDelete(brand.id, brand.name, brand.product_count || 0)}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="Delete Brand"
                        >
                          <Trash2 className="w-3.5 h-3.5 stroke-[1.8]" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Brand Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden my-6">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingBrand ? "Edit Brand" : "Add Brand"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMessage && (
              <div className="mx-6 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ImageUpload
                  label="Brand Logo / Image"
                  value={form.image}
                  onChange={(url) => setForm({ ...form, image: url })}
                  folder="utoorateazami/brands"
                  aspect="square"
                />
                <ImageUpload
                  label="Banner Image (Optional)"
                  value={form.banner_image}
                  onChange={(url) => setForm({ ...form, banner_image: url })}
                  folder="utoorateazami/brands"
                  aspect="banner"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Brand Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Lattafa"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Slug / URL Handle <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => {
                      setSlugManuallyEdited(true);
                      setForm({ ...form, slug: e.target.value });
                    }}
                    placeholder="e.g. lattafa"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description / Tagline</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="e.g. Renowned Middle Eastern perfumery..."
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sort Order</label>
                  <input
                    type="number"
                    min={1}
                    value={form.sort_order}
                    onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Active">Active (shown in shop filter)</option>
                    <option value="Inactive">Inactive (hidden from filter)</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#800020] hover:bg-[#68001a] text-white text-xs font-semibold shadow-xs transition disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Saving..." : editingBrand ? "Save Changes" : "Create Brand"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
