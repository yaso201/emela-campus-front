<script setup>
// L'état d'erreur de la porte des pages de présences (MANDAT-18, revue AC-21) : le fragment d'une page ouverte n'a
// pas pu se charger (le site a été mis à jour depuis l'ouverture de l'onglet, ou le réseau a coupé). La page le dit, et
// propose de recharger : jamais une page blanche, sans phrase.
import AlertBlock from '@/components/ui/AlertBlock.vue';

function recharger() {
  window.location.reload();
}
</script>

<template>
  <div class="mx-auto max-w-3xl py-6" data-gate="page-non-chargee">
    <AlertBlock
      severity="error"
      title="Cette page n’a pas pu se charger"
      description="Le site a peut-être été mis à jour depuis l’ouverture de l’onglet, ou la connexion a coupé. Rechargez la page pour la retrouver."
      action-label="Recharger"
      :on-action="recharger"
    />
  </div>
</template>
