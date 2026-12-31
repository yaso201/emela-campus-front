<script setup>
// S2 — MANDAT-42, lot 4 (Q-39-17, Q-39-18) — « Faire l'appel ».
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { AlertCircle, ArrowLeft, CheckCircle2, FileText, WifiOff } from 'lucide-vue-next';
import BlockError from '@/components/ui/BlockError.vue';
import BlockSkeleton from '@/components/ui/BlockSkeleton.vue';
import { ETATS, STATUTS, ditTotaux, imageDuCarre, useAppel } from './appel.js';
import { formatDay, telechargement } from './format.js';

const { seances, appel, compte, loading, error, busy, message, lireLesSeances, lireLAppel, ouvrir, marquer, terminer, produire, fermer } = useAppel();
const route = useRoute();
const router = useRouter();
const choisie = computed(() => String(route.query.schedule || ''));
const s = computed(() => appel.value?.seance);
const aConfirmer = ref(false);
const wifi = computed(() => (appel.value || seances.value)?.wifi);

async function entrer() {
  aConfirmer.value = false;
  fermer();
  if (choisie.value) await lireLAppel(choisie.value);
  else await lireLesSeances();
}
async function finir() { await terminer(choisie.value); aConfirmer.value = false; }
const revenir = () => router.push({ path: '/appel' });
onMounted(entrer);
watch(choisie, entrer);
const second = 'inline-flex items-center justify-center gap-2 rounded-md border border-ln-gray-300 bg-white px-4 py-2 text-sm font-semibold text-ln-gray-900 min-h-[44px] hover:bg-ln-gray-50 disabled:opacity-60';
const premier = 'inline-flex items-center justify-center rounded-md bg-ln-blue-800 px-4 py-2 text-sm font-semibold text-white min-h-[44px] disabled:opacity-60';
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6 px-4 py-6">
    <header>
      <h1 class="text-2xl font-bold text-ln-gray-900">Faire l’appel</h1>
      <p class="mt-1 text-sm text-ln-gray-600">L’étudiant lit le carré avec son téléphone. Vous marquez à la main celui qui n’en a pas.</p>
    </header>

    <div role="status" aria-live="polite">
      <p v-if="message" class="flex items-start gap-2 rounded-md border p-3 text-sm"
         :class="message.ton === 'succes' ? 'border-ln-success/30 bg-ln-success-bg text-ln-success' : 'border-ln-error/30 bg-ln-error-bg text-ln-error'">
        <component :is="message.ton === 'succes' ? CheckCircle2 : AlertCircle" class="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" /><span>{{ message.texte }}</span>
      </p>
    </div>

    <BlockSkeleton v-if="loading" />
    <BlockError v-else-if="error" :title="choisie ? 'Cet appel ne se lit pas' : 'Vos séances ne se lisent pas'" :message="error" :retry="entrer" />
    <template v-else>
      <p v-if="wifi && !wifi.configured" class="flex items-start gap-2 rounded-md border border-ln-warning/40 bg-ln-warning-bg p-3 text-sm text-ln-warning">
        <WifiOff class="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" /><span>Le réseau du campus n’est pas déclaré : les téléphones seront refusés. Marquez les présences à la main, et prévenez l’administrateur.</span>
      </p>

      <section v-if="!choisie && seances?.restees_ouvertes?.length" aria-labelledby="a-restees" class="space-y-3">
        <h2 id="a-restees" class="text-base font-semibold text-ln-gray-900">À terminer</h2>
        <p class="text-sm text-ln-gray-600">Ces appels sont restés ouverts. Leurs absents ne comptent pas encore.</p>
        <article v-for="x in seances.restees_ouvertes" :key="x.schedule" class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ln-warning/40 bg-white p-4">
          <div class="min-w-0 flex-1 basis-[220px] text-sm">
            <p class="font-semibold text-ln-gray-900">{{ x.course_name }}</p>
            <p class="text-ln-gray-600">{{ formatDay(x.date) }}, {{ x.start }} à {{ x.end }} · {{ x.student_group }}</p>
            <p v-if="x.remplace" class="font-medium text-ln-blue-800">Vous remplacez {{ x.remplace }}</p>
            <p v-if="x.remplacee_par" class="text-ln-gray-600">Remplacée par {{ x.remplacee_par }}</p>
          </div>
          <RouterLink :to="{ path: '/appel', query: { schedule: x.schedule } }" :class="premier" :aria-label="'Terminer l’appel : ' + x.course_name">Reprendre l’appel</RouterLink>
        </article>
      </section>

      <section v-if="!choisie && seances" aria-labelledby="a-jour" class="space-y-3">
        <h2 id="a-jour" class="text-base font-semibold text-ln-gray-900">Mes séances d’aujourd’hui</h2>
        <p v-if="!seances.items.length" class="rounded-lg border border-ln-gray-200 bg-white p-4 text-sm text-ln-gray-600">Aucune séance publiée pour vous aujourd’hui.</p>
        <article v-for="x in seances.items" :key="x.schedule" class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ln-gray-200 bg-white p-4">
          <div class="min-w-0 flex-1 basis-[220px] text-sm">
            <p class="font-semibold text-ln-gray-900">{{ x.course_name }}</p>
            <p class="text-ln-gray-600">{{ x.start }} à {{ x.end }} · {{ x.student_group }}<template v-if="x.room"> · {{ x.room }}</template></p>
            <p v-if="x.remplace" class="font-medium text-ln-blue-800">Vous remplacez {{ x.remplace }}</p>
            <p v-if="x.remplacee_par" class="text-ln-gray-600">Remplacée par {{ x.remplacee_par }}</p>
            <p :class="x.etat === 'en_cours' ? 'font-medium text-ln-success' : 'text-ln-gray-600'">{{ ETATS[x.etat] }}<template v-if="x.totaux"> : {{ ditTotaux(x.totaux) }}</template></p>
          </div>
          <p v-if="x.etat === 'a_venir'" class="text-sm text-ln-gray-600">S’ouvre dix minutes avant le début</p>
          <RouterLink v-else-if="x.etat === 'passee'" to="/attendance-paper" :class="second">Feuille papier</RouterLink>
          <RouterLink v-else-if="x.etat !== 'annulee'" :to="{ path: '/appel', query: { schedule: x.schedule } }" :class="x.etat === 'terminee' ? second : premier"
                      :aria-label="(x.etat === 'terminee' ? 'Relire l’appel : ' : 'Faire l’appel : ') + x.course_name">{{ x.etat === 'terminee' ? 'Relire' : 'Faire l’appel' }}</RouterLink>
        </article>
      </section>

      <template v-if="choisie && appel">
        <section aria-labelledby="a-seance" class="space-y-4 rounded-lg border border-ln-gray-200 bg-white p-4">
          <button type="button" :class="second" @click="revenir"><ArrowLeft class="h-4 w-4" aria-hidden="true" />Mes séances</button>
          <div class="text-sm">
            <h2 id="a-seance" class="text-lg font-semibold text-ln-gray-900">{{ s.course_name }}</h2>
            <p class="text-ln-gray-600">{{ s.start }} à {{ s.end }} · {{ s.student_group }}<template v-if="s.room"> · {{ s.room }}</template></p>
            <p v-if="s.remplace" class="font-medium text-ln-blue-800">Vous remplacez {{ s.remplace }}</p>
            <p v-if="s.totaux" class="text-ln-gray-900">Appel terminé : {{ ditTotaux(s.totaux) }}.</p>
          </div>
          <button v-if="s.etat === 'a_ouvrir'" type="button" :class="premier" :disabled="busy" @click="ouvrir(choisie)">Ouvrir l’appel</button>
          <p v-else-if="s.etat === 'a_venir'" class="text-sm text-ln-gray-600">L’appel s’ouvre dix minutes avant le début.</p>
          <p v-else-if="s.etat === 'passee'" class="text-sm text-ln-gray-600">L’heure est passée : l’appel se fait sur la <RouterLink to="/attendance-paper" class="font-semibold text-ln-blue-800 underline">feuille papier</RouterLink>.</p>
          <p v-else-if="s.etat === 'annulee'" class="text-sm text-ln-gray-600">Cette séance est annulée.</p>
          <template v-else-if="s.etat === 'terminee'">
            <a v-if="appel.feuille" :href="telechargement(appel.feuille.file_url)" download :class="second"><FileText class="h-4 w-4" aria-hidden="true" />Télécharger la feuille de présence ({{ appel.feuille.version_label }})</a>
            <button v-else type="button" :class="premier" :disabled="busy" @click="produire(choisie)">Produire la feuille de présence</button>
          </template>
          <div v-if="appel.carre" class="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-8">
            <img v-if="appel.carre.qr_svg" :src="imageDuCarre(appel.carre.qr_svg)" alt="Carré à lire pour se dire présent" class="h-64 w-64 rounded-md border border-ln-gray-200 bg-white p-2 sm:h-80 sm:w-80" />
            <div class="text-center sm:text-left">
              <p class="mb-3 max-w-xs text-sm text-ln-gray-700">L’étudiant le vise avec l’appareil photo de son téléphone : la page s’ouvre et note sa présence.</p>
              <p class="text-sm text-ln-gray-600">Ou le code, dans « Scanner pour émarger »</p>
              <p class="font-mono text-3xl font-bold tracking-wider text-ln-gray-900">{{ appel.carre.token }}</p>
              <p class="mt-1 text-sm text-ln-gray-600">Il change toutes les trente secondes.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="a-groupe" class="space-y-3">
          <h2 id="a-groupe" class="text-base font-semibold text-ln-gray-900">Le groupe <span v-if="compte.total" class="font-normal text-ln-gray-600">· {{ compte.presents }} sur {{ compte.total }} présents</span></h2>
          <p v-if="!compte.total" class="rounded-lg border border-ln-gray-200 bg-white p-4 text-sm text-ln-gray-600">Ce groupe n’a aucun étudiant.</p>
          <ul v-else class="divide-y divide-ln-gray-200 rounded-lg border border-ln-gray-200 bg-white">
            <li v-for="e in appel.groupe" :key="e.student" class="flex min-h-[60px] flex-wrap items-center justify-between gap-3 px-4 py-2 text-sm">
              <p class="min-w-0 flex-1 basis-[180px] break-words"><span class="font-medium text-ln-gray-900">{{ e.student_name }}</span>
                <span class="block" :class="e.statut === 'Present' ? 'text-ln-success' : 'text-ln-gray-600'">{{ STATUTS[e.statut] || 'Pas encore' }}<template v-if="e.statut === 'Present' && e.a_la_main">, marqué à la main</template></span></p>
              <template v-if="s.etat === 'en_cours'">
                <button v-if="!e.statut" type="button" :class="second" :disabled="busy" :aria-label="'Marquer présent : ' + e.student_name" @click="marquer(choisie, e, true)">Présent</button>
                <button v-else-if="e.statut === 'Present' && e.a_la_main" type="button" :class="second" :disabled="busy" :aria-label="'Retirer la présence : ' + e.student_name" @click="marquer(choisie, e, false)">Retirer</button>
              </template>
            </li>
          </ul>
        </section>

        <section v-if="s.etat === 'en_cours'" class="rounded-lg border border-ln-gray-200 bg-white p-4" aria-label="Terminer l’appel">
          <p v-if="!appel.terminable" class="text-sm text-ln-gray-600">Vous pourrez terminer l’appel dès le début de la séance.</p>
          <button v-else-if="!aConfirmer" type="button" :class="premier" :disabled="busy" @click="aConfirmer = true">Terminer l’appel</button>
          <div v-else class="flex flex-wrap items-center gap-2 text-sm">
            <p class="basis-full text-ln-gray-900">{{ compte.restent ? `${compte.restent} sans présence : absent${compte.restent > 1 ? 's' : ''}, sauf congé.` : 'Tout le groupe a une présence.' }} Ensuite, une erreur se corrige par une demande.</p>
            <button type="button" :class="premier" :disabled="busy" @click="finir">Confirmer la fin</button>
            <button type="button" :class="second" @click="aConfirmer = false">Continuer l’appel</button>
          </div>
        </section>
      </template>
    </template>
  </div>
</template>
