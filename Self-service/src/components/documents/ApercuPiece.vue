<script setup>
// S2 — MANDAT-41, lot 4 : la pièce telle qu'elle s'imprime, dans un cadre fermé (`sandbox` vide : ni script, ni accès à la page).
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { echelle } from '@/utils/pieceOfficielle';

const props = defineProps({ html: { type: String, required: true }, pages: { type: Object, required: true } });
const cadre = ref(null);
const place = ref(0);
const taille = computed(() => echelle(place.value, props.pages.largeur));
let suivi = null;
onMounted(() => {
  place.value = cadre.value.clientWidth;
  suivi = new ResizeObserver(() => { place.value = cadre.value?.clientWidth || 0; });
  suivi.observe(cadre.value);
});
onBeforeUnmount(() => suivi?.disconnect());
</script>

<template>
  <div ref="cadre" class="overflow-hidden" :style="{ height: Math.ceil(pages.hauteur * taille) + 'px' }">
    <iframe :srcdoc="html" sandbox="" title="Aperçu de la pièce" class="block border-0 bg-white"
            :style="{ width: pages.largeur + 'px', height: pages.hauteur + 'px', transform: `scale(${taille})`, transformOrigin: '0 0' }" />
  </div>
</template>
