import { createRoot } from 'react-dom/client'

import { App } from './app'
import { translateNotifications } from '@shared/i18n/wave-translate'

import '@shared/utils/setup-lottie/setup-lottie'
import '@shared/utils/setup-monaco/setup-monaco'

// Wave: всплывающие сообщения и ошибки сервера — на языке панели.
translateNotifications()

const root = createRoot(document.getElementById('root')!)
root.render(<App />)
