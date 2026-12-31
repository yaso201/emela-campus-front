<script setup>
// S2 — MANDAT-42, lot 2 (DEC-391, I4) — « Je suis étudiant ». La page est servie par le portail, hors de l'espace : elle sert
// aussi à qui n'a pas encore de compte. Un lien ordinaire, donc, et pas une route.
import { ChevronRight, GraduationCap } from 'lucide-vue-next';
</script>

<template>
  <a
    href="/emela/rattachement"
    class="flex items-center justify-between p-4 bg-white border border-ln-gray-200 rounded-lg hover:border-ln-gray-300 hover:bg-ln-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-ln-blue-500/25 min-h-[44px]"
  >
    <span class="flex items-center gap-3">
      <span class="w-9 h-9 rounded-md bg-ln-blue-50 flex items-center justify-center">
        <GraduationCap class="w-5 h-5 text-ln-blue-800" aria-hidden="true" />
      </span>
      <span>
        <span class="block text-sm font-medium text-ln-gray-900">Je suis étudiant</span>
        <span class="block text-xs text-ln-gray-600">Relier ce compte à mon dossier, avec mon matricule</span>
      </span>
    </span>
    <ChevronRight class="w-5 h-5 text-ln-gray-500" aria-hidden="true" />
  </a>
</template>
