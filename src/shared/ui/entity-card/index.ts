import { EntityCardActions } from './entity-card.actions'
import { EntityCardContent } from './entity-card.content'
import { EntityCardChanged, EntityCardFooter } from './entity-card.footer'
import { EntityCardHeader } from './entity-card.header'
import { EntityCardIcon } from './entity-card.icon'
import { EntityCardMenuAction } from './entity-card.menu-action'
import { EntityCardRoot } from './entity-card.root'

export const EntityCardShared = {
    Root: EntityCardRoot,
    Actions: EntityCardActions,
    Content: EntityCardContent,
    // Wave: низ плитки
    Footer: EntityCardFooter,
    Changed: EntityCardChanged,
    Header: EntityCardHeader,
    Icon: EntityCardIcon,
    Menu: EntityCardMenuAction
}
