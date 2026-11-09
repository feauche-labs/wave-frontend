import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { WaveKnowledge } from '@widgets/wave-knowledge/wave-knowledge'

import { Page } from '@shared/ui'

/** Wave: «База знаний» ассистента — статьи, «О вашей панели» и словарь. */
export function WaveKnowledgePage() {
    return (
        <Page title={tr('Knowledge base', 'База знаний')}>
            <WaveKnowledge />
        </Page>
    )
}
