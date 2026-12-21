<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import ProductCard from './components/ProductCard.vue'
import CartPanel from './components/CartPanel.vue'
import ChatBot from './components/ChatBot.vue'
import ProductForm from './components/ProductForm.vue'
import ProductList from './components/ProductList.vue'
import { addProduct, products, removeProduct, updateProduct } from './composables/useProducts'
import { solicitarRecomendaciones } from './services/recomendaciones'
import { formatPrice } from './utils/format'

const search = ref('')
const categoriaFiltro = ref('')
const editingProduct = ref(null)
const isInventoryOpen = ref(false)
const inventorySearch = ref('')
const notification = ref(null)

const cartItems = ref([])
const isCartOpen = ref(false)
const isChatOpen = ref(false)

const sugerencias = ref([])
const sugerenciasCargando = ref(false)
const sugerenciasSolicitadas = ref(false)

let notificationTimer = null

const categorias = computed(() =>
  [...new Set(products.value.map((product) => product.categoria).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  ),
)

const filteredProducts = computed(() => {
  const term = search.value.trim().toLowerCase()

  return products.value.filter((product) => {
    if (categoriaFiltro.value && product.categoria !== categoriaFiltro.value) return false
    if (!term) return true

    return [product.nombre, product.marca, product.categoria, product.talla].some((value) =>
      String(value ?? '').toLowerCase().includes(term),
    )
  })
})

const hasFilters = computed(() => Boolean(search.value.trim() || categoriaFiltro.value))

const inventoryProducts = computed(() => {
  const term = inventorySearch.value.trim().toLowerCase()
  if (!term) return products.value

  return products.value.filter((product) =>
    [product.nombre, product.marca, product.categoria, product.talla].some((value) =>
      String(value ?? '').toLowerCase().includes(term),
    ),
  )
})

const inventoryStats = computed(() => ({
  total: products.value.length,
  unidades: products.value.reduce((total, product) => total + Number(product.stock || 0), 0),
  agotados: products.value.filter((product) => product.stock <= 0).length,
  stockBajo: products.value.filter((product) => product.stock > 0 && product.stock <= product.stockMinimo).length,
}))

const emptyMessage = computed(() =>
  products.value.length === 0
    ? 'No hay productos disponibles. Usa el buscador para encontrar calzado.'
    : 'Ningún producto coincide con la búsqueda o el filtro.',
)

function notify(message, type = 'success') {
  notification.value = { message, type }
  clearTimeout(notificationTimer)
  notificationTimer = setTimeout(() => {
    notification.value = null
  }, 4000)
}

function clearFilters() {
  search.value = ''
  categoriaFiltro.value = ''
}

function startEditing(product) {
  editingProduct.value = { ...product }
  isInventoryOpen.value = true
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function saveInventoryProduct(data) {
  if (editingProduct.value) {
    updateProduct(editingProduct.value.id, data)
    notify(`«${data.nombre}» se actualizó correctamente.`)
  } else {
    addProduct(data)
    notify(`«${data.nombre}» se registró correctamente.`)
  }
  editingProduct.value = null
}

function deleteInventoryProduct(product) {
  const confirmed = window.confirm(`¿Seguro que deseas eliminar «${product.nombre}» del inventario?`)
  if (!confirmed) return

  removeProduct(product.id)
  cartItems.value = cartItems.value.filter((item) => item.id !== product.id)
  if (editingProduct.value?.id === product.id) editingProduct.value = null
  notify(`«${product.nombre}» se eliminó del inventario.`)
}

function cancelInventoryEdit() {
  editingProduct.value = null
}

function addToCart(product) {
  const existingItem = cartItems.value.find((item) => item.id === product.id)
  if (existingItem) {
    existingItem.quantity += 1
  } else {
    cartItems.value.push({
      id: product.id,
      nombre: product.nombre,
      precio: product.precio,
      quantity: 1,
    })
  }
  notify(`«${product.nombre}» se agregó al carrito.`)
}

function removeItem(id) {
  cartItems.value = cartItems.value.filter((item) => item.id !== id)
}

function handleCheckout() {
  if (cartItems.value.length === 0) return
  const confirmed = window.confirm('¿Finalizar la compra simulada con los productos del carrito?')
  if (!confirmed) return

  cartItems.value = []
  isCartOpen.value = false
  notify('¡Gracias por tu compra en Luana Store! (compra simulada)', 'success')
}

async function handleSuggest() {
  sugerenciasSolicitadas.value = true
  sugerenciasCargando.value = true

  try {
    const data = await solicitarRecomendaciones(products.value)
    sugerencias.value = Array.isArray(data?.recomendaciones) ? data.recomendaciones : []
  } catch (error) {
    sugerencias.value = []
    notify(error?.message || 'No se pudieron obtener las recomendaciones.', 'danger')
  } finally {
    sugerenciasCargando.value = false
  }
}

onBeforeUnmount(() => {
  clearTimeout(notificationTimer)
})
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="logo">
        <span class="logo-text">👟 LUANA STORE</span>
      </div>
      <nav class="nav-menu" aria-label="Navegación principal">
        <a href="#catalogo" class="nav-link">Tienda</a>
        <button type="button" class="nav-link" @click="isInventoryOpen = !isInventoryOpen; editingProduct = null">
          📦 Inventario
        </button>
        <button type="button" class="nav-link nav-cart" @click="isCartOpen = true">
          🛒 Carrito
          <span class="cart-count">{{ cartItems.length }}</span>
        </button>
      </nav>
    </header>

    <section class="hero-section">
      <p class="hero-eyebrow">LUANA STORE · CALZADO PARA TODA OCASIÓN</p>
      <h1 class="hero-title">Calzado para todos y todas, con comodidad y estilo</h1>
      <p class="hero-subtitle">
        Zapatillas, botas, sandalias y calzado formal con stock en vivo y un asistente IA que te
        ayuda a elegir el tuyo.
      </p>
    </section>

    <section v-if="isInventoryOpen" id="inventario" class="card inventory-section" aria-labelledby="inventory-title">
      <div class="inventory-heading">
        <div>
          <p class="inventory-eyebrow">ADMINISTRACIÓN</p>
          <h2 id="inventory-title">Administración de inventario</h2>
          <p class="inventory-description">Registra, modifica, elimina y consulta los productos de Luana Store.</p>
        </div>
        <button type="button" class="btn btn--ghost" @click="isInventoryOpen = false; editingProduct = null">
          Cerrar inventario
        </button>
      </div>

      <div class="inventory-stats" aria-label="Resumen del inventario">
        <div class="inventory-stat"><span>Productos registrados</span><strong>{{ inventoryStats.total }}</strong></div>
        <div class="inventory-stat"><span>Unidades en stock</span><strong>{{ inventoryStats.unidades }}</strong></div>
        <div class="inventory-stat"><span>Stock bajo</span><strong>{{ inventoryStats.stockBajo }}</strong></div>
        <div class="inventory-stat"><span>Agotados</span><strong>{{ inventoryStats.agotados }}</strong></div>
      </div>

      <div class="inventory-columns">
        <div class="inventory-form-panel">
          <h3>{{ editingProduct ? 'Modificar producto' : 'Registrar producto' }}</h3>
          <ProductForm :product="editingProduct" @save="saveInventoryProduct" @cancel="cancelInventoryEdit" />
        </div>

        <div class="inventory-list-panel">
          <div class="inventory-list-heading">
            <h3>Consultar inventario</h3>
            <span class="count">{{ inventoryProducts.length }}</span>
          </div>
          <div class="field inventory-search">
            <label for="buscar-inventario">Buscar producto</label>
            <input id="buscar-inventario" v-model="inventorySearch" type="search" placeholder="Nombre, marca, categoría o talla" />
          </div>
          <ProductList
            :products="inventoryProducts"
            empty-message="No hay productos registrados o no coinciden con la búsqueda."
            @edit="startEditing"
            @remove="deleteInventoryProduct"
          />
        </div>
      </div>
    </section>

    <p
      v-if="notification"
      class="notification"
      :class="`notification--${notification.type}`"
      role="status"
      aria-live="polite"
    >
      {{ notification.message }}
    </p>

    <section id="catalogo" class="card list-section" aria-labelledby="product-list-title">
      <div class="list-header">
        <h2 id="product-list-title" class="list-title">
          Catálogo de calzado
          <span class="count">{{ filteredProducts.length }}</span>
        </h2>
        <button type="button" class="btn btn--ghost btn--sm" @click="handleSuggest">
          {{ sugerenciasCargando ? 'Calculando…' : 'Sugerir compras' }}
        </button>
      </div>

      <div class="filters">
        <div class="field">
          <label for="buscar">Buscar</label>
          <input
            id="buscar"
            v-model="search"
            type="search"
            placeholder="Modelo, marca o tipo de calzado"
          />
        </div>

        <div class="field">
          <label for="filtro-categoria">Tipo de calzado</label>
          <select id="filtro-categoria" v-model="categoriaFiltro">
            <option value="">Todos</option>
            <option v-for="categoria in categorias" :key="categoria" :value="categoria">
              {{ categoria }}
            </option>
          </select>
        </div>

        <button v-if="hasFilters" type="button" class="btn btn--ghost" @click="clearFilters">
          Limpiar
        </button>
      </div>

      <p v-if="filteredProducts.length === 0" class="empty-state">{{ emptyMessage }}</p>

      <div v-else class="products-grid">
        <ProductCard
          v-for="product in filteredProducts"
          :key="product.id"
          :product="product"
          @add-to-cart="addToCart"
        />
      </div>
    </section>

    <section
      v-if="sugerenciasSolicitadas && sugerencias.length > 0"
      class="card suggestions-card"
      aria-labelledby="suggestions-title"
    >
      <h2 id="suggestions-title">Sugerencias de reposición (IA)</h2>
      <ul class="suggestions-list">
        <li v-for="item in sugerencias" :key="item.id" class="suggestion">
          <strong>{{ item.nombre }}</strong> — comprar {{ item.cantidad }}
          <p>{{ item.explicacion }}</p>
        </li>
      </ul>
    </section>

    <CartPanel
      v-if="isCartOpen"
      :items="cartItems"
      @remove-item="removeItem"
      @checkout="handleCheckout"
      @close="isCartOpen = false"
    />

    <ChatBot :open="isChatOpen" @open="isChatOpen = true" @close="isChatOpen = false" />
  </div>
</template>

<style scoped>
.app-shell {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 1rem 1.25rem 5rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.app-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.85rem 1.1rem;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
}

.logo-text {
  font-size: 1.2rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--text-h);
}

.nav-menu {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.7rem;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-h);
  font: inherit;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.nav-link:hover {
  background: var(--accent-bg);
}

.cart-count {
  display: inline-block;
  min-width: 1.4rem;
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
  background: var(--accent);
  color: var(--accent-contrast);
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
}

.hero-section {
  padding: 2.5rem 1.5rem;
  border-radius: 20px;
  text-align: center;
  color: #fff;
  background:
    radial-gradient(circle at 85% 20%, rgba(255, 255, 255, 0.18), transparent 45%),
    linear-gradient(135deg, #1f2937 0%, var(--accent-strong) 100%);
}

.hero-eyebrow {
  margin: 0 0 0.5rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  opacity: 0.85;
}

.hero-title {
  margin: 0 0 0.75rem;
  font-size: clamp(1.7rem, 4vw, 2.5rem);
  color: #fff;
}

.hero-subtitle {
  max-width: 560px;
  margin: 0 auto;
  font-size: 0.98rem;
  opacity: 0.92;
}

.notification {
  padding: 0.7rem 1rem;
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 0.9rem;
  font-weight: 600;
}

.notification--success {
  color: var(--success);
  background: var(--success-bg);
  border-color: var(--success);
}

.notification--danger {
  color: var(--danger);
  background: var(--danger-bg);
  border-color: var(--danger);
}

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 1.25rem;
  box-shadow: var(--shadow);
}

.list-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.list-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 1.2rem;
}

.list-title .count {
  display: inline-block;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: var(--accent-bg);
  color: var(--accent);
  font-size: 0.8rem;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
}

.filters .field {
  flex: 1 1 220px;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
}

.filters .field label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-h);
}

.filters .field input,
.filters .field select {
  width: 100%;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--surface);
  color: var(--text-h);
  font: inherit;
  font-size: 0.92rem;
}

.filters .field input:focus,
.filters .field select:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-bg);
}

.products-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1.1rem;
}

.empty-state {
  padding: 2rem 1rem;
  text-align: center;
  color: var(--text);
  border: 1px dashed var(--border);
  border-radius: 12px;
  background: var(--surface-alt);
}

.suggestions-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.suggestions-card h2 {
  margin: 0;
  font-size: 1.05rem;
}

.suggestions-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 0.75rem;
}

.suggestion {
  padding: 0.75rem 0.9rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-alt);
  font-size: 0.88rem;
}

.suggestion p {
  margin: 0.35rem 0 0;
  color: var(--text);
}

 .inventory-section {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.inventory-heading,
.inventory-list-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.inventory-heading h2,
.inventory-list-heading h3,
.inventory-form-panel h3 {
  margin: 0;
  color: var(--text-h);
}

.inventory-eyebrow {
  margin: 0 0 0.25rem;
  color: var(--accent);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.12em;
}

.inventory-description {
  margin: 0.35rem 0 0;
  color: var(--text);
  font-size: 0.9rem;
}

.inventory-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.7rem;
}

.inventory-stat {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.85rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-alt);
}

.inventory-stat span {
  color: var(--text);
  font-size: 0.76rem;
}

.inventory-stat strong {
  color: var(--text-h);
  font-size: 1.4rem;
}

.inventory-columns {
  display: grid;
  grid-template-columns: minmax(260px, 0.85fr) minmax(0, 1.5fr);
  gap: 1.25rem;
  align-items: start;
}

.inventory-form-panel,
.inventory-list-panel {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.inventory-search {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.inventory-search label {
  color: var(--text-h);
  font-size: 0.8rem;
  font-weight: 600;
}

.inventory-search input {
  width: 100%;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--surface);
  color: var(--text-h);
  font: inherit;
}

.inventory-search input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-bg);
}

@media (max-width: 850px) {
  .inventory-columns { grid-template-columns: 1fr; }
}

@media (max-width: 640px) {
  .inventory-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 640px) {
  .app-shell {
    padding: 0.75rem 0.75rem 5.5rem;
  }

  .hero-section {
    padding: 1.75rem 1rem;
  }
}
</style>
