<script setup>
import { computed } from 'vue'
import { formatPrice } from '../utils/format'

const props = defineProps({
  product: {
    type: Object,
    required: true
  }
})

defineEmits(['add-to-cart'])

const outOfStock = computed(() => props.product.stock <= 0)
</script>

<template>
  <div class="product-card">
    <div class="product-image">
      <span class="icon">👟</span>
    </div>
    <div class="product-info">
      <h3 class="product-name">{{ product.nombre }}</h3>
      <p class="product-brand">{{ product.marca || 'Sin marca' }}</p>
      <p class="product-meta">
        <span class="chip">{{ product.categoria }}</span>
        <span v-if="product.talla" class="chip chip--talla">Talla {{ product.talla }}</span>
      </p>
      <p class="product-price">{{ formatPrice(product.precio) }}</p>
      <div class="product-stock">
        <span>{{ outOfStock ? 'Agotado' : `${product.stock} disponibles` }}</span>
      </div>
      <button
        type="button"
        class="btn btn--primary add-to-cart"
        :disabled="outOfStock"
        @click="$emit('add-to-cart', product)"
      >
        {{ outOfStock ? 'Sin stock' : 'Agregar al carrito' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.product-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 1rem;
  box-shadow: var(--shadow);
  transition: transform 0.2s, box-shadow 0.2s;
  display: flex;
  flex-direction: column;
}

.product-card:hover {
  transform: translateY(-5px);
  box-shadow: var(--shadow-hover);
}

.product-image {
  width: 100%;
  height: 150px;
  background: linear-gradient(45deg, var(--accent-bg) 0%, var(--surface-alt) 100%);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  font-size: 3rem;
  margin-bottom: 1rem;
}

.product-info {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.product-name {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--text-h);
}

.product-brand {
  font-size: 0.9rem;
  color: var(--text);
}

.product-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.chip {
  display: inline-block;
  padding: 0.15rem 0.55rem;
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

.product-price {
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--accent);
}

.product-stock {
  font-size: 0.85rem;
  color: var(--text);
  margin-bottom: 0.25rem;
}

.add-to-cart {
  margin-top: auto;
  width: 100%;
}

.add-to-cart:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
</style>
