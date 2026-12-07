import { useEffect, useState } from 'react'
import { Check, Pencil, Plus, Store, Trash2, X } from 'lucide-react'
import { apiFetch } from '../api'

export default function MyShop({
  vendor,
  token,
  allowNewShop = true,
  onVendorUpdated,
  onVendorCreated,
  showToast,
}) {
  const [profileForm, setProfileForm] = useState({
    name: '',
    category: '',
    neighborhood: '',
    hours: '',
  })
  const [savingProfile, setSavingProfile] = useState(false)

  // "+ New Shop" modal/panel state
  const [showNewShop, setShowNewShop] = useState(false)
  const [newShopForm, setNewShopForm] = useState({
    name: '',
    category: 'Neighborhood Café',
    neighborhood: '',
    hours: '9:00 AM – 8:00 PM',
  })
  const [creatingShop, setCreatingShop] = useState(false)

  // Product / Service add & edit state
  const [showAddItem, setShowAddItem] = useState(false)
  const [editingItemId, setEditingItemId] = useState(null)
  const [itemForm, setItemForm] = useState({
    name: '',
    price: '',
    description: '',
  })
  const [savingItem, setSavingItem] = useState(false)

  useEffect(() => {
    if (vendor) {
      setProfileForm({
        name: vendor.name || '',
        category: vendor.category || '',
        neighborhood: vendor.neighborhood || '',
        hours: vendor.hours || '',
      })
      setShowAddItem(false)
      setEditingItemId(null)
    }
  }, [vendor])

  async function saveVendorPatch(patch, toastMsg) {
    const res = await apiFetch(
      `/api/vendors/${vendor.id}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      },
      token
    )
    if (!res.ok) throw new Error('Failed to save changes')
    const updated = await res.json()
    onVendorUpdated(updated)
    if (toastMsg) showToast(toastMsg)
    return updated
  }

  async function handleSaveProfile(e) {
    e.preventDefault()
    if (!profileForm.name.trim()) return
    setSavingProfile(true)
    try {
      await saveVendorPatch(
        {
          name: profileForm.name.trim(),
          category: profileForm.category.trim(),
          neighborhood: profileForm.neighborhood.trim(),
          hours: profileForm.hours.trim(),
        },
        'Saved!'
      )
    } catch {
      showToast('Could not save shop details')
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleCreateShop(e) {
    e.preventDefault()
    if (!newShopForm.name.trim()) return
    setCreatingShop(true)
    try {
      const res = await fetch('/api/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newShopForm),
      })
      if (!res.ok) throw new Error('Failed to create shop')
      const created = await res.json()
      onVendorCreated(created)
      setShowNewShop(false)
      setNewShopForm({
        name: '',
        category: 'Neighborhood Café',
        neighborhood: '',
        hours: '9:00 AM – 8:00 PM',
      })
      showToast('New shop created!')
    } catch {
      showToast('Could not create shop')
    } finally {
      setCreatingShop(false)
    }
  }

  function startAddItem() {
    setEditingItemId(null)
    setItemForm({ name: '', price: '', description: '' })
    setShowAddItem(true)
  }

  function startEditItem(item) {
    setShowAddItem(false)
    setEditingItemId(item.id)
    setItemForm({
      name: item.name || '',
      price: String(item.price ?? ''),
      description: item.description || '',
    })
  }

  async function handleSaveItem(e) {
    e.preventDefault()
    if (!itemForm.name.trim()) return
    setSavingItem(true)
    try {
      const products = [...(vendor.products || [])]
      const cleanItem = {
        id: editingItemId || `item-${Date.now()}`,
        name: itemForm.name.trim(),
        price: Number(itemForm.price) || 0,
        description: itemForm.description.trim(),
      }
      const nextProducts = editingItemId
        ? products.map((p) => (p.id === editingItemId ? cleanItem : p))
        : [...products, cleanItem]

      await saveVendorPatch({ products: nextProducts }, 'Saved!')
      setShowAddItem(false)
      setEditingItemId(null)
      setItemForm({ name: '', price: '', description: '' })
    } catch {
      showToast('Could not save item')
    } finally {
      setSavingItem(false)
    }
  }

  async function handleDeleteItem(itemId) {
    try {
      const nextProducts = (vendor.products || []).filter((p) => p.id !== itemId)
      await saveVendorPatch({ products: nextProducts }, 'Item removed')
    } catch {
      showToast('Could not remove item')
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Row with "+ New Shop" Toggle (Demo Mode only) */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-stone-900">My Shop</h1>
          <p className="text-xs text-stone-500">
            Keep your shop info & items up to date
          </p>
        </div>
        {allowNewShop && (
          <button
            type="button"
            onClick={() => setShowNewShop((prev) => !prev)}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50 shadow-sm transition"
          >
            {showNewShop ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4 text-emerald-600" />}
            {showNewShop ? 'Cancel' : '+ New Shop'}
          </button>
        )}
      </div>

      {/* Create New Shop Card */}
      {showNewShop && (
        <form
          onSubmit={handleCreateShop}
          className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
            <Store className="w-4 h-4 text-emerald-600" />
            Create a Brand-New Shop
          </div>
          <div className="space-y-2.5">
            <div>
              <label htmlFor="new-shop-name" className="block text-xs font-medium text-stone-700 mb-1">
                New Shop Name
              </label>
              <input
                id="new-shop-name"
                type="text"
                required
                placeholder="Shop name (e.g. Bloom & Brew)"
                value={newShopForm.name}
                onChange={(e) => setNewShopForm({ ...newShopForm, name: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-white px-3.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="new-shop-category" className="block text-xs font-medium text-stone-700 mb-1">
                  Shop Type
                </label>
                <input
                  id="new-shop-category"
                  type="text"
                  placeholder="Type (e.g. Florist)"
                  value={newShopForm.category}
                  onChange={(e) => setNewShopForm({ ...newShopForm, category: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-white px-3.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="new-shop-neighborhood" className="block text-xs font-medium text-stone-700 mb-1">
                  Neighborhood
                </label>
                <input
                  id="new-shop-neighborhood"
                  type="text"
                  placeholder="Area (e.g. Bandra West)"
                  value={newShopForm.neighborhood}
                  onChange={(e) =>
                    setNewShopForm({ ...newShopForm, neighborhood: e.target.value })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-white px-3.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
            <div>
              <label htmlFor="new-shop-hours" className="block text-xs font-medium text-stone-700 mb-1">
                Opening Hours
              </label>
              <input
                id="new-shop-hours"
                type="text"
                placeholder="Hours (e.g. 9:00 AM – 8:00 PM)"
                value={newShopForm.hours}
                onChange={(e) => setNewShopForm({ ...newShopForm, hours: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-white px-3.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={creatingShop}
            className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
          >
            {creatingShop ? 'Creating...' : 'Create Shop'}
          </button>
        </form>
      )}

      {/* Editable Shop Profile Card */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-3"
      >
        <h2 className="text-sm font-bold text-stone-800">Shop Details</h2>
        <div className="space-y-3">
          <div>
            <label htmlFor="shop-name" className="block text-xs font-medium text-stone-700 mb-1">
              Shop Name
            </label>
            <input
              id="shop-name"
              type="text"
              required
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="shop-category" className="block text-xs font-medium text-stone-700 mb-1">
                Category
              </label>
              <input
                id="shop-category"
                type="text"
                value={profileForm.category}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, category: e.target.value })
                }
                className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label htmlFor="shop-neighborhood" className="block text-xs font-medium text-stone-700 mb-1">
                Neighborhood
              </label>
              <input
                id="shop-neighborhood"
                type="text"
                value={profileForm.neighborhood}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, neighborhood: e.target.value })
                }
                className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="shop-hours" className="block text-xs font-medium text-stone-700 mb-1">
              Opening Hours
            </label>
            <input
              id="shop-hours"
              type="text"
              value={profileForm.hours}
              onChange={(e) => setProfileForm({ ...profileForm, hours: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
        >
          <Check className="w-4 h-4" />
          {savingProfile ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      {/* Products & Services Section */}
      <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-stone-800">
            Your Products & Services
          </h2>
          <button
            type="button"
            onClick={startAddItem}
            className="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition"
          >
            <Plus className="w-4 h-4" />
            + Add Item
          </button>
        </div>

        {/* Add / Edit Item Form */}
        {(showAddItem || editingItemId) && (
          <form
            onSubmit={handleSaveItem}
            className="rounded-xl border border-emerald-200 bg-stone-50 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-700">
                {editingItemId ? 'Edit Item' : 'New Product or Service'}
              </span>
              <button
                type="button"
                aria-label="Close item form"
                onClick={() => {
                  setShowAddItem(false)
                  setEditingItemId(null)
                }}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-700"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label htmlFor="item-name" className="block text-xs font-medium text-stone-700 mb-1">
                  Item Name
                </label>
                <input
                  id="item-name"
                  type="text"
                  required
                  placeholder="Item name"
                  value={itemForm.name}
                  onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="item-price" className="block text-xs font-medium text-stone-700 mb-1">
                  Price (₹)
                </label>
                <input
                  id="item-price"
                  type="number"
                  required
                  min="0"
                  placeholder="₹ Price"
                  value={itemForm.price}
                  onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
            <div>
              <label htmlFor="item-description" className="block text-xs font-medium text-stone-700 mb-1">
                Short Description
              </label>
              <input
                id="item-description"
                type="text"
                placeholder="Short 1-line description"
                value={itemForm.description}
                onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={savingItem}
              className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-60"
            >
              {savingItem ? 'Saving...' : editingItemId ? 'Update Item' : 'Add to Shop'}
            </button>
          </form>
        )}

        {/* Item List */}
        {(!vendor.products || vendor.products.length === 0) ? (
          <p className="text-xs text-stone-500 py-3 text-center">
            No items yet. Tap &ldquo;+ Add Item&rdquo; to list what you sell.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {vendor.products.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-stone-200/70 bg-stone-50/70 p-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-stone-900">
                      {item.name}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                      ₹{item.price}
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-xs text-stone-500 mt-1 line-clamp-1">
                      {item.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Edit ${item.name}`}
                    onClick={() => startEditItem(item)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-stone-500 hover:text-emerald-700 hover:bg-white transition"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${item.name}`}
                    onClick={() => handleDeleteItem(item.id)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-stone-400 hover:text-red-600 hover:bg-white transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
