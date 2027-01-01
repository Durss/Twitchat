<template>
	<div class="overlayParamsSection">
		<div class="header">{{ $t("quiz.form.subtitle") }}</div>

		<QuizForm class="content" embedMode></QuizForm>
	</div>
</template>

<script setup lang="ts">
import QuizForm from "@/components/quiz/QuizForm.vue";
</script>

<style scoped lang="less">
.overlayParamsSection {
	.content {
		flex: 1;
	}
}
</style>
