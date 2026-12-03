<script setup lang="ts">
defineProps<{ fileName?: string; publicPath: string }>()
</script>

<template>
  <aside class="panel flex flex-wrap items-center justify-between gap-3 border border-blue-200 bg-blue-50">
    <div>
      <strong>엑셀 미리보기</strong>
      <p v-if="fileName">{{ fileName }}의 결과입니다. 이 브라우저에서만 보입니다.</p>
      <p v-else>엑셀 업로드 화면에서 파일을 다시 선택하세요.</p>
    </div>
    <div class="flex flex-wrap gap-2">
      <RouterLink class="secondary-button" :to="{ name: 'upload' }">엑셀 업로드로</RouterLink>
      <RouterLink class="secondary-button" :to="publicPath">공개 결과 보기</RouterLink>
    </div>
  </aside>
</template>
