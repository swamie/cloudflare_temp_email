<script setup>
import { useScopedI18n } from '@/i18n/app';
import { useRoute } from 'vue-router'

import { useGlobalState } from '../../store'
import { api } from '../../api'
import { computed, onMounted, ref, watch } from 'vue';
import { processItem } from '../../utils/email-parser'
import { utcToLocalDate } from '../../utils';
import { prepareMailBody } from '../../utils/mail-document'
import MailFrame from '../../components/mail/MailFrame.vue'
import CodeChip from '../../components/mail/CodeChip.vue'

const { telegramApp, loading, useUTCDate, alwaysShowImages } = useGlobalState()
const { t } = useScopedI18n('views.telegram.Mail')
const showImages = ref(false)
const route = useRoute()

const curMail = ref({});
const prepared = computed(() => curMail.value.message
    ? prepareMailBody(curMail.value, { showImages: alwaysShowImages.value || showImages.value })
    : { body: '', blocked: 0 })

watch(telegramApp, async () => {
    if (telegramApp.value.initData) {
        curMail.value = await fetchMailData();
    }
});

const fetchMailData = async () => {
    try {
        const res = await api.fetch(`/telegram/get_mail`, {
            method: 'POST',
            body: JSON.stringify({
                initData: telegramApp.value.initData,
                mailId: route.query.mail_id
            })
        });
        loading.value = true;
        return await processItem(res);
    }
    catch (error) {
        console.error(error);
        return {};
    }
    finally {
        loading.value = false;
    }
};

onMounted(async () => {
    curMail.value = await fetchMailData();
});
</script>

<template>
    <div class="km-tg">
        <div v-if="curMail.message" class="km-tg__card">
            <h2 class="km-tg__subject">{{ curMail.subject }}</h2>
            <div class="km-tg__meta">
                <div>{{ curMail.source }}</div>
                <div>{{ curMail.address }}</div>
                <div>{{ utcToLocalDate(curMail.created_at, useUTCDate) }} · #{{ curMail.id }}</div>
            </div>
            <CodeChip v-if="curMail.id" :mail="curMail" class="km-tg__chip" />
            <button v-if="prepared.blocked && !showImages && !alwaysShowImages" type="button" class="km-tg__images"
                @click="showImages = true">{{ t('showImages') }}</button>
            <MailFrame :key="`${curMail.id}-${showImages}`" :body="prepared.body"
                :show-images="alwaysShowImages || showImages" :title="curMail.subject" />
        </div>
    </div>

</template>

<style scoped>
.km-tg {
    display: flex;
    justify-content: center;
    padding: 12px;
}

.km-tg__card {
    width: 100%;
    max-width: 800px;
}

.km-tg__subject {
    margin: 0 0 8px;
    font-size: 20px;
    font-weight: 400;
}

.km-tg__meta {
    margin-bottom: 12px;
    color: var(--km-muted);
    font-size: 13px;
}

.km-tg__chip {
    margin-bottom: 12px;
}

.km-tg__images {
    display: block;
    margin-bottom: 12px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--km-accent);
    cursor: pointer;
}
</style>
