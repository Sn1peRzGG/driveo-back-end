import {
	AbilityBuilder,
	createMongoAbility,
	ExtractSubjectType,
	InferSubjects,
} from '@casl/ability'
import { Injectable } from '@nestjs/common'
import { User } from '../users/user.schema'

export enum Action {
	Manage = 'manage',
	Create = 'create',
	Read = 'read',
	Update = 'update',
	Delete = 'delete',
}

export type Subjects = InferSubjects<typeof User | 'Vehicle' | 'all'>

export type AppAbility = ReturnType<typeof createMongoAbility>

@Injectable()
export class CaslAbilityFactory {
	createForUser(user: { _id: string; role: string }) {
		const { can, cannot, build } = new AbilityBuilder(createMongoAbility)

		if (user.role === 'OWNER') {
			can(Action.Manage, 'all')
		} else if (user.role === 'SYSADMIN') {
			can(Action.Manage, 'all')
			cannot(Action.Delete, User, { role: 'OWNER' })
		} else if (user.role === 'FLEET_ADMIN') {
			can(Action.Read, 'all')
			can(Action.Create, 'Vehicle')
			can(Action.Update, 'Vehicle')
			can(Action.Read, User)
		} else if (user.role === 'ADMIN') {
			can(Action.Read, 'all')
			can(Action.Read, User)
		} else {
			can(Action.Read, User, { _id: user._id })
			can(Action.Update, User, { _id: user._id })
		}

		return build({
			detectSubjectType: item =>
				item.constructor as ExtractSubjectType<Subjects>,
		})
	}
}
