# Wave — внешний вид панели

Внешний вид панели Wave — наша сборка интерфейса [Remnawave](https://github.com/remnawave/frontend)
(лицензия AGPL-3.0).

Отдельно его не ставят: при выпуске релиза собирается архив `remnawave-frontend.zip`, а образ сервера
(`wave-backend`) вшивает его в себя. Установка, обновление и порядок выпуска версий — в README репозитория
`wave-backend`.

Описание API берётся из сервера: папка `wave-contract/` — копия `wave-backend/libs/contract`, обновляется командой
`node scripts/sync-contract.mjs`.
