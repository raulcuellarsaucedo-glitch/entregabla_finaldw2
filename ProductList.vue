<script setup>
import { formatPrice } from '../utils/format'

defineProps({
  products: {
    type: Array,
    required: true,
  },
  emptyMessage: {
    type: String,
    default: 'No hay calzados que mostrar.',
  },
})

const emit = defineEmits(['edit', 'remove'])

function stockClass(product) {
  if (product.stock <= 0) return 'badge--out'
  if (product.stock <= product.stockMinimo) return 'badge--low'
  return 'badge--ok'
}

function stockLabel(product) {
  if (product.stock <= 0) return 'Agotado'
  if (product.stock <= product.stockMinimo) return 'Bajo mínimo'
  return 'En stock'
}
</script>

<template>
  <div v-if="products.length === 0" class="empty">
    <p>{{ emptyMessage }}</p>
  </div>

  <div v-else class="shoe-grid" role="list">
    <article v-for="product in products" :key="product.id" class="shoe-card" role="listitem">
      <header class="shoe-head">
        <span class="shoe-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path
              d="M3 16.5V19a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-1.8c0-.9-.5-1.7-1.2-2.2l-5.3-3.4-2.6-4.6c-.4-.7-1.4-.9-2-.3L6.2 9.9c-1.3 1.2-2.2 2.8-2.6 4.5L3 16.5Z"
            />
            <path d="M3 20h18" />
          </svg>
        </span>
        <div class="shoe-id">
          <h3 class="nombre">{{ product.nombre }}</h3>
          <p class="marca">{{ product.marca || 'Sin marca' }}</p>
        </div>
        <span class="badge" :class="stockClass(product)">{{ stockLabel(product) }}</span>
      </header>

      <div class="shoe-details">
        <span class="chip">{{ product.categoria }}</span>
        <span v-if="product.talla" class="chip chip--talla">Talla {{ product.talla }}</span>
        <span class="precio">{{ formatPrice(product.precio) }}</span>
      </div>

      <p class="stock-line">
        <strong>{{ product.stock }}</strong> en stock
        <span class="reorder">
          mín. {{ product.stockMinimo }} · obj. {{ product.stockObjetivo }}
        </span>
      </p>

      <div class="actions">
        <button type="button" class="btn btn--ghost btn--sm" @click="emit('edit', product)">
          Editar
        </button>
        <button type="button" class="btn btn--danger btn--sm" @click="emit('remove', product)">
          Eliminar
        </button>
      </div>
    </article>
  </div>
</template>

<style scoped>
.empty {
  padding: 2.5rem 1rem;
  text-align: center;
  color: var(--text);
  border: 1px dashed var(--border);
  border-radius: 18px;
  background: var(--surface-alt);
}

.shoe-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1rem;
}

.shoe-card {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding: 1rem 1.1rem;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: var(--shadow);
  transition:
    border-color 0.15s ease,
    transform 0.15s ease;
}

.shoe-card:hover {
  border-color: var(--accent-border);
  transform: translateY(-2px);
}

.shoe-head {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
}

.shoe-icon {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 12px;
  background: var(--accent-bg);
  color: var(--accent);
}

.shoe-icon svg {
  width: 1.5rem;
  height: 1.5rem;
}

.shoe-id {
  flex: 1 1 auto;
  min-width: 0;
}

.nombre {
  font-size: 0.98rem;
  font-weight: 650;
  color: var(--text-h);
  line-height: 1.25;
}

.marca {
  font-size: 0.8rem;
  color: var(--text);
}

.badge {
  flex: 0 0 auto;
  display: inline-block;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 600;
  white-space: nowrap;
}

.badge--ok {
  color: var(--success);
  background: var(--success-bg);
}

.badge--low {
  color: var(--warning);
  background: var(--warning-bg);
}

.badge--out {
  color: var(--danger);
  background: var(--danger-bg);
}

.shoe-details {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.chip {
  display: inline-block;
  padding: 0.18rem 0.6rem;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface-alt);
  color: var(--text-h);
  font-size: 0.75rem;
  font-weight: 600;
}

.chip--talla {
  background: var(--accent-bg);
  border-color: var(--accent-border);
  color: var(--accent);
}

.precio {
  margin-left: auto;
  font-weight: 700;
  color: var(--text-h);
  font-variant-numeric: tabular-nums;
}

.stock-line {
  font-size: 0.9rem;
}

.stock-line strong {
  color: var(--text-h);
  font-size: 1.05rem;
  font-variant-numeric: tabular-nums;
}

.reorder {
  display: block;
  margin-top: 0.15rem;
  font-size: 0.72rem;
  color: var(--text);
}

.actions {
  display: flex;
  gap: 0.35rem;
  margin-top: auto;
  padding-top: 0.1rem;
}
</style>
